import { test, expect, type Page } from "@playwright/test";
import { demoWorld } from "../src/demo";
import { SAVE_KEY, serialize } from "../src/save";
import { newGame } from "../src/game";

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

test("the treasury excludes gold-to-gem orders, keeps five ranks and pays each daily gift once", async ({
  page,
}) => {
  const s = newGame(now);
  s.level = 4;
  s.gems.balance = 670;
  s.resources.gold = 10_000;
  await start(page, serialize(s));

  await page.locator("#gems-card").click();
  await expect(page.locator("[data-reward=daily]")).toBeDisabled();
  await expect(page.locator("[data-order=exchange]")).toHaveCount(0);
  await expect(page.locator("#modal-body")).not.toContainText(
    "Купеческий обмен",
  );
  const rank = page.locator("[data-order=strength]");
  await rank.click();
  await page.locator("#cancel-order").click();
  expect((await read(page)).gems.balance).toBe(670);
  expect((await read(page)).resources.gold).toBe(10_000);
  for (const [index, cost] of [90, 110, 130, 160, 180].entries()) {
    await expect(rank).toHaveText(String(cost));
    await rank.click();
    await expect(page.locator(".gem-confirm")).toContainText(
      "Новая сила клика",
    );
    await page.locator("#confirm-order").click();
    await expect(page.locator("#strength")).toHaveText(String(6 + index * 5));
  }
  await expect(rank).toHaveCount(0);
  await expect(page.locator("#gem-balance")).toHaveText("0");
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

test.describe("phone controls", () => {
  test.use({
    viewport: { width: 320, height: 568 },
    hasTouch: true,
    isMobile: true,
  });
  test("all eight starting plots have a free hit target on the smallest screen", async ({
    page,
  }) => {
    await start(page);
    await expect(page.locator("#zoom")).toHaveText("80%");
    await expect(page.locator("#gems-card")).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#gems")).toHaveText("10");
    await page.locator("#gems-card").tap();
    await expect(page.locator("#gem-balance")).toHaveText("10");
    await expect(page.locator("[data-reward=daily]")).toBeDisabled();
    await expect(page.locator("#modal")).toContainText("Откроется с уровня 3");
    await page.locator("#modal-close").tap();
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
