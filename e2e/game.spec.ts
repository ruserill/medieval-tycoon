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
  await click(0, 0);
  await expect(page.locator("#route-info")).toContainText("конец");
  expect(await gold(page)).toBe(8600);
  await click(0, 4);
  expect(await gold(page)).toBe(8576);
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

test("two endpoints preview the price and buy one continuous road across the river", async ({
  page,
}) => {
  const s = newGame(Date.parse("2026-01-01T12:00:00Z"));
  const home = getTile(s, 0, 0)!;
  for (let n = 0; n < 40; n++) tapSettlement(s, home);
  upgrade(s);
  for (let x = 1; x <= 6; x++) {
    const t = getTile(s, x, 0)!;
    while (!t.revealed) expect(reveal(s, t)).toBeNull();
  }
  expect(reveal(s, getTile(s, 1, 1)!)).toBeNull();
  await load(page, serialize(s));
  const { click, point } = await map(page);
  const road = page.locator("[data-tool=road]");
  await road.click();
  const start = await gold(page);
  await click(0, 0);
  await click(1, 1);
  await expect(page.locator("#route-info")).toContainText("ряду");
  expect(await gold(page)).toBe(start);
  await click(5, 0);
  await expect(page.locator("#route-info")).toContainText("берег");
  const end = point(6, 0);
  await page.mouse.move(end.x, end.y);
  await expect(page.locator("#route-info")).toContainText("Мост");
  await expect(page.locator("#route-info .cost")).toHaveText("48");
  expect(await gold(page)).toBe(start);
  await page.screenshot({ path: "test-results/road-preview.png" });
  await click(6, 0);
  expect(await gold(page)).toBe(start - 48);
  await expect(page.locator("#route-info")).toContainText("начало");
  await click(6, 0);
  await page.keyboard.press("Escape");
  await expect(page.locator("#route-guide")).toBeHidden();
  await page.reload();
  await expect(page.locator("#tile-image")).toHaveAttribute(
    "src",
    /^data:image/,
  );
  const stored = await saved(page);
  const crossing = stored.tiles.find(
    (t: { x: number; y: number }) => t.x === 5 && t.y === 0,
  );
  expect(crossing).toMatchObject({
    terrain: "water",
    building: "bridge",
    bridgeAxis: "x",
  });
  expect(
    stored.tiles.filter((t: { building: string }) => t.building === "road"),
  ).toHaveLength(5);
  await click(5, 0);
  await expect(page.locator("#tile-title")).toHaveText("Деревянный мост");
  await expect(page.locator(".connection.connected")).toBeVisible();
  expect(await gold(page)).toBe(start - 48);
  await page.screenshot({ path: "test-results/bridge.png" });
});

function productiveValley() {
  const s = newGame(Date.parse("2026-01-01T12:00:00Z"));
  s.level = 9;
  for (let x = -1; x <= 1; x++) {
    for (let y = -3; y <= 3; y++) {
      const n = getTile(s, x, y)!;
      n.revealed = true;
      n.terrain = y < 0 && (x !== 0 || y === -3) ? "forest" : "grass";
    }
  }
  s.explored = s.tiles.filter((t) => t.revealed).length;
  return s;
}
test.describe("construction on touch screens", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("the farm needs a side road, surrounding fields are planted automatically and a mill uses corner forests", async ({
    page,
  }) => {
    const s = productiveValley();
    await load(page, serialize(s));
    const { point } = await map(page);
    const tap = async (x: number, y: number) => {
      const p = point(x, y);
      await page.touchscreen.tap(p.x, p.y);
    };
    const action = page.locator("#do-action");
    const road = page.locator("[data-tool=road]");
    const menu = page.locator("[data-tool=build]");
    await expect(page.locator(".tool img")).toHaveCount(5);
    await road.tap();
    await tap(0, 0);
    await tap(0, 1);
    expect(await gold(page)).toBe(4992);
    await tap(0, -1);
    await tap(0, -1);
    expect(await gold(page)).toBe(4984);
    await page.locator("#cancel-road").tap();
    await menu.tap();
    await expect(page.locator(".building-thumb")).toHaveCount(5);
    await expect
      .poll(() =>
        page
          .locator(".building-thumb,.tool-pic img")
          .evaluateAll((images) =>
            images.every((img) => (img as HTMLImageElement).naturalWidth > 0),
          ),
      )
      .toBe(true);
    await page.screenshot({ path: "test-results/building-icons.png" });
    await page.locator("[data-build=farm]").tap();
    await tap(-1, 2);
    await expect(action).toBeDisabled();
    await expect(page.locator(".action-hint")).toContainText("дорога");
    await tap(0, 2);
    await expect(page.locator(".neighbours .yield")).toHaveCount(7);
    await expect(page.locator(".neighbours > :nth-child(2)")).toHaveClass(
      "access",
    );
    await expect(page.locator(".neighbours > :nth-child(5)")).toHaveClass(
      "hub",
    );
    await expect(page.locator(".production-panel strong")).toHaveText(
      "+7 еды / 9 с",
    );
    await expect(action).toBeEnabled();
    await page.screenshot({ path: "test-results/farm-preview-phone.png" });
    await action.tap();
    await expect(page.locator("#food-rate")).toHaveText("+7 / 9 с");
    await page.locator("[data-tool=inspect]").tap();
    await tap(0, 3);
    await expect(page.locator("#tile-title")).toHaveText("Пшеничное поле");
    await menu.tap();
    await page.locator("[data-build=lumber]").tap();
    await tap(1, -2);
    await expect(action).toBeDisabled();
    await tap(0, -2);
    await expect(page.locator(".production-panel strong")).toHaveText(
      "+14 древесины / 9 с",
    );
    await expect(page.locator(".neighbours > :nth-child(8)")).toHaveClass(
      "access",
    );
    await expect(page.locator(".neighbours .yield")).toHaveCount(7);
    await action.tap();
    await expect(page.locator("#wood-rate")).toHaveText("+16 / 9 с");
    await page.reload();
    await expect(page.locator("#tile-image")).toHaveAttribute(
      "src",
      /^data:image/,
    );
    await expect(page.locator("#wood-rate")).toHaveText("+16 / 9 с");
    await expect(page.locator("#food-rate")).toHaveText("+7 / 9 с");
    await tap(0, 2);
    await expect(page.locator("#tile-title")).toHaveText("Пшеничная ферма");
    await page.screenshot({ path: "test-results/farm-phone.png" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.locator("#zoom")).toHaveText("115%");
    await page.locator("#center").click();
    await (await map(page)).click(0, 2);
    await page.screenshot({ path: "test-results/farm.png" });
  });

  test("compact phone keeps the center and single-tile construction accessible", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    const s = productiveValley();
    await load(page, serialize(s));
    const { point } = await map(page);
    const p = point(0, 0),
      lane = point(0, 1),
      plot = point(0, 2);
    await page.touchscreen.tap(p.x, p.y);
    expect(await gold(page)).toBe(5025);
    await page.locator("[data-tool=road]").tap();
    await page.touchscreen.tap(lane.x, lane.y);
    await page.touchscreen.tap(lane.x, lane.y);
    expect(await gold(page)).toBe(5017);
    await page.locator("[data-tool=build]").tap();
    await page.locator("[data-build=farm]").tap();
    await page.touchscreen.tap(plot.x, plot.y);
    await expect(page.locator(".neighbours .yield")).toHaveCount(7);
    await expect(page.locator("#do-action")).toBeInViewport();
    await page.screenshot({ path: "test-results/farm-compact.png" });
    await page.locator("#do-action").tap();
    await expect(page.locator("#food-rate")).toHaveText("+7 / 9 с");
  });
});

test("farm demo focuses a seven-field plot, updates the mill when a forest is planted, and leaves the campaign untouched", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const campaign = newGame(Date.parse("2026-01-01T12:00:00Z"));
  expect(tapSettlement(campaign, getTile(campaign, 0, 0)!)).toBeNull();
  await load(page, serialize(campaign));
  const before = await saved(page);
  await page.goto("/?demo=farm");
  await expect(page.locator("#tile-title")).toHaveText("Пшеничная ферма");
  await expect(page.locator(".neighbours .yield")).toHaveCount(7);
  await expect(page.locator(".neighbours > :nth-child(8)")).toHaveClass(
    "access",
  );
  await expect(page.locator("#food-rate")).toHaveText("+7 / 9 с");
  await page.getByRole("button", { name: "Лесопилка" }).click();
  await expect(page.locator("#tile-title")).toHaveText("Лесопилка");
  await expect(page.locator(".neighbours .yield")).toHaveCount(6);
  await expect(page.locator("#wood-rate")).toHaveText("+14 / 9 с");
  await page.locator("[data-tool=forest]").click();
  await (await map(page)).click(-1, -1);
  await expect(page.locator("#do-action")).toBeEnabled();
  await page.locator("#do-action").click();
  await expect(page.locator("#wood-rate")).toHaveText("+16 / 9 с");
  await page.locator("[data-tool=inspect]").click();
  await page.getByRole("button", { name: "Мост", exact: true }).click();
  await expect(page.locator("#tile-title")).toHaveText("Деревянный мост");
  expect(await saved(page)).toEqual(before);
  await page.reload();
  await expect(page.locator("#wood-rate")).toHaveText("+14 / 9 с");
  await page.locator("#exit-demo").click();
  await expect(page.locator("#tile-title")).toHaveText("Поместье");
  await expect(page.locator("#goal-progress")).toHaveAttribute(
    "aria-valuenow",
    "1",
  );
  expect(await saved(page)).toEqual(before);
});

test("an income tick updates unaffordable roads without losing point A or spending for the player", async ({
  page,
}) => {
  const now = Date.parse("2026-01-01T12:00:00Z");
  const s = newGame(now);
  s.level = 2;
  for (let y = 1; y <= 2; y++) expect(reveal(s, getTile(s, 0, y)!)).toBeNull();
  s.resources.gold = 7;
  await load(page, serialize(s));
  const { click } = await map(page);
  await page.locator("[data-tool=road]").click();
  await click(0, 0);
  await expect(page.locator("#route-info")).toContainText("8 золота");
  await click(0, 2);
  await expect(page.locator("#route-info")).toContainText("16 золота");
  await expect(page.locator("#do-action")).toBeDisabled();
  expect(await gold(page)).toBe(7);
  await page.clock.setFixedTime(new Date(now + 9000));
  await expect(page.locator("#route-info .cost")).toHaveText("16");
  await expect(page.locator("#do-action")).toBeEnabled();
  expect(await gold(page)).toBe(119);
  await click(0, 2);
  expect(await gold(page)).toBe(103);
  expect(
    (await saved(page)).tiles.filter(
      (t: { building: string }) => t.building === "road",
    ),
  ).toHaveLength(2);
});
