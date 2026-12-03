import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.locator(".katex").first().waitFor();
});
test("new project status reflects absence of a saved file", async ({ page }) => {
  await expect(page.locator("footer")).toContainText("Belum disimpan");
  await expect(page.locator("footer")).not.toContainText("Tersimpan");
});
test("hiding the expanded inspector restores the viewport through toolbar and menu", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Perluas panel perhitungan", exact: true }).click();
  await expect(page.locator("main")).not.toBeVisible();
  await page.getByRole("button", { name: "Tampilkan perhitungan", exact: true }).click();
  await expect(page.locator("main")).toBeVisible();
  await page.getByRole("button", { name: "Tampilkan perhitungan", exact: true }).click();
  await page.getByRole("button", { name: "Perluas panel perhitungan", exact: true }).click();
  await page.getByRole("button", { name: "View", exact: true }).click();
  await page.getByRole("menuitem", { name: "Calculation Inspector", exact: true }).click();
  await expect(page.locator("main")).toBeVisible();
});
test("semantic matrix and input component highlights follow the selected step", async ({
  page,
}) => {
  await page
    .getByRole("navigation", { name: "Enam modul laboratorium" })
    .getByRole("button", { name: /Transformasi/ })
    .click();
  await page.getByRole("button", { name: "Terapkan contoh kelas", exact: true }).click();
  await page.getByRole("slider", { name: "Timeline perhitungan" }).fill("3");
  await expect(page.getByLabel("a12", { exact: true })).toHaveAttribute("data-highlighted", "true");
  await expect(page.getByLabel("a11", { exact: true })).toHaveAttribute(
    "data-highlighted",
    "false",
  );
  await expect(page.getByRole("button", { name: "Komponen x2: 2", exact: true })).toHaveAttribute(
    "data-highlighted",
    "true",
  );
});
test("system reduced motion snaps camera transitions and narrow settings stays reachable", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await page.locator("canvas").waitFor();
  await page.getByRole("button", { name: "Tampilan Front", exact: true }).click();
  await page.waitForTimeout(50);
  await expect(page.locator('button[data-axis="X"]')).toHaveCSS(
    "transform",
    "matrix(1, 0, 0, 1, 28, 0)",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  const box = await page
    .getByRole("button", { name: "Pengaturan aplikasi", exact: true })
    .boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Pengaturan aplikasi", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});
