import { useMapShortcut } from "./map-shortcuts";
import { test, expect, type Page } from "@playwright/test";
import { getTile, stats, classicValley, type State, area, newGame, applyTownLots, tileIndex, reveal } from "../src/game";
import { buildRoad } from "../src/roads";
import { demoGrowth } from "../src/demo";
import { SAVE_KEY, serialize, parseSave } from "../src/save";

const now = Date.UTC(2026, 1, 1, 9);
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

async function open(page: Page, s: State) {
  s.lastSaved = now;
  s.tickMs = 0;
  s.animationsOff = true;
  const raw = serialize(s);
  expect(parseSave(raw)).toBeTruthy();
  await page.clock.setFixedTime(now);
  await page.addInitScript(
    ([k, v]) => {
      if (!localStorage.getItem(k)) localStorage.setItem(k, v);
    },
    [SAVE_KEY, raw],
  );
  await page.goto("/");
  await waitForMap(page);
}
async function waitForMap(page: Page) {
  await expect(page.locator("#tile-image")).toHaveAttribute(
    "src",
    /^data:image/,
    { timeout: 15000 },
  );
  await page.evaluate(() => document.fonts.ready);
}
const saved = async (page: Page) =>
  parseSave(await page.evaluate((k) => localStorage.getItem(k)!, SAVE_KEY))!;
async function tap(page: Page, x: number, y: number) {
  const box = (await page.locator("canvas").boundingBox())!;
  const z = parseInt(await page.locator("#zoom").innerText()) / 100;
  await page.touchscreen.tap(
    box.x + box.width / 2 + (x - y) * 48 * z,
    box.y + box.height / 2 + (15 + (x + y) * 24) * z,
  );
}
function river() {
  const s = classicValley(now);
  s.level = 9;
  for (const t of area(s, getTile(s, 0, 0)!, 5)) {
    t.revealed = true;
    t.terrain = "grass";
  }
  s.explored = s.tiles.filter((t) => t.revealed).length;
  s.resources.gold = 20000;
  getTile(s, 0, 1)!.building = "road";
  getTile(s, 0, 2)!.terrain = "water";
  return s;
}
test("a river beside a road offers both crossings and only charges for new tiles once", async ({
  page,
}) => {
  const s = river();
  await open(page, s);
  await tap(page, 0, 2);
  const crossing = page.locator('[data-bridge="y"]');
  await expect(crossing).toBeInViewport();
  await expect(crossing).toContainText("Построить мост");
  await expect(crossing.locator(".cost")).toHaveText("16");
  await expect(page.locator('[data-bridge="x"] .cost')).toHaveText("24");
  await crossing.tap();
  await expect(page.locator("#modal")).toBeHidden();
  await expect(crossing).toHaveCount(0);
  const result = await saved(page);
  expect(result.resources.gold).toBe(19984);
  expect(getTile(result, 0, 2)).toMatchObject({
    building: "bridge",
    bridgeAxis: "y",
  });
  expect(getTile(result, 0, 3)?.building).toBe("road");
  expect(getTile(result, 1, 2)?.building).toBeUndefined();
});
test("the selected road start is retained while cancelling tree clearance on a bridge", async ({
  page,
}) => {
  const s = river();
  getTile(s, 0, 3)!.terrain = "forest";
  await open(page, s);
  await useMapShortcut(page, "road", "tap");
  await tap(page, 0, 1);
  // Only a route to the far bank includes its forest in the work.
  await tap(page, 0, 3);
  await expect(page.locator("#modal")).toContainText("На пути вырубят лес");
  await expect(page.locator(".road-price > span:last-child .cost")).toHaveText("16");
  await page.locator("#road-cancel").tap();
  const cancelled = await saved(page);
  expect(cancelled.resources.gold).toBe(20000);
  expect(getTile(cancelled, 0, 2)?.building).toBeUndefined();
  expect(getTile(cancelled, 0, 3)?.terrain).toBe("forest");
  await tap(page, 0, 3);
  await page.locator("#road-confirm").tap();
  const result = await saved(page);
  expect(result.resources.gold).toBe(19984);
  expect(getTile(result, 0, 2)?.building).toBe("bridge");
  expect(getTile(result, 0, 3)).toMatchObject({ terrain: "grass", building: "road" });
});
test("deselection dismisses both the card and the castle journal without consuming another tap", async ({
  page,
}) => {
  await open(page, river());
  await tap(page, 0, 0);
  await expect(page.locator(".journal")).toBeVisible();
  const before = await saved(page);
  await page.locator("#deselect").tap();
  await expect(page.locator(".journal")).toBeHidden();
  await expect(page.locator(".inspector")).toBeHidden();
  await page.keyboard.press("-");
  await page.keyboard.press("Enter");
  await expect(page.locator(".inspector")).toBeHidden();
  expect((await saved(page)).resources.gold).toBe(before.resources.gold);
  await tap(page, 0, 2);
  await expect(page.locator("[data-bridge]").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".inspector")).toBeHidden();
  await tap(page, 1, 1);
  await expect(page.locator(".inspector")).toBeVisible();
  await tap(page, 1, 1);
  await expect(page.locator(".inspector")).toBeHidden();
});
test("a village with 80 lands explains the castle lock on its collapsed upgrade button", { tag: "@layout" }, async ({ page }) => {
  const s = newGame(now, 4);
  const at = (x: number, y: number) => getTile(s, x, y)!;
  s.level = 5;
  s.resources.gold = 30000;
  expect(applyTownLots(s, [[tileIndex(-1, -6), 1, 1]])).toBe(true);
  for (const y of [-2, -3, -4, -5]) {
    const t = at(0, y);
    while (!t.revealed) expect(reveal(s, t)).toBeNull();
  }
  expect(buildRoad(s, at(0, -2), at(0, -5)).error).toBeFalsy();
  at(-1, -6).rank = 5;
  for (const t of area(s, at(0, 0), 6)) {
    if (s.explored === 80) break;
    if (t.revealed || t.building || t.find) continue;
    t.revealed = true;
    s.explored++;
  }
  s.resources.gold = 12400;
  await open(page, s);
  const selectVillage = async () => {
    await page.locator("#game").focus();
    await page.keyboard.press("0");
    await page.keyboard.press("ArrowLeft");
    for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowUp");
  };
  await selectVillage();
  const upgrade = page.locator("#village-upgrade");
  const collect = page.locator("#do-action");
  const lock = upgrade.locator(".village-lock");
  await expect(page.locator("#town-rank")).toHaveText("5");
  await expect(page.locator("#village-task")).toHaveText("Земли · 80 / 80");
  await expect(upgrade).toBeDisabled();
  await expect(upgrade.locator(".village-price")).toHaveText("4 000");
  await expect(lock).toHaveText("Нужен замок ур. 6 (сейчас 5)");
  for (const [width, height] of [[390, 844], [455, 260], [500, 292], [320, 568], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator("#tile-expand")).toHaveAttribute("aria-expanded", "false");
    for (const item of [upgrade, lock, collect])
      await expect(item, `${width}×${height}`).toBeInViewport({ ratio: 1 });
    await expect.poll(() => lock.evaluate(el => {
      const box = el.getBoundingClientRect();
      const button = el.closest("button")!.getBoundingClientRect();
      const collect = document.querySelector("#do-action")!;
      return collect.scrollWidth <= collect.clientWidth + 1 &&
        el.scrollWidth <= el.clientWidth && box.left >= button.left && box.right <= button.right &&
        box.top >= button.top && box.bottom <= button.bottom;
    }), { message: `Castle requirement at ${width}×${height}` }).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#game").focus();
  await page.keyboard.press("0");
  await page.keyboard.press("Space");
  await page.locator("#upgrade").tap();
  await page.locator("#level-ok").tap();
  await selectVillage();
  await expect(lock).toHaveCount(0);
  await expect(upgrade).toBeEnabled();
  const before = await saved(page);
  expect(before.level).toBe(6);
  await upgrade.tap();
  await expect(page.locator("#town-rank")).toHaveText("6");
  expect((await saved(page)).resources.gold).toBe(before.resources.gold - 4000);
});
test("settlement controls fit after rotating, a free specialty persists and the main upgrade spends once", { tag: "@layout" }, async ({
  page,
}) => {
  const s = demoGrowth(11);
  s.resources.gold = 150000;
  await open(page, s);
  await page.locator("#game").focus();
  await page.keyboard.press("0");
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowDown");
  await expect(page.locator("#tile-title")).toHaveText("Деревня");
  await expect(page.locator("#town-rank")).toHaveText("9");
  await expect(page.locator("#tile-detail [data-ledger]")).toHaveCount(0);
  await expect(page.locator("#village-upgrade.primary")).toBeEnabled();
  await expect(
    page.locator("#specialty.specialty-needed"),
  ).toHaveAccessibleName(/не выбрана/);
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [480, 320],
    [500, 292],
    [568, 320],
    [770, 313],
    [844, 390],
    [1024, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const broken: string[] = [];
            const box = (q: string) =>
              document.querySelector(q)!.getBoundingClientRect();
            const card = box(".inspector");
            const reserve = box("#town-limit");
            if (box("#tile-title").bottom > reserve.top) broken.push("title");
            for (const q of [
              "#specialty",
              "#do-action",
              "#village-upgrade",
              "#town-limit",
            ]) {
              const el = document.querySelector<HTMLElement>(q)!;
              const b = el.getBoundingClientRect();
              if (
                b.width < 20 ||
                b.top < card.top ||
                b.bottom > card.bottom - 1 ||
                b.left < card.left ||
                b.right > card.right ||
                el.scrollWidth > el.clientWidth + 1
              )
                broken.push(q);
              if (
                !el.contains(
                  document.elementFromPoint(
                    b.x + b.width / 2,
                    b.y + b.height / 2,
                  ),
                )
              )
                broken.push("covered " + q);
            }
            for (const t of document.querySelectorAll("#clear-tool")) {
              const b = t.getBoundingClientRect();
              if (
                !t.contains(
                  document.elementFromPoint(
                    b.x + b.width / 2,
                    b.y + b.height / 2,
                  ),
                )
              )
                broken.push("tool");
            }
            return broken;
          }),
        { message: `${width}×${height}` },
      )
      .toEqual([]);
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await page.locator("#specialty").tap();
  await page.locator("[data-specialty=gold]").tap();
  await expect(page.locator("#specialty")).toContainText("Торговцы");
  await expect(page.locator(".specialty-needed")).toHaveCount(0);
  expect((await saved(page)).resources.gold).toBe(150000);
  await page.locator("#village-upgrade").tap();
  await expect(page.locator("#town-rank")).toHaveText("10");
  const result = await saved(page);
  expect(result.resources.gold).toBe(88000);
  expect(getTile(result, 0, 4)).toMatchObject({ rank: 10, specialty: "gold" });
  await page.reload();
  await waitForMap(page);
  await page.locator("#game").focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowDown");
  await expect(page.locator("#specialty")).toContainText("Торговцы");
});
