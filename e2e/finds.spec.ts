import { useMapShortcut } from "./map-shortcuts";
import { expect, test, type Page } from "@playwright/test";
import { addChunk, chunkId, getTile, newGame, plotWork, reveal, stats, townCells, type State } from "../src/game";
import { demoTowns } from "../src/demo";
import { chestSites, placeChests, surveyFinds } from "../src/finds";
import { parseSave, SAVE_KEY, serialize } from "../src/save";
import { emptyBook } from "../src/reward-data";
import { previousValley } from "../tests/previous-valley";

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
    { timeout: 15000 },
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
  const s = demoTowns(false, now);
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

function incomeValley(views = 0, paid = 0, gems = 1500) {
  const s = newGame(now, 7);
  s.level = 4;
  s.animationsOff = true;
  s.gems.skips = 1;
  s.gems.balance = gems;
  if (views) {
    const book = s.rewards = emptyBook();
    book.serial = views + paid;
    book.counters[15] = views;
    book.paidIncome = paid;
    // The fourth view has just finished. Its normal 20-minute pause has not.
    if (views === 4 && !paid) book.nextIncome = now + 894000;
  }
  return s;
}

async function incomeMenu(page: Page, s: State) {
  await open(page, s);
  const toggle = page.locator("#resources-toggle");
  const list = page.locator("#resources-list");
  const boost = list.locator("#income-boost");
  const note = boost.locator(".boost-note");
  const rate = page.locator("#gold-rate");
  const gold = page.locator("#gold");
  const at = (seconds: number) => page.clock.setFixedTime(now + seconds * 1000);
  const reload = async () => {
    await page.reload();
    await expect(page.locator("#tile-image")).toHaveAttribute("src", /^data:image/, { timeout: 15000 });
    await toggle.tap();
  };
  const preview = async () => {
    await expect(boost).toBeEnabled();
    await boost.tap();
    await expect(list).toBeHidden();
    await expect(page.locator(".watch-dialog h2")).toHaveText("Тройной доход");
    await expect(page.locator(".watch-dialog p")).toContainText("34");
    await expect(page.locator(".watch-dialog p")).toContainText("Вне игры");
  };
  const watch = async () => {
    await preview();
    await page.locator('[data-finish="view"]').tap();
    await expect(page.locator('.watch-dialog[role="status"]')).toContainText("Тройной доход");
    await page.locator("[data-finish-ok]").tap();
    await expect(page.locator("#modal")).toBeHidden();
    await toggle.tap();
  };
  const paidOffer = async () => {
    await expect(boost).toHaveAttribute("data-phase", "paid");
    await expect(boost).toBeEnabled();
    await expect(boost).toContainText("Доход ×5");
    await expect(boost).toHaveAccessibleName("Доход ×5 · 500 гемов за 40 начислений");
    await expect(boost.locator(".boost-meta img")).toBeVisible();
    await expect(note).toContainText("500");
    await fits(page, "#income-boost");
  };
  await toggle.tap();
  return { toggle, list, boost, note, rate, gold, at, reload, preview, watch, paidOffer };
}

test("the stock menu previews triple income, cancels safely and counts down to the next view", { tag: "@qa" }, async ({ page }) => {
  await page.setViewportSize({ width: 500, height: 292 });
  const { toggle, list, boost, note, rate, gold, at, reload, preview, watch } = await incomeMenu(page, incomeValley());
  await list.locator("button.population").press("ArrowUp");
  await expect(boost).toBeFocused();
  await expect(boost).toHaveAttribute("data-phase", "ready");
  await expect(boost).toContainText("Доход ×3");
  await expect(note).toHaveText("34 начисления · 4/4");
  await preview();
  // Keep the dialog open through both rotations, including the skip action.
  for (const [width, height] of [[320, 568], [400, 292], [455, 292], [496, 292], [500, 292], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await fits(page, ".watch-dialog");
    await fits(page, ".watch-actions");
    for (const action of ['[data-finish="view"]', '[data-finish="skip"]', "[data-cancel-watch]"]) {
      await expect(page.locator(action), width + " × " + height).toBeInViewport({ ratio: 1 });
    }
  }
  await page.locator("[data-cancel-watch]").tap();
  await expect(page.locator("#modal")).toBeHidden();
  await expect(toggle).toBeFocused();
  await expect(rate).toHaveText("+165 / 9 сек");
  expect((await read(page)).rewards?.counters[15] ?? 0).toBe(0);

  await toggle.tap();
  await watch();
  await expect(boost).toBeDisabled();
  await expect(boost).toHaveAttribute("data-phase", "active");
  await expect(note).toHaveText("Действует · 5:06");
  await expect(rate).toHaveText("+495 / 9 сек");
  await at(1);
  await expect(note).toHaveText("Действует · 5:05");
  await expect(gold).toHaveText("9 000");
  await at(9);
  await expect(note).toHaveText("Действует · 4:57");
  await expect(gold).toHaveText("9 495");
  await expect.poll(async () => (await read(page)).rewards?.incomeMs).toBe(297000);
  await page.setViewportSize(tiny);
  await reload();
  await expect(note).toHaveText("Действует · 4:57");
  await at(305);
  await expect(note).toHaveText("Действует · 0:01");
  await expect(gold).toHaveText("25 335");
  // The final tripled payment is number 34. Only the next one pays 165.
  await at(306);
  await expect(gold).toHaveText("25 830");
  await expect(rate).toHaveText("+165 / 9 сек");
  await expect(note).toHaveText("Перерыв · 14:54");
  await expect(boost).toHaveAttribute("data-phase", "blocked");
  await at(315);
  await expect(gold).toHaveText("25 995");
  await at(1199);
  await expect(note).toHaveText("Перерыв · 0:01");
  await expect(boost).toBeDisabled();
  await at(1200);
  await expect(boost).toHaveAttribute("data-phase", "ready");
  await expect(note).toHaveText("34 начисления · 3/4");
  await expect(boost).toBeEnabled();
  expect((await read(page)).gems.skips).toBe(1);
});

test("the fourth view pays all 34 ticks from a partial cycle and immediately unlocks paid income", async ({ page }) => {
  const s = incomeValley(3);
  s.tickMs = 4000;
  await page.setViewportSize(sideways);
  const { boost, note, gold, rate, at, watch, paidOffer } = await incomeMenu(page, s);
  await expect(note).toHaveText("34 начисления · 1/4");
  await watch();
  await expect(note).toHaveText("Действует · 5:02");
  await expect(boost).toContainText("Доход ×3");
  await at(5);
  await expect(gold).toHaveText("9 495");
  await at(301);
  await expect(note).toHaveText("Действует · 0:01");
  await expect(boost).toBeDisabled();
  await expect(gold).toHaveText("25 335");
  await at(302);
  await paidOffer();
  await expect(rate).toHaveText("+165 / 9 сек");
  await expect(gold).toHaveText("25 830");
  const after = await read(page);
  expect(after.rewards?.counters[15]).toBe(4);
  expect(after.gems.balance).toBe(1500);
});

test("paid income cancels freely and a double confirmation buys 40 ticks only once across reload", { tag: "@qa" }, async ({ page }) => {
  await page.setViewportSize(tiny);
  const { toggle, boost, note, gold, rate, at, reload, paidOffer } = await incomeMenu(page, incomeValley(4));
  await paidOffer();
  await boost.tap();
  const dialog = page.locator(".income-purchase");
  await fits(page, ".income-purchase");
  await expect(dialog.locator(".income-balance")).toHaveText("1 500 → 1 000");
  await expect(dialog).toContainText("40 начислений");
  await expect(page.locator("#income-confirm")).toContainText("500 гемов");
  await expect(page.locator(".watch-dialog")).toHaveCount(0);
  await page.locator("#income-cancel").tap();
  await expect(page.locator("#modal")).toBeHidden();
  expect((await read(page)).gems.balance).toBe(1500);
  await expect(rate).toHaveText("+165 / 9 сек");
  await toggle.tap();
  await paidOffer();
  await boost.tap();
  for (const [width, height] of [[320, 568], [400, 292], [455, 292], [496, 292], [770, 313], [320, 568], [500, 292]]) {
    await page.setViewportSize({ width, height });
    await fits(page, ".income-purchase");
    await fits(page, ".watch-actions");
    for (const id of ["#income-confirm", "#income-cancel"]) {
      await expect(page.locator(id), width + " × " + height).toBeInViewport({ ratio: 1 });
    }
  }
  await page.locator("#income-confirm").dblclick();
  await expect(page.locator("#modal")).toBeHidden();
  const bought = await read(page);
  expect(bought.gems).toMatchObject({ balance: 1000, skips: 1 });
  expect(bought.rewards).toMatchObject({ paidIncome: 1, incomeMultiplier: 5, incomeMs: 360000 });
  await toggle.tap();
  await expect(note).toHaveText("Действует · 6:00");
  await expect(rate).toHaveText("+825 / 9 сек");
  await at(9);
  await expect(gold).toHaveText("9 825");
  await expect.poll(async () => (await read(page)).rewards?.incomeMs).toBe(351000);
  await reload();
  await expect(note).toHaveText("Действует · 5:51");
  await expect(boost).toBeDisabled();
  await expect(boost).toContainText("Доход ×5");
  await at(359);
  await expect(note).toHaveText("Действует · 0:01");
  await expect(gold).toHaveText("41 175");
  await at(360);
  await expect(gold).toHaveText("42 000");
  await paidOffer();
  await at(369);
  await expect(gold).toHaveText("42 165");
  expect((await read(page)).gems.balance).toBe(1000);
});

test("499 gems opens the gem shop directly without buying income or using a view", { tag: "@qa" }, async ({ page }) => {
  const { boost, rate, paidOffer } = await incomeMenu(page, incomeValley(4, 0, 499));
  await paidOffer();
  await boost.tap();
  await expect(page.locator('[data-treasury="shop"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#gem-balance")).toHaveText("499");
  await expect(page.locator("#income-confirm, .watch-dialog, .checkout")).toHaveCount(0);
  await page.locator("#modal-close").tap();
  await expect(rate).toHaveText("+165 / 9 сек");
  const s = await read(page);
  expect(s.gems).toMatchObject({ balance: 499, skips: 1 });
  expect(s.rewards).toMatchObject({ counters: { 15: 4 }, paidIncome: 0, incomeMs: 0 });
});

test("the sixth paid income from Finds is the tenth daily activation and expires after its last tick", { tag: "@qa" }, async ({ page }) => {
  const s = incomeValley(4, 5, 500);
  s.tickMs = 8000;
  const { toggle, boost, note, rate, gold, at, reload, paidOffer } = await incomeMenu(page, s);
  await paidOffer();
  await toggle.tap();
  await rewards(page);
  const buy = page.locator("[data-buy-income]");
  await expect(buy).not.toHaveAttribute("data-watch");
  await expect(page.locator('[data-watch="15"]')).toHaveCount(0);
  await buy.tap();
  await expect(page.locator(".income-balance")).toHaveText("500 → 0");
  await page.locator("#income-confirm").tap();
  await expect(page.locator("#modal")).toBeHidden();
  await toggle.tap();
  await expect(note).toHaveText("Действует · 5:52");
  await expect(rate).toHaveText("+825 / 9 сек");
  await at(351);
  await expect(note).toHaveText("Действует · 0:01");
  await expect(gold).toHaveText("41 175");
  await at(352);
  await expect(gold).toHaveText("42 000");
  await expect(rate).toHaveText("+165 / 9 сек");
  await expect(note).toHaveText("На сегодня всё");
  await expect(boost).toBeDisabled();
  await at(361);
  await expect(gold).toHaveText("42 165");
  await reload();
  await expect(note).toHaveText("На сегодня всё");
  await expect(boost).toBeDisabled();
  const after = await read(page);
  expect(after.gems.balance).toBe(0);
  expect(after.rewards).toMatchObject({ counters: { 15: 4 }, paidIncome: 6, incomeMs: 0 });
});

test("a cold return uses normal offline gold and consumes time from paid income", { tag: "@qa" }, async ({ page }) => {
  const s = incomeValley(4, 1, 1000);
  s.lastSaved = now - 90000;
  s.rewards!.incomeMultiplier = 5;
  s.rewards!.incomeMs = 360000;
  await open(page, s);
  // Only 10% of ten unboosted 165-gold cycles is credited while away.
  await expect(page.locator('[data-gain="gold"] strong')).toHaveText("+165");
  await page.locator("#return-ok").tap();
  await expect(page.locator("#gold")).toHaveText("9 165");
  await page.locator("#resources-toggle").tap();
  await expect(page.locator("#income-boost .boost-note")).toHaveText("Действует · 4:30");
  await expect(page.locator("#gold-rate")).toHaveText("+825 / 9 сек");
  await page.clock.setFixedTime(now + 9000);
  await expect(page.locator("#gold")).toHaveText("9 990");
  expect((await read(page)).gems.balance).toBe(1000);
});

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

test("a sea barge shows all three rewards and its level 15 lock without granting iron early", { tag: "@layout" }, async ({ page }) => {
  const s = newGame(now, 4);
  s.animationsOff = true;
  s.level = 14;
  s.resources.gold = 1000000;
  const boat = getTile(s, 7, 17)!;
  expect(boat.biome).toBe("sea");
  boat.find = "wreck-boat";
  boat.revealed = true;
  s.explored++;
  await open(page, s);
  await useMapShortcut(page, "finds", "tap");
  await page.locator('[data-locate="7,17"]').tap();
  const button = page.locator('[data-salvage="wreck-boat"]');
  const lock = page.locator("#tile-action .action-hint");
  const rewards = page.locator(".salvage-summary .find-loot > span");
  await expect(button).toContainText("20 000");
  await expect(button).toBeDisabled();
  await expect(lock).toContainText("Нужен замок ур. 15");
  await expect(rewards).toHaveText([/железа/, /супернажатия/, /рыба/]);
  for (const [width, height] of [[390, 844], [455, 260], [496, 292], [500, 292]]) {
    await page.setViewportSize({ width, height });
    for (const item of [button, lock, ...await rewards.all()]) {
      await expect(item, `${width}×${height}`).toBeInViewport({ ratio: 1 });
    }
  }
  const before = await read(page);
  await page.locator("#game").focus();
  await page.keyboard.press("Space");
  const after = await read(page);
  expect(getTile(after, 7, 17)!.find).toBe("wreck-boat");
  expect(after.resources.gold).toBe(before.resources.gold);
  expect(after.materials.iron).toBe(0);
  expect(after.gems.charges).toBe(before.gems.charges);
  expect(after.finds).toEqual(before.finds);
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
  const amounts = page.locator("#tile-yield .salvage-gold strong");
  await expect(amounts).toHaveCount(3);
  const net = await amounts.last().innerText();
  const gain = page.locator(".find-gain");
  await page.locator('[data-salvage="ruin-large"]').tap();
  await expect(page.locator('[data-salvage="wreck-cart"]')).toContainText(
    "500",
  );
  await expect(gain).toHaveText(net);
  await expect(page.locator("#toast.visible")).toHaveCount(0);
  await expect(amounts).toHaveText(["−500", "0", "−500"]);
  // A second tap in the same position while still double-tapping is
  // intentionally ignored, so let the first receipt finish on its own.
  await expect(gain).toHaveCount(0);
  await page.locator('[data-salvage="wreck-cart"]').tap();
  await expect(gain.locator("strong")).toHaveText("−500");
  await expect(gain.locator('span:has([src="/icons/stone.svg"])')).toHaveText("+3 943");
  await page.locator('[data-spot="2"]').tap();
  await expect(page.locator('[data-salvage="wreck-ship"]')).toContainText(
    "95 000",
  );
  const shipNet = await amounts.last().innerText();
  await page.locator('[data-salvage="wreck-ship"]').tap();
  await expect(gain.locator("strong")).toHaveText(shipNet);
  await expect(gain.locator('span:has([src="/icons/gems.svg"])')).toHaveText("+1");
  await expect(gain.locator('span:has([src="/icons/iron.svg"])')).toHaveText(/^\+2/);
  const ship = (await gain.boundingBox())!;
  expect(ship.y + ship.height).toBeLessThan(
    (await page.locator(".inspector").boundingBox())!.y,
  );
  await page.locator('[data-spot="1"]').tap();
  // The next inspector is taller. No fading receipt across its rewards.
  await expect(gain).toHaveCount(0);
  const explore = page.locator('#do-action[data-action="reveal"]');
  await expect(explore).toBeVisible();
  for (let i = 0; i < 10 && (await explore.isVisible()); i++)
    await explore.tap();
  await expect(gain.locator("strong")).toHaveText(/^\+/);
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

test("the signed loot amount stays above the bottom card and lasts two seconds without motion", async ({
  page,
}) => {
  const s = previousValley(now, 38181);
  s.animationsOff = true;
  s.level = 11;
  s.resources.gold = 1000000;
  const t = getTile(s, -18, 16)!;
  t.revealed = true;
  t.find = "ruin-large";
  s.explored++;
  await page.clock.install({ time: now });
  await open(page, s);
  await useMapShortcut(page, "finds", "tap");
  await page.locator('[data-locate="-18,16"]').tap();
  const panel = page.locator(".inspector");
  await page.setViewportSize({ width: 480, height: 300 });
  await fits(page, ".salvage-gold");
  const price = await panel.locator(".salvage-gold strong").last().innerText();
  await page.clock.pauseAt(now + 1);
  await page.locator("[data-salvage=ruin-large]").tap();
  const gain = page.locator(".find-gain");
  await expect(gain).toHaveText(price);
  const bounds = (await gain.boundingBox())!;
  expect(bounds.y + bounds.height).toBeLessThan((await panel.boundingBox())!.y);
  expect((await read(page)).resources.gold - s.resources.gold).toBe(
    Number(price.replace(/\s/g, "")),
  );
  await page.clock.fastForward(1999);
  await expect(gain).toBeVisible();
  await page.clock.fastForward(1);
  await expect(gain).toHaveCount(0);
});

test("a courtyard chest keeps the last tap visible and credits the chest and village separately", { tag: "@layout" }, async ({ page }) => {
  const s = newGame(now, 4);
  const yard = getTile(s, 0, 4)!;
  placeChests(s, [yard]);
  for (const y of [1, 2, 3]) {
    const t = getTile(s, 0, y)!;
    while (!t.revealed) expect(reveal(s, t)).toBeNull();
  }
  for (let i = 0; i < 7; i++) expect(reveal(s, yard)).toBeNull();
  s.animationsOff = true;
  s.gems.charges = 1;
  await page.clock.install({ time: now });
  await open(page, s);
  await page.locator("#charge-action").tap();
  await page.locator("#game").focus();
  await page.keyboard.press("0");
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowDown");
  await expect(page.locator("#tile-title")).toHaveText("Сундук");
  // The original four points return 360 gold, even with five points left on the chest.
  await expect(page.locator("#tile-yield")).toContainText("+7 010");
  const finish = page.locator('#do-action[data-action="reveal"]');
  const price = page.locator("#tile-action .cost");
  await expect(price).toHaveText("500");
  for (const [width, height] of [[320, 568], [390, 844], [455, 260], [568, 320], [770, 313], [844, 390], [500, 292]]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator("#tile-expand")).toHaveAttribute("aria-expanded", "false");
    for (const item of [finish, price, page.locator("#tile-yield")])
      await expect(item, `${width}×${height}`).toBeInViewport({ ratio: 1 });
  }
  await page.clock.pauseAt(now + 1);
  await finish.tap();
  const receipt = page.locator(".find-gain .yard-rewards");
  await expect(receipt.locator("strong")).toHaveText(["+7 010", "+3 000"]);
  const bounds = (await receipt.boundingBox())!;
  const hud = (await page.locator("#gold-card").boundingBox())!;
  expect(bounds.y).toBeGreaterThan(hud.y + hud.height);
  expect(bounds.y + bounds.height).toBeLessThan((await page.locator(".inspector").boundingBox())!.y);
  const paid = await read(page);
  expect(paid.resources.gold).toBe(s.resources.gold + 7010 + 3000 - 500);
  expect(paid.gems.charges).toBe(0);
  expect(paid.finds!.opened).toBe(1);
  expect(townCells(paid, getTile(paid, 0, 4)!).filter(t => t.revealed)).toHaveLength(4);
  await page.clock.resume();
  await page.reload();
  await expect(page.locator("#tile-image")).toHaveAttribute("src", /^data:image/, { timeout: 15000 });
  expect((await read(page)).resources.gold).toBe(paid.resources.gold);
});

test("chest waves repeat after five seconds, respect reduced motion and leave hidden rewards out of the journal", { tag: "@qa" }, async ({ page }) => {
  const s = newGame(now, 6);
  s.level = 5;
  const seen = getTile(s, 0, 1)!;
  seen.find = "chest";
  seen.work = plotWork(seen) - 1;
  const hidden = getTile(s, 3, 3)!;
  const rare = getTile(s, -3, -3)!;
  const rich = getTile(s, -4, -2)!;
  hidden.find = "chest";
  rare.find = "chest-rare";
  rich.find = "chest-rich";
  // Start without animations so the first wave begins at a known instant.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install({ time: now });
  await open(page, s);
  await page.clock.pauseAt(now + 1);
  const box = (await page.locator("#game canvas").boundingBox())!;
  const zoom = parseFloat(await page.locator("#zoom").innerText()) / 100;
  // Sample only the ring around each plot. A blinking flag or a timer in
  // the HUD must not count as a wave. Compare phases, not reference images.
  const frames = async (ms: number) => {
    await page.clock.fastForward(ms - 160);
    await page.clock.runFor(160);
    return Promise.all([seen, hidden, rare, rich].map(({ x, y }) =>
      page.screenshot({ clip: {
        x: Math.round(box.x + box.width / 2 + ((x - y) * 48 - 34) * zoom),
        y: Math.round(box.y + box.height / 2 + ((x + y) * 24) * zoom),
        width: Math.round(68 * zoom), height: Math.round(30 * zoom),
      } }),
    ));
  };
  const changed = (a: Buffer[], b: Buffer[]) => a.map((frame, i) => !frame.equals(b[i]));
  const still = await frames(4500);
  expect(changed(still, await frames(1050))).toEqual([false, false, false, false]);
  // The media event is delivered by Chromium outside the emulated clock.
  await Promise.all([
    page.evaluate(() => new Promise<void>(resolve => {
      const reduced = matchMedia("(prefers-reduced-motion: reduce)");
      if (!reduced.matches) resolve();
      else reduced.addEventListener("change", () => resolve(), { once: true });
    })),
    page.emulateMedia({ reducedMotion: "no-preference" }),
  ]);
  await page.clock.runFor(120);
  const quiet = await frames(4400);
  const wave = await frames(1050);
  expect(changed(quiet, wave)).toEqual([true, true, true, false]);

  await page.locator("#game").focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#tile-title")).toHaveText("Сундук");
  await page.keyboard.press("Space");
  await page.keyboard.press("0");
  const collected = await frames(3930);
  expect(changed(collected, await frames(1070))).toEqual([false, true, true, false]);
  await page.clock.resume();
  const after = await read(page);
  expect(after.finds!.opened).toBe(1);
  expect(getTile(after, 0, 1)?.find).toBeUndefined();
  for (const { x, y, find } of [hidden, rare, rich])
    expect(getTile(after, x, y)).toMatchObject({ revealed: false, find });
  await useMapShortcut(page, "finds", "tap");
  await expect(page.locator(".find-note").first()).toContainText("Шанс найти сундук");
  await expect(page.locator("[data-locate]")).toHaveCount(0);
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
  await useMapShortcut(page, "finds", "tap");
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
  await useMapShortcut(page, "finds", "tap");
  await page.locator(".find-go").first().tap();
  await expect(explore).toBeVisible();
  for (let i = 0; i < 10 && (await explore.isVisible()); i++)
    await explore.tap();
  await expect(page.locator(".find-gain strong")).toHaveText(/^\+/);
  const paid = await read(page);
  expect(paid.finds!.opened).toBe(1);
  expect(getTile(paid, x, y)!.find).toBeUndefined();
  await page.reload();
  await useMapShortcut(page, "finds", "tap");
  await expect(page.locator(`[data-locate="${x},${y}"]`)).toHaveCount(0);
  expect((await read(page)).resources).toEqual(paid.resources);
});

test("the offshore raft still needs a port, and its partial work survives reloading", async ({ page }) => {
  const s = newGame(now, 38181);
  s.level = 5;
  s.resources.gold = 1_000_000;
  addChunk(s, chunkId(0, 53));
  const edge = getTile(s, 0, 51)!;
  edge.revealed = true;
  s.explored++;
  surveyFinds(s, [edge]);
  const chest = getTile(s, 0, 52)!;
  expect(chest).toMatchObject({ biome: "sea", find: "chest-rich" });
  chest.work = plotWork(chest) - 1;
  await open(page, s);
  await useMapShortcut(page, "finds", "tap");
  const entry = page.locator('[data-locate="0,52"]');
  await expect(entry.locator("img")).toHaveAttribute("src", "/art/finds/chest-raft.png");
  await entry.tap();
  await expect(page.locator("#tile-image")).toHaveAttribute("data-art", "chest-raft");
  await expect(page.locator(".tile-art")).toHaveClass(/river-find/);
  await expect(page.locator("#tile-action")).toContainText("Без порта");
  await expect(page.locator('#do-action[data-action="reveal"]')).toHaveCount(0);
  await page.keyboard.press("Space");
  await page.reload();
  await useMapShortcut(page, "finds", "tap");
  await expect(entry).toBeVisible();
  const after = await read(page);
  expect(after.finds!.opened).toBe(0);
  expect(getTile(after, 0, 52)).toMatchObject({ work: chest.work, find: "chest-rich" });
  expect(after.resources).toEqual(s.resources);
});

test("a coastal chest pays only once, then reveals the next raft", async ({ page }) => {
  const s = previousValley(now, 12);
  s.level = 14;
  s.resources.gold = 16_000_000;
  addChunk(s, chunkId(-156, 49));
  const shore = getTile(s, -155, 50)!;
  shore.revealed = true;
  s.explored++;
  surveyFinds(s, [shore]);
  const chest = getTile(s, -156, 50)!;
  expect(chest).toMatchObject({ biome: "sea", find: "chest-rich" });
  chest.work = plotWork(chest) - 1;
  await open(page, s);
  const entry = page.locator('[data-locate="-156,50"]');
  await useMapShortcut(page, "finds", "tap");
  await entry.tap();
  await expect(page.locator("#tile-image")).toHaveAttribute("data-art", "chest-raft");
  await page.locator('#do-action[data-action="reveal"]').tap();
  await expect(page.locator(".find-gain strong")).toHaveText(/^\+/);
  const paid = await read(page);
  expect(paid.finds!.opened).toBe(1);
  expect(getTile(paid, -156, 50)?.find).toBeUndefined();
  expect(getTile(paid, -156, 49)?.find).toBe("chest-rich");
  await page.reload();
  await useMapShortcut(page, "finds", "tap");
  await expect(entry).toHaveCount(0);
  await expect(page.locator('[data-locate="-156,49"]')).toBeVisible();
  expect((await read(page)).resources).toEqual(paid.resources);
});

test("a gem shortfall on ad skips opens the store without spending a skip or gem", async ({ page }) => {
  const s = town();
  await open(page, s);
  await rewards(page);
  await page.locator('[data-skips="1"]').tap();
  await expect(page.locator("[data-treasury=shop]")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".pack-card").first()).toBeVisible();
  await expect(page.locator("#gem-result")).toContainText("4 100 гемов");
  await expect(page.locator("#shortfall, [data-buy-skips], #confirm-pack")).toHaveCount(0);
  await fits(page);
  const after = await read(page);
  expect(after.gems.balance).toBe(s.gems.balance);
  expect(after.gems.skips).toBe(s.gems.skips);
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
