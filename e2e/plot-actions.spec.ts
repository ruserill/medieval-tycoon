import { useMapShortcut } from "./map-shortcuts";
import { test, expect, type Page } from "@playwright/test";
import { getTile, stats, classicValley, type State, area } from "../src/game";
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
  await tap(page, 0, 2);
  await expect(page.locator("[data-bridge]")).toHaveCount(1);
  await page.locator("[data-bridge]").tap();
  await page.locator("#road-cancel").tap();
  expect((await saved(page)).resources.gold).toBe(20000);
  await page.locator("[data-bridge]").tap();
  await page.locator("#road-confirm").tap();
  const result = await saved(page);
  expect(result.resources.gold).toBe(19984);
  expect(getTile(result, 0, 2)?.building).toBe("bridge");
  expect(getTile(result, 0, 3)?.terrain).toBe("grass");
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
