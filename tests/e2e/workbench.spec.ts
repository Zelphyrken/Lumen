import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
const moduleButton = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Enam modul laboratorium" })
    .getByRole("button", { name: new RegExp(name) });
async function preset(page: Page, name: string) {
  await moduleButton(page, name).click();
  await page.getByRole("button", { name: "Terapkan contoh kelas", exact: true }).click();
}
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.locator(".katex").first().waitFor();
});
test("six modules share a working GPU scene and deterministic matrix playback", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await expect(
    page.getByRole("navigation", { name: "Enam modul laboratorium" }).getByRole("button"),
  ).toHaveCount(6);
  await expect(page.locator("canvas")).toHaveCount(1);
  await preset(page, "Transformasi");
  const timeline = page.getByRole("slider", { name: "Timeline perhitungan" });
  await expect(timeline).toHaveAttribute("max", "15");
  await page.getByRole("button", { name: "Langkah berikutnya", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Substitusi nilai", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Putar playback", exact: true }).click();
  await page.getByRole("button", { name: "Jeda playback", exact: true }).click();
  await timeline.fill("15");
  await expect(page.getByRole("group", { name: "Hasil akhir eksak" })).toBeVisible();
  await timeline.fill("4");
  await expect(
    page.getByRole("heading", { name: "Baris 1 · perkalian 3", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reset playback", exact: true }).click();
  await expect(timeline).toHaveValue("0");
  expect(errors).toEqual([]);
});
test("matrix drafts preserve valid inputs, history and module state", async ({ page }) => {
  await preset(page, "Transformasi");
  const cell = page.getByLabel("a11", { exact: true });
  await cell.fill("3/2");
  await cell.press("Enter");
  await expect(cell).toHaveValue("3/2");
  await cell.fill("1/0");
  await expect(cell).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("button", { name: "Putar playback", exact: true })).toBeDisabled();
  await cell.press("Escape");
  await expect(cell).toHaveValue("3/2");
  await moduleButton(page, "Cross Product").click();
  await moduleButton(page, "Transformasi").click();
  await expect(page.getByLabel("a11", { exact: true })).toHaveValue("3/2");
  await page.getByRole("button", { name: "Undo (Ctrl Z)", exact: true }).click();
  await expect(page.getByLabel("a11", { exact: true })).toHaveValue("2");
});
test("cross, lighting, camera and projection retain exact results and domain errors", async ({
  page,
}) => {
  await preset(page, "Cross Product");
  await page.getByRole("slider", { name: "Timeline perhitungan" }).fill("9");
  await expect(page.getByRole("group", { name: "Hasil akhir eksak" })).toContainText("4");
  await page.getByRole("button", { name: "Contoh segitiga degeneratif" }).click();
  await expect(page.getByRole("alert")).toContainText("degeneratif");
  await preset(page, "Dot Product");
  await page.getByRole("button", { name: "Diffuse 4/5", exact: true }).click();
  await page.getByRole("slider", { name: "Timeline perhitungan" }).fill("8");
  await expect(page.getByRole("group", { name: "Hasil akhir eksak" })).toContainText("4");
  await preset(page, "Basis Kamera");
  const timeline = page.getByRole("slider", { name: "Timeline perhitungan" });
  await timeline.fill("11");
  const before = await page.getByRole("group", { name: "Hasil akhir eksak" }).textContent();
  const canvas = await page.locator("canvas").boundingBox();
  expect(canvas).not.toBeNull();
  await page.mouse.move(canvas!.x + canvas!.width / 2, canvas!.y + canvas!.height / 2);
  await page.mouse.down({ button: "middle" });
  await page.mouse.move(canvas!.x + canvas!.width / 2 + 60, canvas!.y + canvas!.height / 2 + 30, {
    steps: 5,
  });
  await page.mouse.up({ button: "middle" });
  expect(await page.getByRole("group", { name: "Hasil akhir eksak" }).textContent()).toBe(before);
  await page.getByLabel("E · posisi kamera Z", { exact: true }).fill("0");
  await page.getByLabel("E · posisi kamera Z", { exact: true }).press("Enter");
  await expect(page.getByRole("alert")).toContainText("sama dengan target");
  await preset(page, "Proyeksi");
  await page.getByRole("button", { name: "Contoh perspektif", exact: true }).click();
  await page.getByRole("slider", { name: "Timeline perhitungan" }).fill("5");
  await expect(page.getByRole("group", { name: "Hasil akhir eksak" })).toBeVisible();
});
test("OBJ import, project download/open and PNG export", async ({ page }) => {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: "Impor OBJ…" }).click();
  await (
    await chooser
  ).setFiles({
    name: "triangle.obj",
    mimeType: "text/plain",
    buffer: Buffer.from("v 0 0 0\nv 0.125 0 0\nv 0 2 0\nf 1 2 3"),
  });
  await expect(page.getByRole("button", { name: "triangle.obj", exact: true })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Simpan", exact: true }).click();
  const file = await download;
  const data = await readFile((await file.path())!, "utf8");
  expect(JSON.parse(data).objects[1].vertices[1][0]).toBe("1/8");
  await page.getByRole("button", { name: "File", exact: true }).click();
  const openChooser = page.waitForEvent("filechooser");
  await page.getByRole("menuitem", { name: "Buka project…" }).click();
  await (
    await openChooser
  ).setFiles({ name: "roundtrip.lumen", mimeType: "application/json", buffer: Buffer.from(data) });
  await expect(page.getByRole("button", { name: "triangle.obj", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: "Ekspor viewport PNG…" }).click();
  const pngDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Ekspor PNG", exact: true }).click();
  const png = await pngDownload;
  expect((await readFile((await png.path())!)).subarray(1, 4).toString()).toBe("PNG");
});
test("keyboard resize, overlays and accessible default workspace", async ({ page }) => {
  await page.getByRole("button", { name: "Pengaturan overlay", exact: true }).click();
  await page.getByLabel("Grid XZ", { exact: true }).uncheck();
  await page.keyboard.press("Escape");
  const separator = page.getByRole("separator", { name: "Lebar scene" });
  await separator.focus();
  const before = await separator.getAttribute("aria-valuenow");
  await page.keyboard.press("ArrowRight");
  expect(await separator.getAttribute("aria-valuenow")).not.toBe(before);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(
    results.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) })),
  ).toEqual([]);
});
test("minimum desktop, narrow layout and offline assets", async ({ page, context }) => {
  for (const size of [
    { width: 1280, height: 720 },
    { width: 1920, height: 1080 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(size);
    await expect(page.getByRole("button", { name: "Putar playback", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  await context.setOffline(true);
  await page.getByRole("button", { name: "Langkah berikutnya", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pilih operasi", exact: true })).toBeVisible();
  await context.setOffline(false);
});
