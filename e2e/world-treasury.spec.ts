import { test, expect, type Page } from "@playwright/test";
import { demoWorld } from "../src/demo";
import { SAVE_KEY, serialize } from "../src/save";
import { newGame } from "../src/game";
import { ACTIVE_TAPS, ACTIVE_TICKS } from "../src/gems";

const now = Date.UTC(2026, 8, 24, 23, 50);
const read = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), SAVE_KEY);
async function start(page: Page, initial?: string, query = "") {
  await page.clock.setFixedTime(new Date(now));
  if (initial)
    await page.addInitScript(
      ([key, data]) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, data);
      },
      [SAVE_KEY, initial],
    );
  await page.goto("/" + query);
  await expect(page.locator("#game canvas")).toBeVisible();
  await expect(page.locator("#tile-image")).toHaveAttribute(
    "src",
    /^data:image/,
  );
}

test("the entire first ring appears only after the last tap at the eastern edge and survives an atlas round trip and reload", async ({
  page,
}) => {
  const s = demoWorld();
  s.lastSaved = now;
  await start(page, serialize(s));
  const game = page.locator("#game");
  await game.focus();
  for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowRight");
  await expect(page.locator("#coordinates")).toHaveText("X 20 · Y 0");
  const button = page.locator("#do-action");
  await button.click();
  const first = await read(page);
  expect(first.mapSize).toBe(50);
  expect(first.chunks).toBeUndefined();
  expect(first.resources.gold).toBe(s.resources.gold - 1100);
  await button.click();
  const paid = await read(page);
  expect(paid.resources.gold).toBe(s.resources.gold - 1500);
  expect(paid.chunks).toHaveLength(8);
  expect(paid.explored).toBe(s.explored + 1);
  await expect(page.locator("#overview")).toBeHidden();
  await page.locator("#resources-toggle").click();
  await page.locator("#land-count").click();
  await expect(page.locator("#resources-list")).toBeHidden();
  await expect(page.locator("#chart-size")).toContainText("150×150");
  await page.locator("#atlas-scale").click();
  await expect(page.locator("#chart-size")).toContainText("9 из 121");
  // The uncharted corner cannot be selected in the world view.
  const box = (await game.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.76, box.y + box.height / 2);
  await expect(page.locator("#land-count")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#toast")).toContainText("скрыт");
  const warning = (await page.locator("#toast").boundingBox())!;
  expect(warning.y + warning.height).toBeLessThan(
    (await page.locator(".atlas-tools").boundingBox())!.y,
  );
  await page.locator("#overview").click();
  await page.reload();
  await expect(page.locator("#tile-image")).toHaveAttribute(
    "src",
    /^data:image/,
  );
  await game.focus();
  for (let i = 0; i < 25; i++) await page.keyboard.press("ArrowRight");
  await expect(page.locator("#coordinates")).toHaveText("X 25 · Y 0");
  await expect(button).toBeDisabled();
  expect((await read(page)).resources.gold).toBe(paid.resources.gold);
});

test("the market never sells pick ranks and research keeps all five upgrades after reload", { tag: "@qa" }, async ({
  page,
}) => {
  const s = newGame(now);
  s.level = 4;
  s.gems.balance = 670;
  s.resources.gold = 10_000;
  await start(page, serialize(s));

  await page.locator("#gems-card").click();
  await expect(page.locator("[data-treasury]")).toHaveText(["Гемы", "Наборы", "Рынок"]);
  await expect(page.locator("[data-treasury=shop]")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-reward=daily]")).toBeDisabled();
  await expect(page.locator("[data-order=strength], [data-study=gemStrength]")).toHaveCount(0);
  await page.locator("#modal-close").click();
  await page.locator("#charge-action").click();
  await expect(page.locator("[data-treasury=market]")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-order=energy]")).toBeVisible();
  await expect(page.locator("[data-order=exchange], [data-order=strength], [data-study=gemStrength], #confirm-order")).toHaveCount(0);
  expect((await read(page)).gems).toMatchObject({ balance: 670, charges: 0 });
  await expect(page.locator("#modal-body")).not.toContainText(
    "Купеческий обмен",
  );
  await page.locator("#modal-close").click();
  await page.locator("#improve").click();
  const rank = page.locator("[data-study=gemStrength]");
  await rank.click();
  await page.locator("#study-cancel").click();
  await expect(rank).toBeFocused();
  expect((await read(page)).gems).toMatchObject({ balance: 670, rank: 0 });
  expect((await read(page)).resources.gold).toBe(10_000);
  await page.locator("#modal-close").click();
  await page.locator("#resources-toggle").click();
  await page.locator("#strength-card").click();
  await page.locator("[data-open-pickaxe]").click();
  await expect(rank).toBeFocused();
  await expect(rank).toBeInViewport();
  for (const [index, cost] of [90, 110, 130, 160, 180].entries()) {
    await expect(rank.locator(".study-gems")).toHaveText(String(cost));
    await rank.click();
    await expect(page.locator("#study-confirm")).toContainText(String(cost));
    await page.locator("#study-confirm").click();
    await expect(page.locator("#strength")).toHaveText(String(6 + index * 5));
    expect((await read(page)).gems.rank).toBe(index + 1);
  }
  await expect(rank).toBeDisabled();
  await expect(page.locator("#gems")).toHaveText("0");
  await page.reload();
  await expect(page.locator("#strength")).toHaveText("26");
  await page.clock.setFixedTime(new Date(now + 601_000));

  await page.locator("#gems-card").click();
  await page.locator("[data-reward=daily]").click();
  await expect(page.locator("#gems")).toHaveText("10");
  await page.reload();

  await page.locator("#gems-card").click();
  await expect(page.locator("[data-reward=daily]")).toBeDisabled();
  expect((await read(page)).gems).toMatchObject({
    balance: 10,
    rank: 5,
    exchanged: false,
  });
  await page.locator("#modal-close").click();
  await page.locator("#resources-toggle").click();
  await page.locator("#strength-card").click();
  await expect(page.locator("#modal-body")).toContainText("1 + 25 → 26");
});

test("daily and activity gifts pay once on the Gems tab, even after switching tabs and reloading", { tag: "@layout" }, async ({ page }) => {
  const s = newGame(now, 7);
  s.level = 9;
  s.gems.dailyTaken = false;
  s.gems.taps = ACTIVE_TAPS;
  s.gems.ticks = ACTIVE_TICKS;
  s.gems.charges = 10;
  await start(page, serialize(s));
  await page.locator("#game").focus();
  await page.keyboard.press("ArrowRight");
  const coordinates = await page.locator("#coordinates").innerText();
  await expect(page.locator("#gift-ready")).toBeVisible();
  await expect(page.locator("#gems-card")).toHaveAccessibleName(/Забрать награду/);
  await page.locator("#gems-card").click();
  for (const tab of ["shop", "bundles", "market"]) {
    const selected = page.locator(`[data-treasury=${tab}]`);
    if (tab !== "shop") await selected.click();
    await expect(selected).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-order=strength], [data-study=gemStrength]")).toHaveCount(0);
    await expect(page.locator("[data-reward]")).toHaveCount(tab === "shop" ? 2 : 0);
    for (const [width, height] of [[320, 568], [390, 844], [500, 292], [770, 313], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      const clipped = await page.locator("#modal, [data-treasury], [data-reward], [data-switch-charges]").evaluateAll(
        nodes => nodes.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.id || el.textContent),
      );
      expect(clipped, `${tab} ${width}×${height}`).toEqual([]);
    }
  }
  await page.locator("[data-switch-charges]").click();
  await expect(page.locator("[data-switch-charges]")).toHaveAttribute("aria-pressed", "true");
  await page.locator("[data-treasury=shop]").click();
  for (const reward of ["daily", "active"]) {
    const button = page.locator(`[data-reward=${reward}]`);
    await button.click();
    await expect(button).toBeDisabled();
    await expect(page.locator("[data-treasury=shop]")).toHaveAttribute("aria-pressed", "true");
  }
  const paid = await read(page);
  expect(paid.gems).toMatchObject({ dailyTaken: true, activeTaken: true, balance: 30, charges: 10 });
  await page.locator("#modal-close").click();
  await expect(page.locator("#charge-action")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#coordinates")).toHaveText(coordinates);
  await page.reload();
  await expect(page.locator("#gems-card")).toHaveAccessibleName(/Магазин гемов/);
  await expect(page.locator("#gift-ready")).toBeHidden();
  await page.locator("#gems-card").click();
  await expect(page.locator("[data-reward=daily]")).toBeDisabled();
  await expect(page.locator("[data-reward=active]")).toBeDisabled();
  expect((await read(page)).gems).toEqual(paid.gems);
  expect((await read(page)).resources).toEqual(paid.resources);
});

test.describe("phone controls", () => {
  test.use({
    viewport: { width: 320, height: 568 },
    hasTouch: true,
    isMobile: true,
  });
  async function lockedShop(page: Page) {
    await expect(page.locator("#gift-ready")).toBeHidden();
    for (const id of ["#gems-card", "#shop"]) {
      if (id === "#shop") await expect(page.locator("#toast.visible")).toHaveCount(0);
      await page.locator(id).tap();
      await expect(page.locator("#toast.visible")).toHaveText("Магазин откроется на 3-м уровне замка.");
      await expect(page.locator("#modal")).toBeHidden();
    }
    await expect(page.locator("#gems")).toHaveText("10");
  }
  test("both shop buttons explain the unlock at castle level two", async ({ page }) => {
    const s = newGame(now, 7);
    s.level = 2;
    s.gems.dailyTaken = false;
    s.gems.taps = ACTIVE_TAPS;
    s.gems.ticks = ACTIVE_TICKS;
    await start(page, serialize(s));
    const before = await read(page);
    await lockedShop(page);
    expect(await read(page)).toEqual(before);
  });
  test("level three opens the basic packs above the gifts and preserves the scroll position while claiming them", { tag: "@qa" }, async ({ page }) => {
    const s = newGame(now, 7);
    s.level = 3;
    s.gems.dailyTaken = false;
    s.gems.taps = ACTIVE_TAPS;
    s.gems.ticks = ACTIVE_TICKS;
    await start(page, serialize(s));
    await page.locator("#shop").tap();
    const modal = page.locator("#modal");
    const shop = page.locator("[data-treasury=shop]");
    await expect(shop).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-pack]")).toHaveCount(4);
    await expect(page.locator("[data-pack=handful]")).toBeInViewport();
    await page.locator("[data-treasury=bundles]").tap();
    await expect(page.locator(".shop-empty")).toContainText("5-м уровне");
    await page.locator("[data-treasury=market]").tap();
    await expect(page.locator("[data-order]")).toHaveCount(0);
    await expect(page.locator(".treasury-note")).toContainText("Супернажатия");
    await shop.tap();
    const link = page.locator(".shop-dialog [data-cabinet=rewards]");
    await expect(link).toBeVisible();
    const layout = await modal.evaluate(el => {
      const rect = (selector: string) => el.querySelector(selector)!.getBoundingClientRect();
      const packs = rect(".storefront"), gifts = rect(".shop-rewards"), bonus = rect("[data-cabinet=rewards]");
      el.scrollTop = el.scrollHeight;
      const close = rect("#modal-close"), head = rect(".resource-heading");
      return packs.bottom + 8 <= gifts.top && gifts.bottom <= bonus.top &&
        close.top >= head.top && close.bottom <= head.bottom &&
        el.scrollTop > 0 && el.scrollWidth <= el.clientWidth + 1;
    });
    expect(layout).toBe(true);
    for (const gift of ["daily", "active"]) {
      const button = page.locator(`[data-reward=${gift}]`);
      await expect(button).toBeInViewport({ ratio: 1 });
      await button.tap();
      await expect(button).toBeDisabled();
      await expect(button).toBeInViewport({ ratio: 1 });
      await expect(page.locator(".shop-rewards #gem-result")).toBeInViewport({ ratio: 1 });
    }
    expect((await read(page)).gems).toMatchObject({ dailyTaken: true, activeTaken: true, balance: 30 });
    await link.tap();
    await expect(page.locator("nav [data-cabinet=rewards]")).toHaveAttribute("aria-pressed", "true");
    await page.locator("#modal-close").tap();
    await page.locator("#gems-card").tap();
    await expect(shop).toHaveAttribute("aria-pressed", "true");
    await page.locator("[data-pack=handful]").tap();
    await expect(page.locator("#confirm-pack")).toBeVisible();
    expect((await read(page)).gems.balance).toBe(30);
    await page.locator("#confirm-pack").tap();
    await expect(page.locator("#award-title")).toHaveText("Спасибо!");
    expect((await read(page)).gems.balance).toBe(2030);
    await page.locator("#award-continue").tap();
    await expect(page.locator("[data-pack=handfulPlus]")).toBeVisible();
    await expect(page.locator("[data-pack=first]")).toHaveCount(0);
  });
  test("using the last super tap keeps zero visible and the next tap opens the market without a purchase", async ({ page }) => {
    const s = newGame(now, 7);
    s.level = 4;
    s.gems.charges = 1;
    s.gems.balance = 670;
    await start(page, serialize(s));
    const charge = page.locator("#charge-action");
    await charge.tap();
    await expect(charge).toHaveAttribute("aria-pressed", "true");
    await page.locator("#game").focus();
    await page.keyboard.press("0");
    await page.keyboard.press("Space");
    await expect(charge).toHaveAttribute("aria-pressed", "false");
    await expect(charge.locator("#charge-count")).toHaveText("0");
    await expect(charge).toHaveAccessibleName(/×5\b/);
    const before = await read(page);
    expect(before.gems).toMatchObject({ balance: 670, charges: 0, chargesUsed: 1 });
    await charge.tap();
    await expect(page.locator("[data-treasury=market]")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-order=energy]")).toBeInViewport();
    await expect(page.locator("#confirm-order, [data-switch-charges]")).toHaveCount(0);
    expect((await read(page)).gems).toEqual(before.gems);
  });

  test("all eight starting plots have a free hit target on the smallest screen", async ({
    page,
  }) => {
    await start(page);
    await expect(page.locator("#zoom")).toHaveText("80%");
    await expect(page.locator("#gems-card")).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#gems")).toHaveText("10");
    await page.locator("#charge-action").tap();
    await expect(page.locator("#toast")).toContainText("4-м уровне");
    await expect(page.locator("#modal")).toBeHidden();
    await lockedShop(page);
    await page.locator("#resources-toggle").tap();
    await expect(page.locator("#resources-list #gems-card")).toHaveCount(0);
    await expect(page.locator("#gems")).toBeVisible();
    await page.locator("#resources-toggle").tap();
    const box = (await page.locator("#game").boundingBox())!;
    const zoom = parseFloat(await page.locator("#zoom").innerText()) / 100;
    for (const [x, y] of [
      [1, -1],
      [-1, 1],
      [-2, 0],
      [0, -2],
      [0, 1],
      [1, 0],
      [-1, -2],
      [-2, -1],
    ]) {
      const center = {
        x: box.x + box.width / 2 + (x - y) * 48 * zoom,
        y: box.y + box.height / 2 + (15 + (x + y) * 24) * zoom,
      };
      expect(
        await page.evaluate(
          (p) => document.elementFromPoint(p.x, p.y)?.tagName,
          center,
        ),
      ).toBe("CANVAS");
      await page.touchscreen.tap(center.x, center.y);
      await expect(page.locator("#coordinates")).toHaveText(`X ${x} · Y ${y}`);
      if (Math.abs(x) + Math.abs(y) === 3) {
        await expect(page.locator("#tile-progress")).toHaveAttribute(
          "aria-valuenow",
          "1",
        );
        await expect(page.locator("#tile-progress")).toHaveAttribute(
          "aria-valuemax",
          "2",
        );
        await page.touchscreen.tap(center.x, center.y);
      }
    }
    const saved = await read(page);
    expect(saved.explored).toBe(12);
    expect(saved.resources.gold).toBe(8000);
  });
  test("the gem trial and atlas demo are playable on touch and leave the kingdom intact", async ({
    page,
  }) => {
    await start(page);
    const before = await read(page);
    await page.goto("/?demo=gems");
    await expect(page.locator("#gem-balance")).toHaveText("1 000");
    await page.locator("[data-reward=daily]").tap();
    await expect(page.locator("[data-reward=active]")).toBeDisabled();
    await page.locator("#modal-close").tap();
    await page.locator("#do-action").tap();

    await page.locator("#gems-card").tap();
    await page.locator("[data-reward=active]").tap();
    await expect(page.locator("#gem-balance")).toHaveText("1 020");
    await page.locator("[data-treasury=market]").tap();
    await page.locator("[data-order=food]").tap();
    await page.locator("#confirm-order").tap();
    await expect(page.locator("[data-order=food]")).toBeDisabled();
    await expect(page.locator("#gem-balance")).toHaveText("720");
    expect(
      await page
        .locator("#modal")
        .evaluate((n) => n.scrollWidth <= n.clientWidth),
    ).toBe(true);
    await page.goto("/?demo=world");
    await expect(page.locator("#coordinates")).toHaveText("X 20 · Y 0");
    await page.locator("#do-action").tap();
    await page.locator("#do-action").tap();
    await expect(page.locator("#overview")).toBeHidden();
    await page.locator("#resources-toggle").tap();
    await page.locator("#land-count").tap();
    await expect(page.locator("#chart-size")).toContainText("150×150");
    await page.locator("#atlas-scale").tap();
    await expect(page.locator("#chart-size")).toContainText("9 из 121");
    await page.locator("#exit-demo").tap();
    await expect(page.locator("#strength")).toHaveText("1");
    expect(await read(page)).toEqual(before);
  });
});
