import { test, expect, type Page } from "@playwright/test";
import { previousValley } from "../tests/previous-valley";
import {
  getTile,
  isTownCentre,
  townCells,
  newGame,
  TEST_BALANCE,
} from "../src/game";
import {
  ACTIVE_RUN,
  SAVE_KEY,
  BACKUP_KEY,
  parseSave,
  serialize,
} from "../src/save";

const now = Date.parse("2026-01-01T12:00:00Z");
const activeSlot = (page: Page) =>
  page.evaluate(
    ([key, active]) => {
      const id = localStorage.getItem(active);
      return id ? key + ".run." + id : key;
    },
    [SAVE_KEY, ACTIVE_RUN],
  );
const stored = (page: Page, key: string) =>
  page.evaluate((k) => localStorage.getItem(k), key);
const art = (page: Page) => page.locator("#tile-image");
async function seed(page: Page, s = newGame(now)) {
  s.level = 9;
  s.banner = "azure";
  s.improvements.strength = 5;
  s.resources.gold = 890000;
  getTile(s, 0, 0)!.taps = 40;
  const snapshot = serialize(s);
  await page.clock.setFixedTime(new Date(now));
  await page.goto("/?new=1");
  await page.evaluate(
    ([key, bak, raw]) => {
      localStorage.setItem(key, raw);
      localStorage.setItem(bak, "old backup");
      localStorage.setItem("other-game", "keep");
    },
    [SAVE_KEY, BACKUP_KEY, snapshot],
  );
  await page.reload();
  await expect(page.locator("#confirm-reset")).toBeVisible();
  return snapshot;
}
test("a fresh start removes the campaign and backup and cannot be undone by stale tabs", async ({
  page,
  context,
}) => {
  test.setTimeout(80000);
  await page.setViewportSize({ width: 320, height: 568 });
  const snapshot = await seed(page, previousValley(now, 6));
  expect(parseSave(snapshot)?.geography).toBe(5);
  await expect(page.locator("#confirm-reset")).toBeInViewport({ ratio: 1 });
  expect(await stored(page, SAVE_KEY)).toBe(snapshot);
  expect(await stored(page, BACKUP_KEY)).toBe("old backup");
  const other = await context.newPage();
  await other.goto("/");
  await expect(art(other)).toHaveAttribute("data-art", "town-manor-9-azure");
  await page.locator("#confirm-reset").click();
  await expect(page).toHaveURL(/\/$/);
  for (const window of [page, other]) {
    await expect(art(window)).toHaveAttribute("data-art", "town-manor-1-amber");
    await expect(window.locator("#tile-kicker")).toContainText("2×2");
    await expect(window.locator("#zoom")).toHaveText("80%");
    await expect(window.locator("#gems")).toHaveText("10");
    await expect(window.locator("#modal")).toBeHidden();
  }
  await other.close();
  expect(await stored(page, SAVE_KEY)).toBeNull();
  expect(await stored(page, BACKUP_KEY)).toBeNull();
  expect(await stored(page, "other-game")).toBe("keep");
  const key = await activeSlot(page);
  const loaded = parseSave((await stored(page, key))!)!;
  expect(loaded).toMatchObject({
    geography: 6,
    level: 1,
    resources: TEST_BALANCE.start,
    settlementTaps: 0,
    explored: 4,
  });
  expect(loaded.worldSeed).toEqual(expect.any(Number));
  expect(loaded.tiles).toHaveLength(50 * 50);
  expect(loaded.classicCharts).toBeUndefined();
  expect(loaded.tiles.every((t) => !!t.biome)).toBe(true);
  const towns = loaded.tiles.filter(isTownCentre);
  expect(towns).toHaveLength(3);
  expect(towns.every((t) => townCells(loaded, t).length === 4)).toBe(true);
  await page.locator("#do-action").click();
  // Simulate an already-open version which still autosaves to the old slot.
  await page.evaluate(
    ([k, raw]) => localStorage.setItem(k, raw),
    [SAVE_KEY, snapshot],
  );
  await page.reload();
  await expect(art(page)).toHaveAttribute("data-art", "town-manor-1-amber");
  expect(parseSave((await stored(page, key))!)?.geography).toBe(6);
  await expect(page.locator("#goal-progress")).toHaveAttribute(
    "aria-valuenow",
    "1",
  );
  await page.locator("#settings").click();
  await expect(page.locator("#backup-map")).toHaveCount(0);
  await page.locator("#reset").click();
  await page.locator("#confirm-reset").click();
  await expect(page.locator("#goal-progress")).toHaveAttribute(
    "aria-valuenow",
    "0",
  );
  expect(await stored(page, key)).toBeNull();
  expect(await stored(page, SAVE_KEY)).toBeNull();
  expect(await activeSlot(page)).not.toBe(key);
});

test("cancel and failed writes keep the current campaign and its backup", async ({
  page,
}) => {
  const before = await seed(page);
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k.endsWith(".active"))
        throw new DOMException("Full", "QuotaExceededError");
      return write.call(this, k, v);
    };
  });
  await page.locator("#confirm-reset").click();
  await expect(page.getByRole("alert")).toBeVisible();
  expect(await stored(page, SAVE_KEY)).toBe(before);
  expect(await stored(page, BACKUP_KEY)).toBe("old backup");
  expect(await page.evaluate(() => localStorage.length)).toBe(3);
  await page.getByText("Вернуться в игру").click();
  await expect(art(page)).toHaveAttribute("data-art", "town-manor-9-azure");
  expect(await stored(page, BACKUP_KEY)).toBe("old backup");
});
