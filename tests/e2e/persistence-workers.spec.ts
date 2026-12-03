import { test, expect } from "@playwright/test";
test("failed save never discards an invalid draft in a new project", async ({ page }) => {
  await page.goto("/");
  const input = page.getByLabel("P2 X", { exact: true });
  await input.fill("1/0");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: "Project baru", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Batal", exact: true }).click();
  await expect(input).toHaveValue("1/0");
});
test("large-mesh lighting finishes from an exact worker while the interface remains usable", async ({
  page,
}) => {
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: "Impor OBJ…", exact: true }).click();
  await (
    await chooser
  ).setFiles({
    name: "worker-mesh.obj",
    mimeType: "text/plain",
    buffer: Buffer.from("v 0 0 0\nv 1 0 0\nv 0 1 0\n" + "f 1 2 3\n".repeat(2101)),
  });
  await expect(page.getByRole("button", { name: "worker-mesh.obj", exact: true })).toBeVisible();
  await page.getByLabel("Mode render", { exact: true }).selectOption("mathematical");
  await expect(
    page.getByRole("status").filter({ hasText: "Pencahayaan eksak model selesai." }),
  ).toBeVisible({ timeout: 20000 });
  await page.getByRole("button", { name: "Langkah berikutnya", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pilih operasi", exact: true })).toBeVisible();
});
