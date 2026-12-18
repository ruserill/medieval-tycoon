import { expect, test, type Page } from "@playwright/test";
import { demoGrowth } from "../src/demo";
import { newGame } from "../src/game";
import { ACTIVE_RUN, BACKUP_KEY, SAVE_KEY, parseSave, serialize } from "../src/save";
import { checkHud } from "./hud-check";

const now = Date.UTC(2026, 11, 12, 12);
const portrait = { width: 390, height: 844 };
const headerControls = ["#gems-card", "#gold-card", "#charge-action", "#gold-income", "#resources-toggle"];
test.use({ viewport: portrait, isMobile: true, hasTouch: true });

async function ready(page: Page) {
  await expect(page.locator("#tile-image")).toHaveAttribute("src", /^data:image/, { timeout: 15000 });
  await expect(page.locator("#game canvas")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

async function start(page: Page, gold = 9000, away = 0) {
  const s = newGame(now - away * 1000, 7);
  s.resources.gold = gold;
  await loadGame(page, s);
}

async function loadGame(page: Page, s: ReturnType<typeof newGame>) {
  s.animationsOff = true;
  await page.clock.setFixedTime(now);
  await page.addInitScript(([key, raw]) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, raw);
  }, [SAVE_KEY, serialize(s)]);
  await page.goto("/");
  await ready(page);
}

async function saved(page: Page) {
  const raw = await page.evaluate(([key, active]) => {
    const run = localStorage.getItem(active);
    return localStorage.getItem(run ? key + ".run." + run : key);
  }, [SAVE_KEY, ACTIVE_RUN]);
  const s = parseSave(raw!);
  expect(s).not.toBeNull();
  return s!;
}

test.describe("map, controls and saved progress", { tag: "@qa" }, () => {
  test("notch, gesture bar and rotation keep the map controls reachable", async ({ page, browserName }, info) => {
    test.skip(browserName !== "chromium", "CDP safe-area emulation requires Chromium");
    const cdp = await page.context().newCDPSession(page);
    const controls = [...headerControls, "#shop", "#settings"];
    await start(page);
    try {
      for (const [width, height, top, right, bottom, left] of [
        [390, 844, 47, 0, 34, 0], [844, 390, 0, 47, 21, 47],
      ]) {
        const insets = { top, right, bottom, left };
        await page.setViewportSize({ width, height });
        await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets });
        await page.locator("#settings").tap({ trial: true });
        const layout = await checkHud(page, controls, info);
        expect(layout.safe).toEqual(insets);
        await page.locator("#settings").tap();
        await checkHud(page, ["#modal-close", "#help"], info);
        await page.locator("#modal-close").tap();
        await expect(page.locator("#modal")).toBeHidden();
      }
    } finally {
      await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: {} });
      await cdp.detach();
    }
  });

  test("the return dialog stops input at the HUD and releases the same map point on dismissal", async ({ page }) => {
    await start(page, 9000, 90);
    const dialog = page.locator("#modal");
    await expect(page.locator("#return-ok")).toBeVisible();
    const before = await saved(page);
    const canvas = page.locator("#game canvas");
    const box = (await canvas.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2 + 15 * parseFloat(await page.locator("#zoom").innerText()) / 100;
    const hit = () => page.evaluate(([x, y]) =>
      document.elementFromPoint(x, y)?.closest("#modal, #game")?.id, [x, y]);
    expect(await hit()).toBe("modal");
    await page.touchscreen.tap(x, y);
    await expect(dialog).toBeVisible();
    await expect(page.locator("#return-ok")).toBeEnabled();
    await page.locator("#return-ok").focus();
    await page.keyboard.press("Space");
    await expect(dialog).toBeHidden();
    const after = await saved(page);
    expect(after.resources).toEqual(before.resources);
    expect(after.settlementTaps).toBe(before.settlementTaps);
    expect(after.explored).toBe(before.explored);
    expect(await hit()).toBe("game");
    await page.touchscreen.tap(x, y);
    await expect.poll(async () => (await saved(page)).settlementTaps).toBe(before.settlementTaps + 1);
    expect((await saved(page)).resources.gold).toBeGreaterThan(before.resources.gold);
  });

  test("a damaged active JSON save does not clobber backups, inactive slots or unrelated data", async ({ page }) => {
    await page.clock.setFixedTime(now);
    const backup = serialize(newGame(now, 73));
    const key = SAVE_KEY + ".run.qa";
    await page.addInitScript(([active, key, legacy, copy, backup]) => {
      if (localStorage.getItem(active)) return;
      localStorage.setItem(active, "qa");
      localStorage.setItem(key, '{"resources":');
      localStorage.setItem(legacy, backup);
      localStorage.setItem(copy, backup);
      localStorage.setItem("other-app", "retained");
    }, [ACTIVE_RUN, key, SAVE_KEY, BACKUP_KEY, backup]);
    await page.goto("/");
    await ready(page);
    await expect(page.locator("#toast")).toContainText("Не удалось прочитать сохранение");
    await page.locator("#game").press("Space");
    const recovered = await saved(page);
    await page.reload();
    await ready(page);
    expect((await saved(page)).resources).toEqual(recovered.resources);
    const kept = await page.evaluate((keys) => keys.map(k => localStorage.getItem(k)),
      [ACTIVE_RUN, SAVE_KEY, BACKUP_KEY, "other-app"]);
    expect(kept).toEqual(["qa", backup, backup, "retained"]);
  });

  test("zero gold leaves a free way back to exploration, including after reload", async ({ page }) => {
    await start(page, 0);
    const before = await saved(page);
    const game = page.locator("#game");
    await game.press("ArrowDown");
    await game.press("Space");
    expect((await saved(page)).explored).toBe(before.explored);
    await game.press("0");
    await game.press("Space");
    await game.press("Space");
    expect((await saved(page)).resources.gold).toBe(100);
    await game.press("ArrowDown");
    await game.press("Space");
    await page.reload();
    await ready(page);
    const final = await saved(page);
    expect(final.explored).toBe(before.explored + 1);
    expect(final.resources.gold).toBe(0);
  });

  test("map and mine controls can be tapped across seven screen sizes", async ({ page }, info) => {
    const state = demoGrowth(15);
    state.lastSaved = now;
    state.gems.charges = 10;
    await page.clock.install({ time: now });
    await loadGame(page, state);
    await page.locator("#game").focus();
    for (const key of ["0", "ArrowRight", "ArrowRight", "ArrowUp", "ArrowUp"])
      await page.keyboard.press(key);
    await expect(page.locator(".mine-promotion button")).toBeVisible();
    // Keep the zoom bar from timing out while Playwright tries each target.
    await page.clock.pauseAt(now + 1);
    const controls = [
      ...headerControls,
      "#zoom-out", "#zoom-in", "#center", "#clear-tool", "#deselect", "#collapse-inspector",
      "#tile-expand", ".mine-promotion button", "#stats", "#improve", "#shop", "#settings",
    ];
    for (const [width, height] of [
      [320, 568], [390, 844], [500, 292], [770, 313], [844, 390], [768, 1024], [1280, 720],
    ]) {
      await test.step(width + "×" + height, async () => {
        await page.setViewportSize({ width, height });
        await page.clock.fastForward(250);
        await page.keyboard.press("-");
        await checkHud(page, controls, info);
        // All controls are already in view. Trial taps check actionability
        // without dispatching input, so they can share the same frames.
        await Promise.all(controls.map(selector =>
          page.locator(selector).tap({ trial: true, timeout: 3500 })));
      });
    }
  });
});
