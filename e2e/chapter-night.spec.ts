import { expect, test, type Page } from "@playwright/test";
import { demoGrowth } from "../src/demo";
import { getTile, newGame, stats, roundStock } from "../src/game";
import { newWallet } from "../src/gems";
import { SAVE_KEY, serialize } from "../src/save";
import { PACK_IDS } from "../src/store-catalog";

const now = Date.UTC(2026, 11, 3, 12);
async function waitForMap(page: Page) {
  await expect(page.locator("#game canvas")).toBeVisible({ timeout: 15000 });
  await expect(page.locator("#tile-image")).toHaveAttribute("src", /^data:image/, { timeout: 15000 });
}
async function valley(page: Page, level = 10, at = now) {
  await page.clock.setFixedTime(at);
  const s = level === 1 ? newGame(at, 1) : demoGrowth(level);
  s.lastSaved = at;
  s.tickMs = 0;
  s.gems = newWallet(at);
  if (level > 1) s.improvements.racks = 1;
  const home = getTile(s, 0, 0)!;
  delete home.goldClicks;
  await page.addInitScript(
    ([key, save]) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, save);
    },
    [SAVE_KEY, serialize(s)],
  );
  await page.goto("/");
  await waitForMap(page);
  return s;
}
const getSave = (p: Page) =>
  p.evaluate((k) => JSON.parse(localStorage.getItem(k)!), SAVE_KEY);
const canvasCenter = async (p: Page) => {
  const b = (await p.locator("#game canvas").boundingBox())!;
  const zoom = Number.parseFloat(await p.locator("#zoom").innerText()) / 100;
  return (x: number, y: number) =>
    p.touchscreen.tap(
      b.x + b.width / 2 + (x - y) * 48 * zoom,
      b.y + b.height / 2 + (15 + (x + y) * 24) * zoom,
    );
};
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});
test("trial store cancels without spending, credits before the thank-you animation and reloads without a duplicate", async ({
  page,
}) => {
  await valley(page);
  const requests: string[] = [];
  page.on("request", (r) => {
    if (
      r.method() !== "GET" ||
      (/^https?:/.test(r.url()) &&
        !r.url().startsWith(new URL(page.url()).origin))
    )
      requests.push(r.url());
  });
  await page.locator("#gems-card").tap();
  await expect(page.locator("[data-treasury=shop]")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-pack]")).toHaveCount(4);
  for (const id of ["handful", "pouch", "chest", "vault"])
    await expect(
      page.locator("[data-pack=" + id + "] .pack-model"),
    ).toBeVisible();
  await page.locator("[data-pack=handful]").tap();
  await expect(page.locator(".checkout")).toContainText(
    "Деньги не списываются",
  );
  await page.locator("#cancel-pack").tap();
  expect((await getSave(page)).gems.balance).toBe(10);
  await page.locator("[data-pack=handful]").tap();
  await page.locator("#confirm-pack").tap();
  await expect(page.locator("#award-title")).toHaveText("Спасибо!");
  await expect(page.locator(".award-flight i")).toHaveCount(7);
  expect((await getSave(page)).gems.balance).toBe(2010);
  await expect(page.locator("#gem-balance")).toHaveText(/2\s*010/);
  await page.locator("#award-continue").tap();
  await expect(page.locator("[data-pack=handfulPlus]")).toBeVisible();
  await page.locator("[data-pack=handfulPlus]").tap();
  await page.locator("#confirm-pack").tap();
  await expect(page.locator("#award-done")).toBeVisible();
  expect((await getSave(page)).gems.balance).toBe(5410);
  await page.reload();
  await waitForMap(page);
  await expect(page.locator("#gems")).toHaveText(/5\s*410/);
  await page.locator("#gems-card").tap();
  await page.locator("[data-treasury=bundles]").tap();
  await expect(page.locator("[data-pack=handfulPlus]")).toHaveCount(0);
  expect((await getSave(page)).gems.shop.receipts.handfulPlus.count).toBe(1);
  expect(requests).toEqual([]);
});
test("level-ten offers pay gold, expose their second step and expire on the real game clock", async ({
  page,
}) => {
  const s = await valley(page);
  await page.locator("#gems-card").tap();
  await page.locator("[data-treasury=bundles]").tap();
  const offer = page.locator("[data-pack=level10]");
  await expect(offer).toContainText("01:00:00");
  await offer.tap();
  await page.locator("#confirm-pack").tap();
  const save = await getSave(page);
  expect(save.resources.gold).toBe(
    roundStock(s.resources.gold + 20_000 * stats(s).income.gold),
  );
  expect(save.gems.balance).toBe(10);
  await page.locator("#award-continue").tap();
  await expect(offer).toHaveCount(0);
  await page.locator("[data-pack=level10Plus]").tap();
  await expect(page.locator(".checkout")).toContainText("24:00:00");
  await page.clock.setFixedTime(now + 86_400_000);
  await expect(page.locator("#confirm-pack")).toHaveCount(0);
  await expect(page.locator("[data-pack=level10Plus]")).toHaveCount(0);
  expect((await getSave(page)).gems.shop.receipts.level10Plus).toBeUndefined();
});
test("a market exchange gives usable super taps and one press spends one charge", async ({
  page,
}) => {
  await valley(page);
  await page.locator("#gems-card").tap();
  await expect(page.locator("[data-treasury=shop]")).toHaveAttribute("aria-pressed", "true");
  await page.locator("[data-pack=handful]").tap();
  await page.locator("#confirm-pack").tap();
  await page.locator("#award-done").tap();
  await expect(page.locator("#modal")).toBeHidden();
  await page.locator("#gems-card").tap();
  await page.locator("[data-treasury=market]").tap();
  for (const item of ["wood", "food", "energy"]) {
    await page.locator("[data-order=" + item + "]").tap();
    await page.locator("#confirm-order").tap();
  }
  const spent = await getSave(page);
  expect(spent.gems.balance).toBe(1360);
  expect(spent.gems.charges).toBe(80);
  await expect(page.locator("[data-treasury=market]")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-switch-charges]")).toHaveAttribute("aria-pressed", "false");
  await page.locator("#modal-close").tap();
  await expect(page.locator("#charge-action")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await page.locator("#charge-action").tap();
  await expect(page.locator("#charge-action")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const tap = await canvasCenter(page);
  await tap(0, 0);
  await expect(page.locator("#town-limit b")).toHaveText("50 / 55");
  await expect(page.locator("#charge-action strong")).toHaveText("79");
  expect((await getSave(page)).gems.chargesUsed).toBe(1);
});
test("shop demo is isolated and every illustration serves a distinct square asset", async ({
  page,
}) => {
  await valley(page, 1);
  const prior = await getSave(page);
  await page.goto("/?demo=shop&group=us&tab=bundles&day=3");
  await waitForMap(page);
  await expect(page.locator("[data-pack=starter5]")).toBeVisible();
  await expect(page.locator("[data-pack=starter1]")).toHaveCount(0);
  await page.locator("[data-pack=starter5]").tap();
  await page.locator("#confirm-pack").tap();
  await page.locator("#award-done").tap();
  expect(await getSave(page)).toEqual(prior);
  const models = await page.evaluate(async (ids) => {
    const unique = new Set();
    for (const id of ids) {
      const image = new Image();
      image.src = "/icons/shop/" + id + ".png";
      await image.decode();
      if (image.naturalWidth !== 64 || image.naturalHeight !== 64)
        throw Error(id);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 64;
      const c = canvas.getContext("2d")!;
      c.drawImage(image, 0, 0);
      unique.add(canvas.toDataURL());
    }
    return unique.size;
  }, PACK_IDS);
  expect(models).toBe(23);
});
test("on a phone only a selected castle shows its quest, land is last in resources and individual quarters show their own coordinates", async ({
  page,
}) => {
  await valley(page, 1);
  const journal = page.locator(".journal");
  await expect(journal).toBeHidden();
  await expect(page.locator("#land-count")).toBeHidden();
  await page.locator("#resources-toggle").tap();
  const area = page.locator("#land-count");
  await expect(area).toBeInViewport();
  await expect(area).toContainText(/4\s*\/\s*212\s*521/);
  expect(await area.evaluate((el) => el.nextElementSibling === null)).toBe(
    true,
  );
  await page.locator("#resources-toggle").tap();
  const tap = await canvasCenter(page);
  await tap(0, 0);
  await expect(journal).toBeInViewport();
  await expect(page.locator("#compact-coordinates")).toHaveText("X 0 · Y 0");
  await expect(page.locator("#town-limit b")).toHaveText("45 / 46");
  await tap(0, 1);
  await expect(journal).toBeHidden();
  await expect(page.locator("#compact-coordinates")).toHaveText("X 0 · Y 1");
  await tap(0, 0);
  await expect(page.locator("#town-limit b")).toHaveText("44 / 46");
  await page.reload();
  await waitForMap(page);
  await expect(journal).toBeHidden();
  await expect(page.locator("#town-limit b")).toHaveText("44 / 46");
  await expect(page.locator(".town-record b")).toHaveText(["2", "2"]);
});
test("disabled animations persist, taps and passive refills still work, including across midnight", async ({
  page,
}) => {
  const at = Date.UTC(2026, 11, 3, 23, 59, 51);
  await valley(page, 1, at);
  await page.locator("#settings").tap();
  await expect(page.locator("#animations")).toBeChecked();
  await expect(page.locator("#power-saver")).not.toBeChecked();
  await page.locator("#animations").uncheck();
  await page.locator("#power-saver").check();
  await page.locator("#modal-close").tap();
  await page.reload();
  await waitForMap(page);
  await page.locator("#settings").tap();
  await expect(page.locator("#animations")).not.toBeChecked();
  await expect(page.locator("#power-saver")).toBeChecked();
  await page.locator("#modal-close").tap();
  await expect(page.locator("html")).toHaveClass(/no-motion/);
  await page.waitForTimeout(650);
  const tap = await canvasCenter(page);
  await tap(0, 0);
  await expect(page.locator("#town-limit b")).toHaveText("45 / 46");
  await page.locator("#game").focus();
  await page.keyboard.press("Space", { delay: 10 });
  await expect(page.locator("#town-limit b")).toHaveText("44 / 46");
  await page.clock.setFixedTime(at + 9100);
  await expect(page.locator("#town-limit b")).toHaveText("46 / 46");
  await page.locator("#settings").tap();
  await page.locator("#animations").check();
  await page.locator("#power-saver").uncheck();
  await page.locator("#modal-close").tap();
  await expect(page.locator("html")).not.toHaveClass(/no-motion/);
  await tap(0, 0);
  await expect(page.locator("#town-limit b")).toHaveText("45 / 46");
});

test("taps still hit the castle after rotating a sleeping mobile map in both directions", async ({
  page,
}) => {
  await valley(page, 1);
  await page.locator("#settings").tap();
  await page.locator("#animations").uncheck();
  await page.locator("#modal-close").tap();
  await expect(page.locator("html")).toHaveClass(/no-motion/);
  for (const [width, height, expected] of [
    [852, 393, 45],
    [393, 852, 44],
  ]) {
    await page.waitForTimeout(700);
    await page.setViewportSize({ width, height });
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const map = document.querySelector("#game")!.getBoundingClientRect();
          const canvas = document
            .querySelector("#game canvas")!
            .getBoundingClientRect();
          return (
            Math.abs(map.width - canvas.width) < 1 &&
            Math.abs(map.height - canvas.height) < 1
          );
        }),
      )
      .toBe(true);
    await page.keyboard.press("0");
    const tap = await canvasCenter(page);
    await tap(0, 0);
    await expect(page.locator("#town-limit b")).toHaveText(`${expected} / 46`);
  }
});

// The HTML inspector can be up to date while a sleeping Phaser canvas
// still shows an old balance. Sample the real display, including WebGL.
async function emptyReserveVisible(page: Page) {
  const map = (await page.locator("#game canvas").boundingBox())!;
  const png = await page.screenshot({
    clip: {
      x: Math.floor(map.x + map.width / 2 - 40),
      y: Math.floor(map.y + map.height / 2 - 127),
      width: 80,
      height: 78,
    },
    scale: "css",
  });
  return page.evaluate(
    async (url) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      let red = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (
          Math.abs(data[i] - 156) < 5 &&
          Math.abs(data[i + 1] - 61) < 5 &&
          Math.abs(data[i + 2] - 37) < 5
        )
          red++;
      }
      return red > 75;
    },
    "data:image/png;base64," + png.toString("base64"),
  );
}
test("an exhausted castle freezes task progress and recovers 30% on the next tick after a reload", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const state = await valley(page, 1);
  const tap = await canvasCenter(page);
  await tap(0, 0);
  await expect(page.locator("#town-limit b")).toHaveText("45 / 46");
  await page.waitForTimeout(850);
  expect(await emptyReserveVisible(page)).toBe(false);
  for (let i = 0; i < 46; i++)
    await page.locator("#do-action").dispatchEvent("click");
  await expect(page.locator("#town-limit b")).toHaveText("0 / 46");
  await expect.poll(() => emptyReserveVisible(page)).toBe(true);
  await expect(page.locator("#do-action")).toBeDisabled();
  await expect(page.locator("#do-action")).toContainText("Запас пуст");
  await expect(page.locator("#refill-left")).toHaveText("9");
  await expect(page.locator(".town-record b")).toHaveText(["46", "46"]);
  const total = state.resources.gold + 46 * 50;
  expect((await getSave(page)).resources.gold).toBe(total);
  await page.reload();
  await waitForMap(page);
  await (
    await canvasCenter(page)
  )(0, 0);
  await expect(page.locator("#town-limit b")).toHaveText("0 / 46");
  await expect(page.locator(".town-record b")).toHaveText(["46", "46"]);
  await page.clock.setFixedTime(now + 5080);
  await expect(page.locator("#refill-left")).toHaveText("4");
  expect((await getSave(page)).resources.gold).toBe(total);
  await page.clock.setFixedTime(now + 9050);
  await expect(page.locator("#town-limit b")).toHaveText("14 / 46");
  await expect(page.locator("#do-action")).toBeEnabled();
  await expect.poll(() => emptyReserveVisible(page)).toBe(false);
  await expect(page.locator("#do-action")).toContainText("+50");
});
