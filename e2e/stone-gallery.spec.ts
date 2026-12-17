import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { unzipSync } from "fflate";
import { SAVE_KEY } from "../src/save";

test("the stone album preserves the save and links to a level and banner", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(
    (key) => localStorage.setItem(key, "do-not-open"),
    SAVE_KEY,
  );
  await page.goto("/?gallery=stone&level=12");
  await expect(page.locator("#pair canvas")).toHaveCount(2);
  await expect(page.locator("#collection canvas")).toHaveCount(24);
  await expect(page.locator("#animate")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await page.locator("#prev").click();
  await expect(page.locator("#prev")).toBeDisabled();
  await expect(page.locator("#stage")).toContainText("11");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#stage")).toContainText("12");
  await page.locator('[data-banner="fern"]').click();
  await page.locator('[data-level="23"]').click();
  await expect(page).toHaveURL(/gallery=stone&level=23&banner=fern$/);
  await page.reload();
  await expect(page.locator("#next")).toBeDisabled();
  await expect(page.locator('[data-banner="fern"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    ).toBe(true);
    for (const canvas of await page.locator("#pair canvas").all()) {
      const box = await canvas.boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    }
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await page.locator('[data-zoom="1"]').click();
  await expect(page.locator("dialog")).toBeVisible();
  await expect(page.locator("#modal-heading")).toContainText("Замок");
  await page.locator("#other").click();
  await expect(page.locator("#modal-heading")).toContainText("Деревня");
  const download = page.waitForEvent("download");
  await page.locator("#picture").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("village-23.png");
  const image = await readFile(await file.path());
  expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([204, 194]);
  await page.keyboard.press("Escape");
  const current = () =>
    page
      .locator("#pair canvas")
      .last()
      .evaluate((c) => (c as HTMLCanvasElement).toDataURL());
  const still = await current();
  await page.locator("#animate").click();
  await expect.poll(current).not.toBe(still);
  await page.locator("#animate").click();
  expect(await current()).toBe(still);
  expect(
    await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY),
  ).toBe("do-not-open");
});

test("downloads 24 distinct native PNGs and retains the original studies", async ({
  page,
}) => {
  await page.goto("/?gallery=towns");
  await expect(page.locator(".collection canvas")).toHaveCount(63);
  await page.locator('a[href*="gallery=stone"]').click();
  await expect(page.locator("#stage")).toContainText("12");
  const expected = await page.locator("#collection canvas").evaluateAll((cs) =>
    cs.map((c) => (c as HTMLCanvasElement).toDataURL().split(",")[1]),
  );
  const download = page.waitForEvent("download");
  // Exercise an input while both the ZIP module and PNGs are still loading.
  await page.evaluate(() => {
    document.querySelector<HTMLButtonElement>("#zip")!.click();
    document.querySelector<HTMLButtonElement>('[data-banner="fern"]')!.click();
  });
  await expect(page).toHaveURL(/banner=fern/);
  const file = await download;
  expect(file.suggestedFilename()).toBe("quiet-valley-12-23-amber.zip");
  const art = unzipSync(await readFile(await file.path()));
  expect(Object.keys(art)).toHaveLength(24);
  const unique = new Set<string>();
  for (const type of ["castle", "village"])
    for (let level = 12; level <= 23; level++) {
      const image = Buffer.from(art[`${type}-${level}.png`]);
      expect(image.subarray(1, 4).toString()).toBe("PNG");
      expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([
        204, 194,
      ]);
      const index = (level - 12) * 2 + Number(type === "castle");
      expect(image.toString("base64")).toBe(expected[index]);
      unique.add(image.toString("base64"));
    }
  expect(unique.size).toBe(24);
  await page.goto("/?gallery=stone&level=900&banner=invalid");
  await expect(page.locator("#stage")).toContainText("12");
  await expect(page.locator('[data-banner="amber"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
