import { spawn, spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { homedir } from "node:os";
import { createHash } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { remote } from "webdriverio";

const executable = resolve(process.env.LUMEN_EXE || "src-tauri/target/release/lumen.exe");
const executableSha256 = createHash("sha256")
  .update(await readFile(executable))
  .digest("hex");
const soakSeconds = Number(process.env.LUMEN_SOAK_SECONDS || 1800);
const benchmarkSeconds = Number(process.env.LUMEN_BENCH_SECONDS || 30);
if (!Number.isFinite(soakSeconds) || soakSeconds < 0) throw new Error("Invalid soak duration");
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const driver = spawn(
  process.env.LUMEN_TAURI_DRIVER || resolve(homedir(), ".cargo/bin/tauri-driver.exe"),
  [
    "--port",
    "4445",
    "--native-port",
    "4446",
    "--native-driver",
    process.env.LUMEN_EDGE_DRIVER || resolve(homedir(), ".cargo/bin/msedgedriver.exe"),
  ],
  { windowsHide: true, stdio: "pipe" },
);
let driverLog = "",
  browser,
  originalPreferences;
driver.stdout.on("data", (value) => (driverLog += value));
driver.stderr.on("data", (value) => (driverLog += value));
const evidence = {
  executable,
  executableSha256,
  method:
    "Native WebView2. WebGL clear timestamps measure rendered frames; wrappers track allocations made after instrumentation. A fixed 1920×1080 CSS canvas is clipped by the host window. Process memory includes the test Lumen PID and its descendants; shared runtime processes outside this tree are excluded.",
  scenarios: {},
  memory: [],
  errors: [],
};
const memory = () => {
  const result = spawnSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-Command",
      `$taskApp = Get-Process -Id ${browser.capabilities["goog:processID"]}; $taskIds = [System.Collections.Generic.HashSet[int]]::new(); [void]$taskIds.Add($taskApp.Id); $taskProcesses = Get-CimInstance Win32_Process; do { $taskChanged = $false; foreach ($taskProcess in $taskProcesses) { if ($taskIds.Contains([int]$taskProcess.ParentProcessId) -and $taskIds.Add([int]$taskProcess.ProcessId)) { $taskChanged = $true } } } while ($taskChanged); $taskRows = @($taskIds | ForEach-Object { Get-Process -Id $_ -ErrorAction SilentlyContinue } | Select-Object Id,ProcessName,@{n='workingSet';e={$_.WorkingSet64}},@{n='privateBytes';e={$_.PrivateMemorySize64}}); ConvertTo-Json -Compress -InputObject $taskRows`,
    ],
    { encoding: "utf8", windowsHide: true, timeout: 12000 },
  );
  if (result.status !== 0) throw new Error(`Memory sampler: ${result.stderr || result.error}`);
  const processes = JSON.parse(result.stdout);
  return {
    elapsedSeconds: Math.round((Date.now() - soakStart) / 1000),
    workingSetMiB: processes.reduce((n, p) => n + p.workingSet, 0) / 1048576,
    privateMiB: processes.reduce((n, p) => n + p.privateBytes, 0) / 1048576,
    processes,
  };
};
const click = async (name) => {
  await browser.execute((name) => {
    const target = [...document.querySelectorAll("button,[role=menuitem]")].find(
      (element) =>
        element.getAttribute("aria-label") === name || element.textContent.trim() === name,
    );
    if (!target) throw new Error(`Missing control: ${name}`);
    for (let parent = target.parentElement; parent; parent = parent.parentElement)
      if (parent.tagName === "DETAILS") parent.open = true;
    target.scrollIntoView({ block: "center" });
    document.querySelector("[data-perf-target]")?.removeAttribute("data-perf-target");
    target.setAttribute("data-perf-target", "true");
  }, name);
  await browser.$("[data-perf-target]").click();
};
const orbit = async (seconds) => {
  const moves = Array.from({ length: Math.round(seconds * 4) }, (_, i) => ({
    type: "pointerMove",
    duration: 250,
    x: i % 2 ? 750 : 350,
    y: i % 4 < 2 ? 400 : 550,
  }));
  await browser.performActions([
    {
      type: "pointer",
      id: "benchmark-mouse",
      parameters: { pointerType: "mouse" },
      actions: [
        { type: "pointerMove", duration: 0, x: 350, y: 400 },
        { type: "pointerDown", button: 1 },
        ...moves,
        { type: "pointerUp", button: 1 },
      ],
    },
  ]);
  await browser.releaseActions();
};
const sizeCanvas = async (enabled) =>
  browser.execute((enabled) => {
    const host = document.querySelector("canvas").parentElement;
    host.style.cssText = enabled
      ? "position:fixed;left:0;top:0;width:1920px;height:1080px;z-index:9999"
      : "";
  }, enabled);
const sample = async () =>
  browser.execute(() => ({
    resources: Object.fromEntries(
      Object.entries(window.lumenPerf.live).map(([name, values]) => [name, values.size]),
    ),
    draws: window.lumenPerf.draws,
    frames: window.lumenPerf.frames.length,
    errors: window.lumenPerf.errors,
  }));
const benchmark = async (name) => {
  await sizeCanvas(true);
  await pause(1000);
  const details = await browser.execute(() => {
    const canvas = document.querySelector("canvas");
    window.lumenPerf.frames = [];
    return {
      drawingBuffer: [canvas.width, canvas.height],
      labels: document.querySelectorAll(".scene-label").length,
    };
  });
  const start = Date.now();
  await orbit(benchmarkSeconds);
  const frames = await browser.execute(() => window.lumenPerf.frames);
  const intervals = frames
    .slice(1)
    .map((time, i) => time - frames[i])
    .sort((a, b) => a - b);
  if (!intervals.length) throw new Error("No rendered frames measured");
  const percentile = (fraction) =>
    intervals[Math.min(intervals.length - 1, Math.floor(intervals.length * fraction))];
  evidence.scenarios[name] = {
    ...details,
    elapsedMs: Date.now() - start,
    renderedFrames: frames.length,
    medianFrameMs: percentile(0.5),
    p95FrameMs: percentile(0.95),
    medianFps: 1000 / percentile(0.5),
  };
  await sizeCanvas(false);
  console.log(JSON.stringify({ scenario: name, ...evidence.scenarios[name] }));
};
let soakStart = Date.now();
try {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      if ((await fetch("http://127.0.0.1:4445/status")).ok) break;
    } catch {}
    await pause(100);
  }
  browser = await remote({
    hostname: "127.0.0.1",
    port: 4445,
    logLevel: "error",
    capabilities: { "tauri:options": { application: executable }, browserName: "wry" },
  });
  if (!Number.isSafeInteger(browser.capabilities["goog:processID"]))
    throw new Error("Native driver did not provide a test process ID");
  await browser.$("canvas").waitForExist({ timeout: 20000 });
  originalPreferences = await browser.execute(() => localStorage.getItem("lumen.preferences"));
  await browser.execute(() => {
    localStorage.setItem(
      "lumen.preferences",
      JSON.stringify({ quality: "standard", vertexLabels: true }),
    );
    location.reload();
  });
  await browser.$("canvas").waitForExist({ timeout: 20000 });
  await pause(1500);
  evidence.environment = await browser.execute(() => {
    const gl = document.querySelector("canvas").getContext("webgl2"),
      ext = gl.getExtension("WEBGL_debug_renderer_info");
    window.lumenPerf = { frames: [], draws: 0, live: {}, errors: [] };
    const state = window.lumenPerf,
      clear = gl.clear;
    gl.clear = function (...args) {
      state.frames.push(performance.now());
      return clear.apply(this, args);
    };
    for (const name of ["drawArrays", "drawElements"]) {
      const original = gl[name];
      gl[name] = function (...args) {
        state.draws++;
        return original.apply(this, args);
      };
    }
    for (const kind of [
      "Buffer",
      "Texture",
      "Framebuffer",
      "Renderbuffer",
      "Program",
      "Shader",
      "VertexArray",
    ]) {
      const live = (state.live[kind] = new Set()),
        create = gl[`create${kind}`],
        remove = gl[`delete${kind}`];
      gl[`create${kind}`] = function (...args) {
        const value = create.apply(this, args);
        if (value) live.add(value);
        return value;
      };
      gl[`delete${kind}`] = function (value) {
        live.delete(value);
        return remove.call(this, value);
      };
    }
    window.addEventListener("error", (event) => state.errors.push(event.message));
    document
      .querySelector("canvas")
      .addEventListener("webglcontextlost", () => state.errors.push("webglcontextlost"));
    return {
      userAgent: navigator.userAgent,
      dpr: devicePixelRatio,
      gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      origin: location.origin,
      quality: "standard",
    };
  });
  const modules = await browser.$$('nav[aria-label="Enam modul laboratorium"] button');
  await modules[1].click();
  await click("Terapkan contoh kelas");
  await click("Explore");
  evidence.scenarios.classroomMemory = memory();
  await benchmark("classroom");
  await pause(2000);
  const idleBefore = await sample();
  await pause(5000);
  evidence.scenarios.idle = {
    seconds: 5,
    renderedFrames: (await sample()).frames - idleBefore.frames,
  };
  const obj = [];
  for (let z = 0; z <= 50; z++) for (let x = 0; x <= 100; x++) obj.push(`v ${x} 0 ${z}`);
  for (let z = 0; z < 50; z++)
    for (let x = 0; x < 100; x++) {
      const a = z * 101 + x + 1,
        b = a + 101;
      obj.push(`f ${a} ${b} ${a + 1}`, `f ${a + 1} ${b} ${b + 1}`);
    }
  const objPath = resolve("test-results/performance-10000.obj");
  await mkdir("test-results", { recursive: true });
  await writeFile(objPath, obj.join("\n"));
  await click("File");
  await browser.$('[role="menuitem"]=Impor OBJ…').click();
  const picker = spawnSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-File",
      resolve("tests/native/file-dialog.ps1"),
      "-FilePath",
      objPath,
      "-AppProcessId",
      String(browser.capabilities["goog:processID"]),
    ],
    { encoding: "utf8", windowsHide: true, timeout: 15000 },
  );
  if (picker.status !== 0)
    throw new Error(`OBJ picker: ${picker.stdout} ${picker.stderr || picker.error}`);
  await browser.$("button=performance-10000.obj").waitForExist({ timeout: 30000 });
  await click("Sembunyikan Kubus");
  await click("Frame selected (F)");
  evidence.scenarios.importedMemory = memory();
  await benchmark("imported10000Triangles");
  await click("performance-10000.obj");
  await browser.execute(() => {
    for (const summary of document.querySelectorAll("summary"))
      if (summary.textContent === "Selection") summary.parentElement.open = true;
  });
  await click("Hapus objek");
  await click("Tampilkan Kubus");
  await click("Learn");
  soakStart = Date.now();
  const models = ["Kubus", "Piramida", "Oktahedron", "Botol produk", "Segitiga"];
  let current = "Kubus",
    cycle = 0,
    nextMemory = 0;
  evidence.scenarios.soak = { requestedSeconds: soakSeconds, samples: [] };
  while (Date.now() - soakStart < soakSeconds * 1000) {
    await click(current);
    await browser.execute(() => {
      for (const summary of document.querySelectorAll("summary"))
        if (summary.textContent === "Selection") summary.parentElement.open = true;
    });
    await click("Hapus objek");
    current = models[cycle % models.length];
    await click("Tambah objek");
    await browser.$(`[role="menuitem"]=${current}`).click();
    await modules[cycle % 6].click();
    await click("Terapkan contoh kelas");
    await click("Gunakan titik latihan");
    await click("Pengaturan overlay");
    await browser.execute(
      (value) => {
        const label = [...document.querySelectorAll("label")].find(
          (element) => element.textContent.trim() === "Label vertex objek",
        );
        const input = label.querySelector("input");
        if (input.checked !== value) input.click();
      },
      cycle % 2 === 0,
    );
    await browser.keys("Escape");
    await click("Putar playback");
    await pause(1500);
    await browser.execute(() =>
      document.querySelector('button[aria-label="Jeda playback"]')?.click(),
    );
    await orbit(1);
    await pause(500);
    const elapsed = Date.now() - soakStart;
    if (elapsed >= nextMemory) {
      const readings = memory();
      evidence.memory.push(readings);
      await writeFile("docs/testing/performance-results.json", JSON.stringify(evidence, null, 2));
      console.log(
        JSON.stringify({
          soakSeconds: readings.elapsedSeconds,
          cycle,
          workingSetMiB: readings.workingSetMiB,
          privateMiB: readings.privateMiB,
        }),
      );
      nextMemory = elapsed + 60000;
    }
    if (current === "Kubus")
      evidence.scenarios.soak.samples.push({
        cycle,
        elapsedSeconds: Math.round(elapsed / 1000),
        ...(await sample()),
      });
    cycle++;
  }
  evidence.scenarios.soak.elapsedSeconds = (Date.now() - soakStart) / 1000;
  evidence.scenarios.soak.cycles = cycle;
  evidence.final = await sample();
  evidence.errors.push(...evidence.final.errors);
  await browser.saveScreenshot("docs/testing/screenshots/performance-native.png");
} catch (error) {
  evidence.errors.push(error.message);
  console.error(error);
  process.exitCode = 1;
} finally {
  if (browser && originalPreferences !== undefined)
    await browser
      .execute((value) => {
        if (value === null) localStorage.removeItem("lumen.preferences");
        else localStorage.setItem("lumen.preferences", value);
      }, originalPreferences)
      .catch(() => {});
  if (browser) await browser.deleteSession().catch(() => {});
  driver.kill();
  await mkdir("docs/testing", { recursive: true });
  await writeFile(
    "docs/testing/performance-results.json",
    JSON.stringify({ ...evidence, driverLog }, null, 2),
  );
  console.log(
    JSON.stringify({
      scenarios: Object.fromEntries(
        Object.entries(evidence.scenarios).map(([name, data]) => [
          name,
          name === "soak" ? { ...data, samples: data.samples.length } : data,
        ]),
      ),
      errors: evidence.errors,
    }),
  );
}
