import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
await mkdir("docs/testing/screenshots", { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});
await page.goto("http://localhost:1420");
await page.locator(".katex").first().waitFor();
await page.waitForTimeout(700);
await page.screenshot({ path: "docs/testing/screenshots/workspace-1440.png" });
console.log(
  JSON.stringify({
    errors,
    canvas: await page.locator("canvas").count(),
    title: await page.title(),
    overflow: await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
  }),
);
await page.getByRole("button", { name: "02 Transformasi Week 11–12" }).click();
await page.getByRole("button", { name: "Terapkan contoh kelas" }).click();
await page.getByRole("slider", { name: "Timeline perhitungan" }).fill("15");
await page.waitForTimeout(450);
await page.screenshot({ path: "docs/testing/screenshots/transform-1440.png" });
await page.setViewportSize({ width: 1280, height: 720 });
await page.waitForTimeout(300);
await page.screenshot({ path: "docs/testing/screenshots/workspace-1280.png" });
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(300);
await page.screenshot({ path: "docs/testing/screenshots/workspace-390.png" });
console.log(
  JSON.stringify({
    errors,
    overflow: await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
  }),
);
await browser.close();
