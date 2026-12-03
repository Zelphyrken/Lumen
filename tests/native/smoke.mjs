import { spawn, spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { homedir } from "node:os";
import { createHash } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { remote } from "webdriverio";
const driverPath =
    process.env.LUMEN_TAURI_DRIVER || resolve(homedir(), ".cargo/bin/tauri-driver.exe"),
  edgePath = process.env.LUMEN_EDGE_DRIVER || resolve(homedir(), ".cargo/bin/msedgedriver.exe");
const runLabel = process.env.LUMEN_RUN_LABEL || "native";
if (!/^[a-z0-9-]+$/.test(runLabel))
  throw new Error("Native evidence label must contain lowercase letters, numbers or hyphens.");
const executable = resolve(process.env.LUMEN_EXE || "src-tauri/target/release/lumen.exe");
const executableSha256 = createHash("sha256")
  .update(await readFile(executable))
  .digest("hex");
const driver = spawn(
  driverPath,
  ["--port", "4445", "--native-port", "4446", "--native-driver", edgePath],
  {
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      ...(process.env.LUMEN_SCALE
        ? {
            WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--force-device-scale-factor=${process.env.LUMEN_SCALE}`,
          }
        : {}),
    },
  },
);
let log = "";
driver.stdout.on("data", (d) => (log += d));
driver.stderr.on("data", (d) => (log += d));
let browser;
const evidence = {
  executable,
  executableSha256,
  checks: [],
  errors: [],
};
try {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      const res = await fetch("http://127.0.0.1:4445/status");
      if (res.ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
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
  evidence.checks.push("Native window and WebGL viewport loaded from bundled assets");
  evidence.environment = await browser.execute(() => ({
    userAgent: navigator.userAgent,
    devicePixelRatio,
    viewport: [innerWidth, innerHeight],
    resourceOrigin: location.origin,
  }));
  const name = await browser.getTitle();
  if (!name.includes("Lumen")) throw new Error(`Unexpected window title: ${name}`);
  const modules = await browser.$$('nav[aria-label="Enam modul laboratorium"] button');
  if (modules.length !== 6) throw new Error(`Expected six modules, got ${modules.length}`);
  evidence.checks.push("Exactly six modules available in WebView2");
  await modules[1].click();
  await browser.$("button*=Terapkan contoh kelas").click();
  const timeline = await browser.$('input[aria-label="Timeline perhitungan"]');
  if ((await timeline.getAttribute("max")) !== "15")
    throw new Error("Matrix trace does not have 16 steps");
  await browser.$('button[aria-label="Langkah berikutnya"]').click();
  evidence.checks.push("Matrix preset and manual playback work in native WebView2");
  await mkdir("test-results", { recursive: true });
  const projectPath = resolve(`test-results/native-${Date.now()}.lumen`);
  const completeDialog = (filePath) => {
    const result = spawnSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-File",
        resolve("tests/native/file-dialog.ps1"),
        "-FilePath",
        filePath,
        "-AppProcessId",
        String(browser.capabilities["goog:processID"]),
      ],
      { encoding: "utf8", windowsHide: true, timeout: 15000 },
    );
    if (result.status !== 0)
      throw new Error(
        `Native dialog automation: ${result.stdout} ${result.stderr || result.error}`,
      );
  };
  await browser.$("button=Simpan").click();
  completeDialog(projectPath);
  await browser.waitUntil(
    async () => {
      try {
        return JSON.parse(await readFile(projectPath, "utf8")).schemaVersion === 1;
      } catch {
        return false;
      }
    },
    { timeout: 5000 },
  );
  const projectData = JSON.parse(await readFile(projectPath, "utf8"));
  if (projectData.transforms[0].cells[0][0] !== "2")
    throw new Error("Saved matrix differs from active preset");
  evidence.checks.push("Native save dialog wrote schema v1 with exact matrix input");
  await browser.$("button=File").click();
  await browser.$('[role="menuitem"]=Buka project…').click();
  completeDialog(projectPath);
  await browser.waitUntil(
    async () => (await browser.$('input[aria-label="Timeline perhitungan"]').getValue()) === "0",
    { timeout: 5000 },
  );
  evidence.checks.push("Native open dialog reconstructed saved project");
  const objPath = resolve("test-results/native-import.obj");
  await writeFile(objPath, "v 0 0 0\nv 0.125 0 0\nv 0 2 0\nf 1 2 3");
  await browser.$("button=File").click();
  await browser.$('[role="menuitem"]=Impor OBJ…').click();
  completeDialog(objPath);
  await browser.$("button=native-import.obj").waitForExist({ timeout: 10000 });
  evidence.checks.push("Native OBJ dialog and bundled module worker imported a rational mesh");
  await browser.$("button=File").click();
  await browser.$('[role="menuitem"]=Ekspor viewport PNG…').click();
  await browser.$("button=Ekspor PNG").click();
  const pngPath = resolve(`test-results/native-${Date.now()}.png`);
  completeDialog(pngPath);
  await browser.waitUntil(
    async () => {
      try {
        return (await readFile(pngPath)).subarray(1, 4).toString() === "PNG";
      } catch {
        return false;
      }
    },
    { timeout: 5000 },
  );
  evidence.checks.push("Native PNG export dialog wrote a valid PNG");
  await browser.saveScreenshot(`docs/testing/screenshots/${runLabel}-workspace.png`);
  const entries = await browser.execute(() =>
    performance.getEntriesByType("resource").map((entry) => entry.name),
  );
  if (
    entries.some(
      (url) =>
        /^https?:/.test(url) && !url.includes("tauri.localhost") && !url.includes("localhost"),
    )
  )
    throw new Error("External runtime resource requested");
  evidence.checks.push("No external runtime resources in resource timing entries");
  const nativePid = browser.capabilities["goog:processID"];
  const requestClose = () => {
    const result = spawnSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-File",
        resolve("tests/native/window-close.ps1"),
        "-AppProcessId",
        String(nativePid),
      ],
      { encoding: "utf8", windowsHide: true, timeout: 10000 },
    );
    if (result.status !== 0)
      throw new Error(`Native close automation: ${result.stdout} ${result.stderr || result.error}`);
  };
  requestClose();
  await browser.$('[role="dialog"]').waitForExist({ timeout: 5000 });
  if (!(await browser.$('[role="dialog"]').getText()).includes("Perubahan belum disimpan"))
    throw new Error("Native close did not show the unsaved project guard");
  await browser.$("button=Batal").click();
  await browser.$('[role="dialog"]').waitForExist({ reverse: true, timeout: 5000 });
  if (!(await browser.$("canvas").isExisting()))
    throw new Error("Canceling native close lost the viewport");
  evidence.checks.push(
    "Native window close protects unsaved changes and cancellation preserves the workspace",
  );
  requestClose();
  await browser.$('[role="dialog"]').waitForExist({ timeout: 5000 });
  const closingDialog = await browser.$('[role="dialog"]');
  await closingDialog
    .$("button=Simpan")
    .click()
    .catch((error) => {
      if (!/no such window|invalid session id|disconnected|closed/i.test(error.message))
        throw error;
    });
  const exists = () => {
    try {
      process.kill(nativePid, 0);
      return true;
    } catch (error) {
      if (error.code === "ESRCH") return false;
      throw error;
    }
  };
  const deadline = Date.now() + 5000;
  while (exists() && Date.now() < deadline) await new Promise((done) => setTimeout(done, 100));
  if (exists()) throw new Error("The native window did not exit after saving");
  const closingProject = JSON.parse(await readFile(projectPath, "utf8"));
  if (closingProject.objects.length !== 2 || closingProject.objects[1].vertices[1][0] !== "1/8")
    throw new Error("Closing save did not preserve the imported exact mesh");
  evidence.checks.push(
    "Saving from the native close guard preserves exact changes before the process exits",
  );
} catch (error) {
  evidence.errors.push(error.message);
  if (browser) {
    await browser.saveScreenshot("docs/testing/screenshots/native-failure.png").catch(() => {});
    evidence.page = await browser.getPageSource().catch(() => "unavailable");
    evidence.url = await browser.getUrl().catch(() => "unavailable");
  }
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (browser) await browser.deleteSession().catch(() => {});
  driver.kill();
  await mkdir("docs/testing", { recursive: true });
  await writeFile(
    `docs/testing/${runLabel}-results.json`,
    JSON.stringify({ ...evidence, driverLog: log }, null, 2),
  );
  console.log(JSON.stringify({ ...evidence, page: evidence.page?.slice(0, 4000) }));
}
