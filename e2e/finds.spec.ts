import { expect, test, type Page } from "@playwright/test";
import { getTile, newGame, stats, type State } from "../src/game";
import { demoTowns } from "../src/demo";
import { chestSites, placeChests } from "../src/finds";
import { parseSave, SAVE_KEY, serialize } from "../src/save";

const now = Date.parse("2026-12-17T12:00:00Z");
const phone = { width: 390, height: 844 };
const tiny = { width: 320, height: 568 };
const sideways = { width: 770, height: 313 };
test.use({ viewport: phone, hasTouch: true });
async function open(page: Page, s: State, route = "") {
  await page.clock.setFixedTime(new Date(now));
  await page.addInitScript(
    ([k, raw]) => {
      if (!localStorage.getItem(k)) localStorage.setItem(k, raw);
    },
    [SAVE_KEY, serialize(s)],
  );
  await page.goto("/" + route);
  await expect(page.locator("#tile-image")).toHaveAttribute(
    "src",
    /^data:image/,
  );
  await page.evaluate(() => document.fonts.ready);
}
const read = async (page: Page) =>
  parseSave(await page.evaluate((k) => localStorage.getItem(k)!, SAVE_KEY))!;
async function fits(page: Page, selector = "#modal") {
  const el = page.locator(selector);
  await expect(el).toBeVisible();
  expect(
    await el.evaluate((e) => e.scrollWidth - e.clientWidth),
  ).toBeLessThanOrEqual(1);
}
function town(away = 0) {
  const s = demoTowns();
  s.level = 11;
  s.improvements.cellar = 1;
  s.resources.food = 440;
  s.resources.wood = 50;
  s.gems.balance = 900;
  s.lastSaved = now - 1000 * away;
  expect(stats(s).income.food).toBe(22);
  return s;
}
async function rewards(page: Page) {
  await page.locator("#stats").tap();
  await page.locator('[data-cabinet="finds"]').tap();
  await page.locator('[data-cabinet="rewards"]').tap();
  await fits(page);
}

test("a real cold start books food before the return window, cancels and then credits its exact bonus once", async ({
  page,
}) => {
  await open(page, town(3600));
  const food = page.locator('[data-gain="food"]');
  await expect(food).toContainText("440 → 1 022");
  await expect(food.locator("strong")).toHaveText("+582");
  await expect(page.locator(".homecoming")).toContainText("Сборов урожая · 40");
  expect((await read(page)).resources.food).toBe(1022);
  for (const size of [tiny, sideways, phone]) {
    await page.setViewportSize(size);
    await fits(page);
    const ad = page.locator('[data-watch="16"]');
    await expect(ad).toBeInViewport({ ratio: 1 });
    await ad.tap();
    await expect(page.locator(".watch-dialog")).toContainText("+291");
    await fits(page);
    await expect(page.locator('[data-finish="view"]')).toBeInViewport({
      ratio: 1,
    });
    await expect(page.locator("[data-cancel-watch]")).toBeInViewport({
      ratio: 1,
    });
    await page.locator("[data-cancel-watch]").tap();
    await expect(food.locator("strong")).toHaveText("+582");
    expect((await read(page)).resources.food).toBe(1022);
  }
  await page.locator('[data-watch="16"]').tap();
  await page.locator('[data-finish="view"]').tap();
  await expect(page.locator('.watch-dialog[role="status"]')).toContainText(
    "+291",
  );
  await page.locator("[data-finish-ok]").tap();
  await expect(page.locator("#modal")).toBeHidden();
  expect((await read(page)).resources.food).toBe(1313);
  await page.reload();
  await expect(page.locator("#tile-image")).toHaveAttribute(
    "src",
    /^data:image/,
  );
  await expect(page.locator("#modal")).toBeHidden();
  expect((await read(page)).resources.food).toBe(1313);
});

test("a short return forecasts the next harvest, and a negative return shows the real decrease with no food bonus", async ({
  page,
}) => {
  const s = town(90);
  await open(page, s);
  const food = page.locator('[data-gain="food"]');
  await expect(food).toContainText("440 → 458");
  await expect(page.locator('[data-watch="16"]')).toHaveCount(0);
  await page.locator("#return-ok").tap();
  const next = town(3600);
  next.resources.food = 3800;
  await page.evaluate(
    ([k, raw]) => {
      // Use a different active slot so closing the existing tab cannot overwrite it.
      localStorage.setItem(k + ".active", "next");
      localStorage.setItem(k + ".run.next", raw);
    },
    [SAVE_KEY, serialize(next)],
  );
  await page.reload();
  await expect(food).toContainText("3 800 → 3 271");
  await expect(food.locator("strong")).toHaveText("0");
  await page.locator('[data-watch="16"]').tap();
  await expect(page.locator(".watch-dialog .offer-loot")).not.toContainText(
    "еда",
  );
  await page.locator('[data-finish="view"]').tap();
  await expect(page.locator("[data-finish-ok]")).toBeVisible();
  expect(
    await page.evaluate(
      (k) => JSON.parse(localStorage.getItem(k + ".run.next")!).resources.food,
      SAVE_KEY,
    ),
  ).toBe(3271);
});

test("the finds demo shows an intact mobile card, real costs, one-time loot, and a repair without touching the player's save", async ({
  page,
}) => {
  const s = newGame(now, 7);
  await page.setViewportSize(tiny);
  await open(page, s, "?demo=finds");
  await fits(page, ".inspector");
  await expect(page.locator('[data-salvage="ruin-large"]')).toContainText(
    "175 000",
  );
  await page.locator('[data-salvage="ruin-large"]').tap();
  await expect(page.locator('[data-salvage="wreck-cart"]')).toContainText(
    "500",
  );
  await expect(page.locator("#toast")).toContainText("Дальше");
  await page.locator('[data-spot="2"]').tap();
  await expect(page.locator('[data-salvage="wreck-ship"]')).toContainText(
    "95 000",
  );
  await page.locator('[data-salvage="wreck-ship"]').tap();
  await expect(page.locator("#toast")).toContainText("+1 гем.");
  const notice = page.locator("#toast");
  await expect(notice).toBeVisible();
  const ship = (await notice.boundingBox())!;
  expect(ship.y + ship.height).toBeLessThan(
    (await page.locator(".inspector").boundingBox())!.y,
  );
  await page.locator('[data-spot="1"]').tap();
  // The next inspector is taller. No fading receipt across its rewards.
  expect(await notice.isVisible()).toBe(false);
  const explore = page.locator('#do-action[data-action="reveal"]');
  await expect(explore).toBeVisible();
  for (let i = 0; i < 10 && (await explore.isVisible()); i++)
    await explore.tap();
  await expect(page.locator("#toast")).toContainText("Сундук открыт");
  await expect(explore).toHaveCount(0);
  await page.locator('[data-spot="3"]').tap();
  await page.locator('[data-watch="31"]').tap();
  await expect(page.locator(".reward-picture img")).toHaveAttribute(
    "src",
    /^data:image/,
  );
  await page.locator('[data-finish="view"]').tap();
  await expect(page.locator(".watch-dialog h2")).toHaveText(
    "Шахта восстановлена",
  );
  await page.locator("[data-finish-ok]").tap();
  await expect(page.locator("#tile-title")).toHaveText("Золотая шахта");
  await expect(page.locator('[data-watch="31"]')).toHaveCount(0);
  expect(await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)).toBe(
    serialize(s),
  );
});

test("the journal navigates only to known finds, saves the reward, and removes the consumed marker", async ({
  page,
}) => {
  const s = newGame(now, 7);
  s.level = 5;
  s.resources.gold = 100000;
  const [chest] = chestSites(s, 1);
  placeChests(s, [chest]);
  const x = chest.x,
    y = chest.y;
  await open(page, s);
  await page.locator("#open-finds").tap();
  await fits(page);
  await expect(page.locator(".find-go")).toHaveCount(1);
  await page.locator(`[data-locate="${x},${y}"]`).tap();
  await expect(page.locator("#modal")).toBeHidden();
  const explore = page.locator('#do-action[data-action="reveal"]');
  await expect(explore).toBeVisible();
  await explore.tap();
  const partial = await read(page);
  expect(getTile(partial, x, y)?.work).toBe(1);
  await page.reload();
  await page.locator("#open-finds").tap();
  await page.locator(".find-go").first().tap();
  await expect(explore).toBeVisible();
  for (let i = 0; i < 10 && (await explore.isVisible()); i++)
    await explore.tap();
  await expect(page.locator("#toast")).toContainText("Сундук открыт");
  const paid = await read(page);
  expect(paid.finds!.opened).toBe(1);
  expect(getTile(paid, x, y)!.find).toBeUndefined();
  await page.reload();
  await page.locator("#open-finds").tap();
  await expect(page.locator(`[data-locate="${x},${y}"]`)).toHaveCount(0);
  expect((await read(page)).resources).toEqual(paid.resources);
});

test("a test view, cancellation, skip purchase and cap use the same persistent reward counter", async ({
  page,
}) => {
  const s = town();
  await open(page, s);
  await rewards(page);
  const chest = page.locator('[data-watch="17"]');
  await chest.tap();
  await page.locator("[data-cancel-watch]").tap();
  expect((await read(page)).gems.balance).toBe(900);
  await page.locator('[data-skips="0"]').tap();
  await page.locator('[data-buy-skips="0"]').tap();
  expect((await read(page)).gems).toMatchObject({ skips: 20, balance: 400 });
  for (const [i, mode] of ["view", "skip", "view"].entries()) {
    await chest.tap();
    await page.locator(`[data-finish="${mode}"]`).tap();
    await page.locator("[data-finish-ok]").tap();
    const actual = await read(page);
    expect(actual.gems.balance).toBe(400 + (i + 1) * 10);
    expect(actual.gems.charges).toBe(s.gems.charges + (i + 1) * 30);
    expect(actual.gems.skips).toBe(i === 0 ? 20 : 19);
    expect(actual.rewards?.counters[17]).toBe(i + 1);
    await rewards(page);
  }
  await expect(chest).toBeDisabled();
  await page.reload();
  await rewards(page);
  await expect(chest).toBeDisabled();
});
