import { test, expect, type Page } from "@playwright/test";
import { getTile, newGame, reveal, tapSettlement, upgrade } from "../src/game";
import { serialize, SAVE_KEY } from "../src/save";
import { playChapter } from "../tests/route";

async function load(page: Page, initial?: string) {
  await page.clock.setFixedTime(new Date("2026-01-01T12:00:00Z"));
  if (initial)
    await page.addInitScript(
      ([key, value]) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, value);
      },
      [SAVE_KEY, initial],
    );
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator("#tile-image")).toHaveAttribute(
    "src",
    /^data:image/,
  );
}
async function map(page: Page) {
  const box = (await page.locator("canvas").boundingBox())!;
  const zoom = parseFloat(await page.locator("#zoom").innerText()) / 100;
  const point = (x: number, y: number) => ({
    x: box.x + box.width / 2 + (x - y) * 48 * zoom,
    y: box.y + box.height / 2 + (15 + (x + y) * 24) * zoom,
  });
  const click = async (x: number, y: number, n = 1) => {
    const p = point(x, y);
    await page.mouse.click(p.x, p.y, { clickCount: n });
  };
  return { point, click, box, zoom };
}
const gold = async (page: Page) =>
  Number((await page.locator("#gold").innerText()).replace(/\s/g, ""));
const saved = async (page: Page) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), SAVE_KEY);
test.use({ viewport: { width: 1440, height: 900 } });

test("40 taps, a free manor, discovering and connecting a village, then saving partial work", async ({
  page,
}) => {
  test.setTimeout(80000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await load(page);
  const { click } = await map(page);
  await expect(page.locator("[data-tool=road]")).toBeDisabled();
  await click(0, 0, 39);
  await expect(page.locator("#goal-progress")).toHaveAttribute(
    "aria-valuenow",
    "39",
  );
  await expect(page.locator("#upgrade")).toHaveCount(0);
  await click(0, 0);
  await expect(page.locator("#upgrade")).toContainText("Бесплатно");
  await page.locator("#upgrade").click();
  expect(await gold(page)).toBe(6000);
  await expect(page.locator("#gold-rate")).toHaveText("+112 / 9 с");
  for (let y = 1; y <= 4; y++) await click(0, y);
  await expect(page.locator("#tile-title")).toHaveText("Деревня");
  expect(await gold(page)).toBe(8600);
  await page.locator("[data-tool=road]").click();
  for (let y = 1; y <= 3; y++) await click(0, y);
  await expect(page.locator("#population")).toHaveText("60");
  await expect(page.locator("#gold-rate")).toHaveText("+221 / 9 с");
  await click(-1, 4);
  await expect(page.locator("#tile-title")).toHaveText("Разведка идёт");
  await expect(page.locator("#tile-progress")).toHaveAttribute(
    "aria-valuenow",
    "2",
  );
  await expect(page.locator("#tile-progress")).toHaveAttribute(
    "aria-valuemax",
    "3",
  );
  await expect(page.locator("#goal-progress")).toHaveAttribute(
    "aria-valuenow",
    "5",
  );
  expect(await gold(page)).toBe(8466);
  await page.locator("#zoom-in").click();
  await page.locator("#zoom-out").click();
  await page.reload();
  await expect(page.locator("#gold-rate")).toHaveText("+221 / 9 с");
  await expect(page.locator("#tile-image")).toHaveAttribute(
    "src",
    /^data:image/,
  );
  const persisted = await saved(page);
  expect(
    persisted.tiles.find(
      (t: { x: number; y: number }) => t.x === -1 && t.y === 4,
    ).work,
  ).toBe(2);
  await click(-1, 4);
  await expect(page.locator("#goal-progress")).toHaveAttribute(
    "aria-valuenow",
    "6",
  );
  expect(await gold(page)).toBe(8356);
  await click(-1, 4);
  expect(await gold(page)).toBe(8356);
  await page.locator("[data-tool=improve]").click();
  await page.locator("[data-improve=purse]").click();
  await expect(page.locator("[data-improve=purse]")).toContainText("1 / 8");
  await page.locator("#modal-close").click();
  await click(0, 0);
  expect(await gold(page)).toBe(7636);
  expect(errors).toEqual([]);
  await page.screenshot({ path: "test-results/kingdom-desktop.png" });
});

test("distant tiles, dragging and overview navigation are free, even at the edge", async ({
  page,
}) => {
  await load(page);
  const { point, click, box } = await map(page);
  const start = await gold(page);
  await click(3, 3);
  await expect(page.locator("#do-action")).toBeDisabled();
  const p = point(0, 1);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x + 60, p.y + 5, { steps: 4 });
  await page.mouse.up();
  expect(await gold(page)).toBe(start);
  await page.locator("#overview").click();
  await expect(page.locator("#overview")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.screenshot({ path: "test-results/overview.png" });
  const zoom = Math.min((box.width - 24) / 4800, (box.height - 155) / 2400);
  await page.mouse.click(
    box.x + box.width / 2,
    box.y + box.height / 2 + 49 * 24 * zoom,
  );
  await expect(page.locator("#coordinates")).toHaveText("24 : 24");
  await expect(page.locator("#do-action")).toBeDisabled();
  expect(await gold(page)).toBe(start);
  await page.locator("#center").click();
  await click(0, 1);
  await click(0, 1);
  expect(await gold(page)).toBe(start - 100);
  await expect(page.locator("#map-info")).toContainText("Земли 2 /");
});

test("keyboard and inspector select without charging and respect insufficient gold", async ({
  page,
}) => {
  const s = newGame(Date.parse("2026-01-01T12:00:00Z"));
  s.resources.gold = 100;
  await load(page, serialize(s));
  await page.locator("#game").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#coordinates")).toHaveText("1 : 0");
  expect(await gold(page)).toBe(100);
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#do-action")).toBeDisabled();
  await page.keyboard.press("Enter");
  expect(await gold(page)).toBe(0);
  expect((await saved(page)).explored).toBe(2);
});

test.describe("phone", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("pinching is free, a tap buys one step and the inspector stays folded", async ({
    page,
  }) => {
    const s = newGame(Date.parse("2026-01-01T12:00:00Z"));
    for (let i = 1; i <= 3; i++) reveal(s, getTile(s, 0, i)!);
    await load(page, serialize(s));
    await page.locator("#collapse-inspector").tap();
    const start = await gold(page);
    const { point } = await map(page);
    const center = point(0, 0);
    const session = await page.context().newCDPSession(page);
    for (const [type, spread] of [
      ["touchStart", 20],
      ["touchMove", 15],
      ["touchEnd", 0],
    ] as const) {
      await session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: spread
          ? [
              { x: center.x - spread, y: center.y },
              { x: center.x + spread, y: center.y },
            ]
          : [],
      });
    }
    await expect(page.locator("#zoom")).not.toHaveText("92%");
    expect(await gold(page)).toBe(start);
    const v = (await map(page)).point(0, 4);
    await page.touchscreen.tap(v.x, v.y);
    await expect(page.locator("#tile-progress")).toHaveAttribute(
      "aria-valuenow",
      "1",
    );
    await expect(page.locator("#tile-title")).toHaveText("Разведка идёт");
    await expect(page.locator(".inspector")).toHaveClass(/collapsed/);
    expect(await gold(page)).toBe(start - 100);
    await page.screenshot({ path: "test-results/kingdom-mobile.png" });
    await page.touchscreen.tap(v.x, v.y);
    await expect(page.locator("#tile-title")).toHaveText("Деревня");
    expect(await gold(page)).toBe(start - 200 + 3000);
  });

  test("resource cards, construction menu, help, settings and exported save work on touch", async ({
    page,
  }) => {
    const s = newGame(Date.parse("2026-01-01T12:00:00Z"));
    for (let n = 0; n < 40; n++) tapSettlement(s, getTile(s, 0, 0)!);
    upgrade(s);
    reveal(s, getTile(s, 0, 1)!);
    await load(page, serialize(s));
    for (const id of ["gold", "food", "wood", "population"]) {
      await page.locator(".resource." + id).tap();
      await expect(page.locator(".resource-heading img")).toBeVisible();
      await page.locator("#modal-close").tap();
    }
    await page.locator("[data-tool=build]").tap();
    await expect(page.locator("[data-build=farm]")).toBeDisabled();
    await page.locator("[data-build=house]").tap();
    const pos = (await map(page)).point(0, 1);
    await page.touchscreen.tap(pos.x, pos.y);
    await expect(page.locator("#do-action")).toBeEnabled();
    await page.locator("#do-action").tap();
    await expect(page.locator("#population")).toHaveText("33");
    await page.locator("#help").tap();
    await expect(page.locator("dialog")).toBeVisible();
    await page.locator("#modal-close").tap();
    await page.locator("#settings").tap();
    const download = page.waitForEvent("download");
    await page.locator("#export").tap();
    expect((await download).suggestedFilename()).toBe("quiet-valley-save.json");
    await page.locator("#modal-close").tap();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
});

test("offline reward is limited to 10% for an hour, never claimed twice", async ({
  page,
}) => {
  const s = newGame(Date.parse("2026-01-01T10:00:00Z"));
  await load(page, serialize(s));
  await expect(page.getByText("Долина ждала вас.")).toBeVisible();
  expect(await gold(page)).toBe(9480);
  await page.reload();
  await expect(page.locator("dialog")).not.toBeVisible();
  expect(await gold(page)).toBe(9480);
});

test("a completed playthrough loads with the expanded board and 9th-level castle", async ({
  page,
}) => {
  const { state } = playChapter(4);
  state.lastSaved = Date.parse("2026-01-01T12:00:00Z");
  await load(page, serialize(state));
  await expect(page.getByText("Первая глава завершена")).toBeVisible();
  await expect(page.locator("#tile-title")).toHaveText("Замок");
  await page.screenshot({ path: "test-results/castle.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/castle-phone.png" });
});
