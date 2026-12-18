import { expect, test } from "@playwright/test";
import { CHAPTER_LEVELS, improvementIds, newGame } from "../src/game";
import { SAVE_KEY, serialize } from "../src/save";
import { studyIconSource, type StudyIcon } from "../src/study-icons";

test("council emblems fit beside titles on phones and desktop", async ({
  page,
}) => {
  await page.goto("/?demo=promotion&level=" + CHAPTER_LEVELS);
  const pictures = page.locator(".level-studies .study-icon");
  await expect(pictures.first()).toBeVisible({ timeout: 15000 });
  const announced = await pictures.evaluateAll((nodes) =>
    nodes.map((n) => n.getAttribute("src")),
  );
  await page.locator("#level-ok").click();
  await page.locator("[data-tool=improve]").click();
  const icons = page.locator(".study-choice .study-icon");
  await expect(icons.first()).toBeVisible();
  const shown = await icons.evaluateAll((nodes) =>
    nodes.map((n) => n.getAttribute("src")),
  );
  expect(shown).toEqual(expect.arrayContaining(announced));
  const assets = await page.evaluate(
    async (urls) => {
      await document.fonts.ready;
      return Promise.all(
        urls.map(async (url) => {
          const image = new Image();
          image.src = url;
          await image.decode();
          return { url, w: image.naturalWidth, h: image.naturalHeight };
        }),
      );
    },
    ([...improvementIds, "gemStrength"] as StudyIcon[]).map(studyIconSource),
  );
  for (const { url, w, h } of assets) {
    expect(w > 0 && h > 0, url).toBe(true);
    if (url.startsWith("/icons/studies/")) expect([w, h], url).toEqual([28, 28]);
  }
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    const overlap = await icons.evaluateAll((nodes) =>
      nodes.flatMap((icon) => {
        const button = icon.closest("button")!;
        const box = icon.getBoundingClientRect();
        const title = button.querySelector("strong")!.getBoundingClientRect();
        return box.right > title.left ||
          button.scrollWidth > button.clientWidth + 1
          ? [icon.getAttribute("src")]
          : [];
      }),
    );
    expect(overlap).toEqual([]);
  }
});

test("the gem balance remains visible above the actions on a short phone", async ({
  page,
}) => {
  const state = newGame(Date.now(), 7);
  state.level = CHAPTER_LEVELS;
  state.gems.balance = 1000;
  await page.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    [SAVE_KEY, serialize(state)],
  );
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto("/");
  await page.locator("[data-tool=improve]").click();
  await page.locator("[data-study-gems=training]").click();
  await expect(page.locator(".study-title .study-icon")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const balance = page.locator("#modal .clear-yield");
  await expect(balance).toContainText("Останется");
  await expect(balance).toBeInViewport({ ratio: 1 });
  const visible = await balance.evaluate((element) => {
    const buttons = element.parentElement!.querySelector(".clear-buttons")!;
    return (
      element.getBoundingClientRect().bottom <=
      buttons.getBoundingClientRect().top
    );
  });
  expect(visible).toBe(true);
});
