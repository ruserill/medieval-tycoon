import { useMapShortcut } from "./map-shortcuts";
import { test, expect, type Page } from "@playwright/test";
import {
  build,
  applyTownLots,
  area,
  distance,
  getTile,
  classicValley,
  newGame,
  seedValley,
  townCells,
  townLots,
  tileIndex,
  reveal,
  tapSettlement,
  upgrade,
  stats,
} from "../src/game";
import { serialize, SAVE_KEY } from "../src/save";
import { HOLD_DELAY } from "../src/balance";
import { playChapter } from "../tests/route";
import { demoTowns, demoFor, demoGrowth } from "../src/demo";
import { demolish } from "../src/demolition";
import { readFile } from "node:fs/promises";
import { unzipSync } from "fflate";

const startTime = Date.parse("2026-01-01T12:00:00Z");
async function load(page: Page, initial?: string) {
  await page.clock.setFixedTime(startTime);
  if (initial)
    await page.addInitScript(
      ([key, value]) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, value);
      },
      [SAVE_KEY, initial],
    );
  await page.goto("/");
  await waitForMap(page);
}
async function waitForMap(page: Page) {
  await expect(page.locator("#game canvas")).toBeVisible({ timeout: 15000 });
  await expect(page.locator("#tile-image")).toHaveAttribute(
    "src",
    /^data:image/,
    { timeout: 15000 },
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

test("zoom stays usable while hovering and during keyboard navigation", async ({ page }) => {
  await page.clock.install({ time: startTime });
  await load(page, serialize(demoGrowth(11)));
  const panel = page.locator(".map-controls");
  // The panel lives for one second. The automation driver can spend longer
  // than that waiting for two frames on a software renderer.
  await page.clock.pauseAt(startTime + 1);
  await page.keyboard.press("-");
  await page.locator("#zoom-in").hover();
  await page.clock.fastForward(1400);
  await expect(panel).toBeVisible();
  await page.locator("#zoom-in").click();
  await page.clock.fastForward(1400);
  await page.locator("#zoom-out").click();
  await page.mouse.move(690, 420);
  await page.clock.fastForward(999);
  await expect(panel).toBeVisible();
  await page.clock.fastForward(1);
  await expect(panel).toBeHidden();
  await page.keyboard.press("+");
  await page.locator("#zoom-out").focus();
  await page.keyboard.press("Tab");
  await expect(page.locator("#zoom-in")).toBeFocused();
  await page.clock.fastForward(1400);
  await expect(panel).toBeVisible();
  await page.locator("#game").focus();
  await page.clock.fastForward(1100);
  await expect(panel).toBeHidden();
});

test("40 taps, a free manor, discovering and connecting a village, then saving partial work", async ({
  page,
}) => {
  test.setTimeout(80000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.clock.install({ time: startTime });
  await load(page, serialize(newGame(startTime, 7)));
  let { click } = await map(page);
  await page.locator("#settings").click();
  await expect(page.locator("[data-tool=road]")).toBeDisabled();
  await page.locator("#modal-close").click();
  await expect(page.locator("[data-tool=improve]")).toBeDisabled();
  await click(0, 0, 39);
  await expect(page.locator("#goal-progress")).toHaveAttribute(
    "aria-valuenow",
    "39",
  );
  await expect(page.locator("#upgrade")).toHaveCount(0);
  await click(0, 0);
  await expect(page.locator("#upgrade")).toContainText("Бесплатно");
  await expect(page.locator(".tap-reward")).toContainText("50 → 60");
  await page.locator("#upgrade").click();
  await expect(page.getByRole("dialog", { name: "Усадьба" })).toBeVisible();
  await expect(page.locator(".level-stats")).toContainText("50 → 60");
  await expect(page.locator(".level-studies")).toContainText("Поясной кошель");
  await expect(page.locator(".level-studies")).not.toContainText(
    "Королевская печать",
  );
  await expect(page.locator("#level-ok")).toBeFocused();
  await page.locator("#level-ok").click();
  await expect(page.locator("#modal")).not.toBeVisible();
  await expect(page.locator("#do-action")).toContainText("+60");
  expect(await gold(page)).toBe(11000);
  await expect(page.locator("#gold-rate")).toHaveText("+140 / 9 сек");
  for (const y of [1, 2, 3, 3, 4, 4, 4, 4]) await click(0, y);
  await expect(page.locator("#tile-title")).toHaveText("Деревня");
  expect(await gold(page)).toBe(13200);
  await useMapShortcut(page, "road");
  await click(0, 0);
  await expect(page.locator("#route-info")).toContainText("конец");
  expect(await gold(page)).toBe(13200);
  await click(0, 4);
  expect(await gold(page)).toBe(13176);
  await expect(page.locator("#population")).toHaveText("80");
  await expect(page.locator("#gold-rate")).toHaveText("+220 / 9 сек");
  await click(-1, 4, 2);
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
    "11",
  );
  expect(await gold(page)).toBe(12976);
  await expect(page.locator("#tile-action .build-cost .cost")).toHaveText(
    "100",
  );
  await page.clock.pauseAt(startTime + 1);
  await page.keyboard.press("-");
  await page.locator("#zoom-in").click();
  await page.locator("#zoom-out").click();
  await page.clock.resume();
  await page.clock.setFixedTime(startTime);
  await page.reload();
  await expect(page.locator("#gold-rate")).toHaveText("+220 / 9 сек");
  await expect(page.locator("#tile-image")).toHaveAttribute(
    "src",
    /^data:image/,
  );
  // The initial close-up ends once the valley has expanded.
  ({ click } = await map(page));
  const persisted = await saved(page);
  expect(
    persisted.tiles.find(
      (t: { x: number; y: number }) => t.x === -1 && t.y === 4,
    ).work,
  ).toBe(2);
  await click(-1, 4);
  await expect(page.locator("#goal-progress")).toHaveAttribute(
    "aria-valuenow",
    "12",
  );
  expect(await gold(page)).toBe(12876);
  await click(-1, 4);
  expect(await gold(page)).toBe(12876);
  await page.locator("[data-tool=improve]").click();
  await expect(page.locator("[data-study]")).toHaveCount(2);
  await expect(page.locator("[data-study-gems=collector]")).toBeDisabled();
  await expect(page.locator("[data-study=discount]")).toHaveCount(0);
  await page.locator("[data-improve=purse]").click();
  await expect(page.locator("[data-improve=purse]")).toContainText("1 / 8");
  await page.locator("#modal-close").click();
  await click(0, 0);
  expect(await gold(page)).toBe(12476);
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
  await expect(page.locator("#overview")).toBeHidden();
  await page.locator("#resources-toggle").click();
  await page.locator("#land-count").click();
  await expect(page.locator("#resources-list")).toBeHidden();
  await expect(page.locator("#land-count")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.screenshot({ path: "test-results/overview.png" });
  const zoom = Math.min((box.width - 24) / 4800, (box.height - 155) / 2400);
  await page.mouse.click(
    box.x + box.width / 2,
    box.y + box.height / 2 + 49 * 24 * zoom,
  );
  await expect(page.locator("#coordinates")).toHaveText("X 24 · Y 24");
  await expect(page.locator("#do-action")).toBeDisabled();
  expect(await gold(page)).toBe(start);
  await page.keyboard.press("0");
  await click(0, 1);
  await click(0, 1);
  expect(await gold(page)).toBe(start - 100);
  await expect(page.locator("#map-info")).toHaveCount(0);
  await page.locator("#resources-toggle").click();
  const lands = page.locator("#resources-list > #land-count:last-child");
  await expect(lands).toBeVisible();
  await expect(lands).toHaveText("Земли 5 / 212 521");
});

test("shortfalls above the tapped plot and research show only missing resources", async ({
  page,
}) => {
  const s = newGame(Date.parse("2026-01-01T12:00:00Z"), 7);
  s.level = 2;
  s.resources.gold = 23;
  await load(page, serialize(s));
  const { click, point } = await map(page);
  const target = point(0, 1);
  await click(0, 1);
  const note = page.locator("#shortfall");
  await expect(note).toContainText("77 золота");
  const frame = (await note.boundingBox())!;
  expect(frame.y + frame.height).toBeLessThan(target.y);
  expect(Math.abs(frame.x + frame.width / 2 - target.x)).toBeLessThan(3);
  expect(await gold(page)).toBe(23);
  await page.locator("[data-tool=improve]").click();
  const press = async (selector: string) => {
    const button = page.locator(selector);
    await expect(button).toBeDisabled();
    const box = (await button.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  await press("[data-improve=purse]");
  await expect(note).toContainText("477 золота");
  await expect(page.locator("#modal #shortfall")).toBeVisible();
  await press("[data-study-gems=collector]");
  await expect(note).toHaveCount(0);
  expect(await gold(page)).toBe(23);
});

test("placement and clearance quote deficits on the map without replacing the site", async ({
  page,
}) => {
  const s = productiveValley();
  s.improvements.earthworks = 1;
  s.resources.gold = 13;
  getTile(s, 1, 2)!.terrain = "hill";
  await load(page, serialize(s));
  // Capture the migrated map, including the discoveries added under fog.
  const before = (await saved(page)).tiles;
  const { click } = await map(page);
  await useMapShortcut(page, "forest");
  await click(0, 2);
  await expect(page.locator("#shortfall")).toContainText("687 золота");
  await expect(page.locator("#do-action")).toBeDisabled();
  await page.locator("[data-tool=clear]").click();
  await click(1, 2);
  await expect(page.locator("#shortfall")).toContainText("4 987 золота");
  expect(await gold(page)).toBe(13);
  expect((await saved(page)).tiles).toEqual(before);
});
test("a late menu close preserves the new shortage on the map @qa", async ({ page }) => {
  const s = productiveValley();
  s.resources.gold = 13;
  await load(page, serialize(s));
  const { point } = await map(page);
  await page.locator("#settings").click();
  // Keep the tool choice and the next map tap in one task so the native
  // dialog close event is guaranteed to arrive after the new popover.
  const messages = await page.evaluate(async ({ x, y }) => {
    const dialog = document.querySelector<HTMLDialogElement>("#modal")!;
    const closed = new Promise<void>(resolve =>
      dialog.addEventListener("close", () => resolve(), { once: true }));
    const message = () => document.getElementById("shortfall")?.textContent;
    dialog.querySelector<HTMLButtonElement>(".map-shortcuts [data-tool=forest]")!.click();
    const canvas = document.querySelector("#game canvas")!;
    for (const type of ["mousedown", "mouseup"]) {
      canvas.dispatchEvent(new MouseEvent(type, {
        clientX: x, clientY: y, buttons: type === "mousedown" ? 1 : 0,
        view: window, bubbles: true, cancelable: true,
      }));
    }
    const before = message();
    await closed;
    return [before, message()];
  }, point(0, 2));
  expect(messages).toEqual(["Не хватает 687 золота", "Не хватает 687 золота"]);
  await expect(page.locator("#shortfall")).toBeVisible();
  expect(await gold(page)).toBe(13);
});

test("keyboard and inspector select without charging and respect insufficient gold", async ({
  page,
}) => {
  const s = newGame(Date.parse("2026-01-01T12:00:00Z"));
  s.resources.gold = 100;
  await load(page, serialize(s));
  await page.locator("#game").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#coordinates")).toHaveText("X 1 · Y 0");
  expect(await gold(page)).toBe(100);
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#do-action")).toBeDisabled();
  await page.keyboard.press("Enter");
  expect(await gold(page)).toBe(0);
  expect((await saved(page)).explored).toBe(5);
});

test.describe("phone", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("pinching is free, a tap buys one step and the inspector stays folded", async ({
    page,
  }) => {
    const s = newGame(Date.parse("2026-01-01T12:00:00Z"));
    for (const i of [1, 2, 3, 3])
      expect(reveal(s, getTile(s, 0, i)!)).toBeNull();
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
    for (let i = 0; i < 3; i++) await page.touchscreen.tap(v.x, v.y);
    await expect(page.locator("#tile-title")).toHaveText("Деревня");
    expect(await gold(page)).toBe(start - 400 + 3000);
  });

  test("land price demo shows all four quotes, charges a short last step and leaves saves intact", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await load(page);
    const original = await saved(page);
    await page.goto("/?demo=prices");
    const amount = page.locator("#tile-action .build-cost .cost");
    const meter = page.locator("#tile-progress");
    for (const [index, points, total, next] of [
      [0, 8, "800", "500"],
      [1, 12, "1 200", "500"],
      [2, 47, "4 700", "1 000"],
      [3, 62, "6 200", "2 000"],
    ] as const) {
      await page.locator(`[data-spot="${index}"]`).tap();
      await expect(meter).toHaveAttribute("aria-valuemax", String(points));
      await expect(page.locator("#tile-detail .remaining .cost")).toHaveText(
        total,
      );
      await expect(amount).toHaveText(next);
    }
    await page.locator('[data-spot="0"]').tap();
    await page.locator("#do-action").tap();
    await expect(meter).toHaveAttribute("aria-valuenow", "5");
    await expect(amount).toHaveText("300");
    await expect(page.locator("#tile-detail")).toContainText(
      "Следующий клик · +3",
    );
    await page.locator("#resources-toggle").tap();
    await page.locator("#strength-card").tap();
    await expect(page.locator("#land-total")).toBeChecked();
    await expect(page.locator(".land-total .cost")).toHaveText("300");
    await page.locator("#land-total").uncheck();
    await page.locator("#modal-close").tap();
    await page.locator("#do-action").tap();
    await expect(meter).toHaveCount(0);
    await page.reload();
    await expect(meter).toHaveAttribute("aria-valuenow", "0");
    await expect(amount).toHaveText("500");
    expect(await saved(page)).toEqual(original);
    await page.locator("#exit-demo").tap();
    await expect(page.locator("#strength")).toHaveText("1");
    expect(await gold(page)).toBe(original.resources.gold);
  });

  test("a cancelled touch stops the hold and the next tap works once", { tag: "@qa" }, async ({ page }) => {
    await page.clock.install({ time: startTime });
    await load(page, serialize(newGame(startTime, 7)));
    await page.clock.pauseAt(startTime + 1);
    const home = (await map(page)).point(0, 0);
    const session = await page.context().newCDPSession(page);
    const start = () => session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [home] });
    const cancel = () => session.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    await start();
    await cancel();
    await page.clock.fastForward(HOLD_DELAY);
    expect(await gold(page)).toBe(9000);
    await start();
    await page.clock.fastForward(HOLD_DELAY);
    await page.clock.fastForward(HOLD_DELAY);
    expect((await saved(page)).settlementTaps).toBe(2);
    await cancel();
    await page.clock.fastForward(3 * HOLD_DELAY);
    expect(await gold(page)).toBe(9100);
    await page.touchscreen.tap(home.x, home.y);
    await page.clock.fastForward(HOLD_DELAY);
    expect((await saved(page)).settlementTaps).toBe(3);
    expect(await gold(page)).toBe(9150);
  });

  test("touch hold stops once a partial reveal exhausts the available gold", async ({
    page,
  }) => {
    const s = newGame(Date.parse("2026-01-01T12:00:00Z"));
    for (const y of [1, 2, 3, 3])
      expect(reveal(s, getTile(s, 0, y)!)).toBeNull();
    s.resources.gold = 100;
    await load(page, serialize(s));
    await page.locator("#collapse-inspector").tap();
    const p = (await map(page)).point(0, 4);
    const session = await page.context().newCDPSession(page);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [p],
    });
    await expect(page.locator("#tile-progress")).toHaveAttribute(
      "aria-valuenow",
      "1",
    );
    await page.waitForTimeout(430);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect(page.locator("#tile-progress")).toHaveAttribute(
      "aria-valuenow",
      "1",
    );
    await expect(page.locator("#do-action")).toBeDisabled();
    expect(await gold(page)).toBe(0);
    expect((await saved(page)).explored).toBe(7);
    await expect(page.locator("#toast")).not.toHaveClass(/visible/);
  });

  test("a downloaded campaign restores in a clean browser and survives reload", { tag: "@qa" }, async ({ page, browser }) => {
    const s = newGame(startTime, 7);
    s.gems.charges = 10;
    s.gems.dailyTaken = true;
    expect(reveal(s, getTile(s, 0, 1)!)).toBeNull();
    await load(page, serialize(s));
    await page.locator("#do-action").tap();
    await page.locator("#settings").tap();
    const download = page.waitForEvent("download");
    await page.locator("#export").tap();
    const file = await download;
    const copy = { name: file.suggestedFilename(), mimeType: "application/json", buffer: await readFile(await file.path()) };
    const { resources, worldSeed, tiles, settlementTaps, explored, gems } = await saved(page);
    const progress = { resources, worldSeed, tiles, settlementTaps, explored, gems };
    expect(JSON.parse(copy.buffer.toString())).toMatchObject(progress);
    const fresh = await browser.newPage({ baseURL: page.url(), hasTouch: true, viewport: page.viewportSize() });
    try {
      await load(fresh);
      const before = await saved(fresh);
      expect(before.explored).toBeLessThan(explored);
      for (const accept of [false, true]) {
        await fresh.locator("#settings").tap();
        const prompt = fresh.waitForEvent("dialog");
        const upload = fresh.locator("#import").setInputFiles(copy);
        const confirm = await prompt;
        if (accept) await confirm.accept();
        else await confirm.dismiss();
        await upload;
        expect(confirm.message()).toContain("Заменить текущую долину");
        if (!accept) {
          expect(await saved(fresh)).toEqual(before);
          await fresh.locator("#modal-close").tap();
        }
      }
      await expect(fresh.locator("#modal")).toBeHidden();
      expect(await saved(fresh)).toMatchObject(progress);
      await fresh.reload();
      await expect(fresh.locator("#tile-image")).toHaveAttribute("src", /^data:image/, { timeout: 15000 });
      expect(await gold(fresh)).toBe(resources.gold);
      expect(await saved(fresh)).toMatchObject(progress);
    } finally {
      await fresh.close();
    }
  });

  test("resource cards, construction menu, help, settings and exported save work on touch", async ({
    page,
  }) => {
    const s = newGame(Date.parse("2026-01-01T12:00:00Z"));
    for (let n = 0; n < 40; n++) tapSettlement(s, getTile(s, 0, 0)!);
    upgrade(s);
    reveal(s, getTile(s, 0, 1)!);
    await load(page, serialize(s));
    await page.locator("#resources-toggle").tap();
    await expect(page.locator("#resources-list")).toBeVisible();
    await expect(page.locator(".resource.food")).toBeHidden();
    await expect(page.locator(".resource.wood")).toBeHidden();
    await page.locator("#resources-toggle").tap();
    for (const id of ["gold", "population"]) {
      if (id !== "gold") await page.locator("#resources-toggle").tap();
      await page.locator(".resource." + id).tap();
      await expect(page.locator(".resource-heading img")).toBeVisible();
      await page.locator("#modal-close").tap();
    }
    await expect(page.locator("[data-tool=build]")).toHaveCount(0);
    const pos = (await map(page)).point(0, 1);
    await page.touchscreen.tap(pos.x, pos.y);
    await expect(page.locator("[data-plan=farm]")).toHaveCount(0);
    await page.locator("[data-plan=house]").tap();
    await expect(page.locator(".house-yield")).toBeVisible();
    await expect(page.locator("#do-action")).toBeEnabled();
    await page.locator("#do-action").tap();
    await expect(page.locator("#population")).toHaveText("49");
    await expect(page.locator(".house-yield")).toContainText("+18");
    await expect(page.locator(".house-yield")).toContainText("1 из 1");
    expect(await gold(page)).toBe(s.resources.gold - 1500);
    const notice = await page.locator("#toast").boundingBox();
    const header = (await page.locator(".topbar").boundingBox())!;
    if (notice) expect(notice.y).toBeGreaterThan(header.y + header.height);
    await page.locator("#settings").tap();
    await page.locator("#help").tap();
    await expect(page.locator("dialog .help-title h2")).toHaveText("Как играть");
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
  await expect(page.getByRole("heading", { name: "С возвращением!" })).toBeVisible();
  await expect(page.locator(".homecoming dd")).toHaveText(["2 ч", "1 ч", "10%"]);
  await expect(page.locator('[data-gain="gold"] strong')).toHaveText("+5 200");
  expect(await gold(page)).toBe(14200);
  await page.reload();
  await expect(page.locator("dialog")).not.toBeVisible();
  expect(await gold(page)).toBe(14200);
});

test("a completed playthrough loads with the expanded board and 9th-level castle", async ({
  page,
}) => {
  const { state } = playChapter(4);
  state.lastSaved = Date.parse("2026-01-01T12:00:00Z");
  await load(page, serialize(state));
  await expect(page.locator(".journal")).toBeHidden();
  await page.keyboard.press("Space");
  await expect(
    page.getByRole("heading", { name: "Земли короны", exact: true }),
  ).toBeVisible();
  await expect(page.locator("#tile-title")).toHaveText("Замок");
  await page.screenshot({ path: "test-results/castle.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/castle-phone.png" });
});

test("a double-width crossing is rejected in the road tool without charging for the banks", async ({
  page,
}) => {
  const s = productiveValley();
  for (const y of [1, 2]) getTile(s, 0, y)!.terrain = "water";
  await load(page, serialize(s));
  const { click } = await map(page);
  await useMapShortcut(page, "road");
  const before = await saved(page);
  await click(0, 0);
  await click(0, 3);
  await expect(page.locator("#route-info")).toContainText("одну клетку воды");
  await expect(page.locator("#road-confirm")).toHaveCount(0);
  expect(await gold(page)).toBe(before.resources.gold);
  expect((await saved(page)).tiles).toEqual(before.tiles);
});

test("a level three chapel quotes only gold and keeps legacy wood inaccessible and intact", async ({
  page,
}) => {
  const s = productiveValley();
  s.level = 3;
  s.resources.wood = 95;
  s.resources.food = 0;
  const chapel = getTile(s, 1, 2)!;
  Object.assign(chapel, { building: "chapel", ruined: true });
  await load(page, serialize(s));
  await page.locator("#resources-toggle").click();
  await expect(page.locator("button.wood")).toBeHidden();
  await page.keyboard.press("Escape");
  const { click } = await map(page);
  await click(1, 2);
  await expect(page.locator("#tile-title")).toHaveText("Часовня");
  await expect(page.locator("#tile-action .cost")).toHaveText(["1 200"]);
  await expect(page.locator("#do-action")).toBeEnabled();
  await page.screenshot({ path: "test-results/chapel-level-3.png" });
  await page.locator("#do-action").click();
  expect((await saved(page)).resources).toEqual({
    gold: s.resources.gold - 1200,
    wood: 95,
    food: 0,
  });
  await page.reload();
  await waitForMap(page);
  expect((await saved(page)).resources.wood).toBe(95);
});

test("two endpoints preview the price and buy one continuous road across the river", async ({
  page,
}) => {
  const s = classicValley(Date.parse("2026-01-01T12:00:00Z"));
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
  await useMapShortcut(page, "road");
  const start = await gold(page);
  await click(0, 0);
  await click(1, 1);
  await expect(page.locator("#modal")).toContainText("Выберите поворот");
  await expect(page.locator("[data-bend]")).toHaveCount(2);
  await page.locator("#road-cancel").click();
  expect(await gold(page)).toBe(start);
  // Finishing on the river includes the span but not the far bank.
  const river = point(5, 0);
  await page.mouse.move(river.x, river.y);
  await expect(page.locator("#route-info .cost")).toHaveText("40");
  await click(5, 0);
  await expect(page.locator("#modal")).toContainText("На пути вырубят лес");
  await expect(page.locator(".road-price > span:last-child .cost")).toHaveText("40");
  await page.locator("#road-cancel").click();
  expect(await gold(page)).toBe(start);
  const end = point(6, 0);
  await page.mouse.move(end.x, end.y);
  await expect(page.locator("#route-info")).toContainText("Мост");
  await expect(page.locator("#route-info .cost")).toHaveText("48");
  expect(await gold(page)).toBe(start);
  await page.screenshot({ path: "test-results/road-preview.png" });
  await click(6, 0);
  await expect(page.locator("#modal")).toContainText("На пути вырубят лес");
  expect(await gold(page)).toBe(start);
  await page.locator("#road-confirm").click();
  expect(await gold(page)).toBe(start - 48);
  await expect(page.locator("#route-info")).toContainText("начало");
  await click(6, 0);
  await page.keyboard.press("Escape");
  await expect(page.locator("#route-guide")).toBeHidden();
  await page.reload();
  await waitForMap(page);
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
  await expect(page.locator("#tile-tag")).toHaveText("Связано с замком");
  expect(await gold(page)).toBe(start - 48);
  await page.screenshot({ path: "test-results/bridge.png" });
});

function productiveValley() {
  const s = classicValley(Date.parse("2026-01-01T12:00:00Z"));
  s.level = 9;
  s.improvements.strength = 8;
  s.resources.food = 210;
  s.resources.wood = 100;
  s.resources.gold = 20000;
  for (let x = -1; x <= 1; x++) {
    for (let y = -4; y <= 3; y++) {
      const n = getTile(s, x, y)!;
      if (n.building) continue;
      n.revealed = true;
      n.terrain = y < 0 && (x !== 0 || y === -4) ? "forest" : "grass";
    }
  }
  s.explored = s.tiles.filter((t) => t.revealed).length;
  return s;
}
test.describe("construction on touch screens", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("a gem shortfall opens all four basic packs without unlocking bundles early", async ({
    page,
  }) => {
    const s = newGame(Date.parse("2026-01-01T12:00:00Z"), 7);
    s.level = 4;
    s.gems.balance = 10;
    await page.setViewportSize({ width: 375, height: 660 });
    await load(page, serialize(s));
    await page.locator("#improve").tap();
    const buy = page.locator('[data-study="gemStrength"]');
    await buy.tap();
    await expect(page.locator("[data-treasury=shop]")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-pack]")).toHaveCount(4);
    await expect(page.locator("#gem-result")).toContainText("80 гемов");
    await expect(page.locator("#gem-balance")).toHaveText("10");
    await expect(page.locator("#shortfall, #confirm-order, #confirm-pack")).toHaveCount(0);
    await page.locator("[data-treasury=bundles]").tap();
    await expect(page.locator("[data-pack]")).toHaveCount(0);
    await expect(page.locator(".shop-empty")).toContainText("5-м уровне");
    await page.locator("#modal-close").tap();
    await expect(page.locator("#modal")).toBeHidden();
  });
  test("a gem shortfall on mobile opens Gems even when a starter bundle is available", async ({page}) => {
    const s = productiveValley();
    s.level = 6;
    s.gems.balance = 12;
    await load(page, serialize(s));
    await page.locator("#improve").tap();
    const study = page.locator("[data-study-gems=farmRadius]");
    await study.scrollIntoViewIfNeeded();
    await study.tap();
    await expect(page.locator("[data-treasury=shop]")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-pack]")).toHaveCount(4);
    await expect(page.locator("#gem-result")).toContainText("488 гемов");
    await expect(page.locator("#study-confirm, #confirm-pack, #shortfall")).toHaveCount(0);
    await expect(page.locator("#gem-balance")).toHaveText("12");
    await page.locator("[data-treasury=bundles]").tap();
    await expect(page.locator("[data-pack=first]")).toBeVisible();
  });
  test("compact quest and forest controls leave the map free on a short phone", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 393, height: 662 });
    const s = productiveValley();
    s.level = 1;
    s.improvements.strength = 0;
    getTile(s, 0, 2)!.terrain = "forest";
    await load(page, serialize(s));
    const { point } = await map(page);
    const quest = page.locator(".quest-card");
    await expect(quest).toBeHidden();
    const home = point(0, 0);
    await page.touchscreen.tap(home.x, home.y);
    await expect(quest).toBeVisible();
    expect((await quest.boundingBox())!.height).toBeLessThanOrEqual(80);
    await page.locator("#quest-toggle").tap();
    await expect(page.locator("#quest-content > p").first()).toBeVisible();
    const target = point(0, 2);
    await page.touchscreen.tap(target.x, target.y);
    await expect(quest).toBeHidden();
    const panel = page.locator(".inspector");
    const detail = page.locator("#tile-description");
    await expect(page.locator("#tile-title")).toContainText("лес");
    await expect(page.locator("#compact-coordinates")).toHaveText("X 0 · Y 2");
    await expect(page.locator("#gems-card")).toBeVisible();
    await expect(page.locator("#tile-yield")).toContainText("+1 золота");
    await expect(page.locator("#do-action")).toContainText("Вырубить");
    expect((await panel.boundingBox())!.height).toBeLessThanOrEqual(100);
    await expect(detail).toBeHidden();
    await page.locator("#tile-expand").tap();
    await expect(detail).toBeVisible();
    await expect(detail).toContainText("без дороги");
    const other = point(0, 1);
    await page.touchscreen.tap(other.x, other.y);
    await expect(page.locator("#tile-expand")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await expect(detail).toBeHidden();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(393);
  });
  test("repeated touches leave wild trees and hills intact with a hired crew", async ({
    page,
  }) => {
    const s = productiveValley();
    s.improvements.earthworks = 1;
    getTile(s, 0, 1)!.terrain = "hill";
    getTile(s, 1, 0)!.terrain = "forest";
    await load(page, serialize(s));
    const { point } = await map(page);
    const before = await saved(page);
    for (const [x, y, label] of [
      [0, 1, "Убрать камни"],
      [1, 0, "Вырубить лес"],
    ] as const) {
      const p = point(x, y);
      for (let i = 0; i < 4; i++) await page.touchscreen.tap(p.x, p.y);
      await expect(page.locator("#tap-hint")).toBeHidden();
      await expect(page.locator("#modal")).toBeHidden();
      await expect(page.locator(".inspector")).toBeHidden();
      expect(await saved(page)).toEqual(before);
      await page.touchscreen.tap(p.x, p.y);
      await expect(page.locator("#do-action")).toContainText(label);
      if (x === 1) {
        await expect(page.locator("#do-action")).toContainText("+1 древесины");
        await page.locator("#do-action").tap();
        await expect(page.locator("#modal")).toBeHidden();
        expect((await saved(page)).resources.wood).toBe(before.resources.wood + 1);
      } else {
        await page.locator("#do-action").tap();
        await page.locator("#clear-cancel").tap();
        expect(await saved(page)).toEqual(before);
      }
    }
  });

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
    await expect(page.locator(".bottom-bar .tool img, #clear-tool img")).toHaveCount(5);
    await useMapShortcut(page, "road", "tap");
    await tap(0, 0);
    await tap(0, 1);
    expect(await gold(page)).toBe(19992);
    await tap(0, -2);
    await tap(0, -2);
    expect(await gold(page)).toBe(19984);
    await page.locator("#cancel-road").tap();
    await tap(-1, 2);
    await expect(page.locator("#tile-detail .building-thumb")).toHaveCount(7);
    await expect(page.locator("#tile-detail [data-plan=mine]")).toHaveCount(0);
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
    await page.locator("[data-plan=farm]").tap();
    await expect(action).toBeDisabled();
    await expect(page.locator(".action-hint")).toContainText("дорога");
    await tap(0, 2);
    await page.locator("[data-plan=farm]").tap();
    await expect(page.locator(".neighbours .yield")).toHaveCount(7);
    await expect(page.locator(".neighbours > :nth-child(2)")).toHaveClass(
      "access",
    );
    await expect(page.locator(".neighbours > :nth-child(5)")).toHaveClass(
      "hub",
    );
    await expect(page.locator(".production-panel strong")).toHaveText(
      "+7 еды / 9 сек",
    );
    await expect(action).toBeEnabled();
    await page.screenshot({ path: "test-results/farm-preview-phone.png" });
    await action.tap();
    await expect(page.locator("#food-rate")).toHaveText("+7 / 9 сек");
    await useMapShortcut(page, "inspect", "tap");
    await tap(0, 3);
    await expect(page.locator("#tile-title")).toHaveText("Пшеничное поле");
    await tap(1, -3);
    await expect(page.locator("[data-plan=lumber]")).toHaveCount(0);
    await tap(0, -3);
    await page.locator("[data-plan=lumber]").tap();
    await expect(page.locator(".production-panel strong")).toHaveText(
      "+7 древесины / 9 сек",
    );
    await expect(page.locator(".neighbours > :nth-child(8)")).toHaveClass(
      "access",
    );
    await expect(page.locator(".neighbours .yield")).toHaveCount(7);
    await action.tap();
    await expect(page.locator("#wood-rate")).toHaveText("+7 / 9 сек");
    await page.reload();
    await waitForMap(page);
    await expect(page.locator("#wood-rate")).toHaveText("+7 / 9 сек");
    await expect(page.locator("#food-rate")).toHaveText("+7 / 9 сек");
    await tap(0, 2);
    await expect(page.locator("#tile-title")).toHaveText("Пшеничная ферма");
    await page.screenshot({ path: "test-results/farm-phone.png" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.locator("#zoom")).toHaveText("115%");
    await page.keyboard.press("0");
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
    expect(await gold(page)).toBe(20130);
    await useMapShortcut(page, "road", "tap");
    await page.touchscreen.tap(lane.x, lane.y);
    await page.touchscreen.tap(lane.x, lane.y);
    expect(await gold(page)).toBe(20122);
    await page.locator("#cancel-road").tap();
    await page.touchscreen.tap(plot.x, plot.y);
    await page.locator("[data-plan=farm]").tap();
    await expect(page.locator(".neighbours .yield")).toHaveCount(7);
    await expect(page.locator("#do-action")).toBeInViewport();
    await page.screenshot({ path: "test-results/farm-compact.png" });
    await page.locator("#do-action").tap();
    await expect(page.locator("#food-rate")).toHaveText("+7 / 9 сек");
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
  await expect(page.locator("#food-rate")).toHaveText("+7 / 9 сек");
  await page.getByRole("button", { name: "Лесопилка" }).click();
  await expect(page.locator("#tile-title")).toHaveText("Лесопилка");
  await expect(page.locator(".neighbours .yield")).toHaveCount(6);
  await expect(page.locator("#wood-rate")).toHaveText("+6 / 9 сек");
  await useMapShortcut(page, "forest");
  await (await map(page)).click(-1, -1);
  await expect(page.locator("#do-action")).toBeEnabled();
  await page.locator("#do-action").click();
  await expect(page.locator("#wood-rate")).toHaveText("+7 / 9 сек");
  await useMapShortcut(page, "inspect");
  await page.getByRole("button", { name: "Мост", exact: true }).click();
  await expect(page.locator("#tile-title")).toHaveText("Деревянный мост");
  expect(await saved(page)).toEqual(before);
  await page.reload();
  await expect(page.locator("#wood-rate")).toHaveText("+6 / 9 сек");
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
  await useMapShortcut(page, "road");
  await click(0, 0);
  await expect(page.locator("#route-info")).toContainText("8 золота");
  await click(0, 2);
  await expect(page.locator("#route-info")).toContainText("16 золота");
  await expect(page.locator("#do-action")).toBeDisabled();
  await expect(page.locator("#shortfall")).toContainText("9 золота");
  expect(await gold(page)).toBe(7);
  await page.clock.setFixedTime(new Date(now + 9000));
  await expect(page.locator("#route-info .cost")).toHaveText("16");
  await expect(page.locator("#do-action")).toBeEnabled();
  expect(await gold(page)).toBe(147);
  await click(0, 2);
  expect(await gold(page)).toBe(131);
  expect(
    (await saved(page)).tiles.filter(
      (t: { building: string }) => t.building === "road",
    ),
  ).toHaveLength(2);
});

test("fog starts one step away, hides village art and advances with restored land", async ({
  page,
}) => {
  await load(page);
  const { click } = await map(page);
  const art = page.locator("#tile-image");
  const title = page.locator("#tile-title");
  const start = await gold(page);
  await click(-3, 0);
  await expect(title).toHaveText("Земля в тумане");
  await expect(art).toHaveAttribute("data-art", "fog");
  await expect(page.locator("#tile-description")).toContainText("1 клетка");
  await expect(page.locator("#tile-progress")).toHaveCount(0);
  await expect(page.locator("#do-action")).toBeDisabled();
  await click(1, 1);
  await expect(art).toHaveAttribute("data-art", "fog");
  expect(await gold(page)).toBe(start);
  await click(1, 0);
  expect(await gold(page)).toBe(start - 100);
  await page.locator("#game").focus();
  await page.keyboard.press("ArrowRight");
  await expect(art).toHaveAttribute("data-art", /^ruin-/);
  await expect(page.locator("#do-action")).toBeEnabled();
  await page.keyboard.press("ArrowRight");
  await expect(title).toHaveText("Земля в тумане");
  await expect(page.locator("#tile-progress")).toHaveCount(0);
  await page.keyboard.press("Enter");
  expect(await gold(page)).toBe(start - 100);
});

test("cartography updates the selected fog tile, persists the single rank and never buys distant land", async ({
  page,
}) => {
  const s = classicValley(Date.parse("2026-01-01T12:00:00Z"));
  s.level = 11;
  s.resources.gold = 2000000;
  const legacy = JSON.parse(serialize(s));
  delete legacy.improvements.cartography;
  await load(page, JSON.stringify(legacy));
  const { click } = await map(page);
  await click(-4, 0);
  const art = page.locator("#tile-image");
  await expect(art).toHaveAttribute("data-art", "fog");
  await page.locator("[data-tool=improve]").click();
  const rank = page.locator("[data-improve=cartography]");
  await expect(rank).toContainText("1 → 2");
  await expect(rank.locator(".cost")).toHaveText("2М");
  await rank.click();
  await expect(rank).toBeDisabled();
  await expect(rank).toContainText("Изучено");
  await expect(art).toHaveAttribute("data-art", "town-village-0-yard");
  await page.locator("#modal-close").click();
  await expect(page.locator("#tile-title")).toHaveText("Руины деревни");
  await expect(page.locator("#do-action")).toBeDisabled();
  expect(await gold(page)).toBe(0);
  await page.reload();
  await waitForMap(page);
  await click(-3, 0, 2);
  await expect(art).toHaveAttribute("data-art", "town-village-0-yard");
  await expect(page.locator("#do-action")).toBeDisabled();
  await click(-5, 0);
  await expect(art).toHaveAttribute("data-art", "fog");
  const persisted = await saved(page);
  expect(persisted.explored).toBe(4);
  expect(persisted.improvements.cartography).toBe(1);
});

test("the tower demo extends the view on one side and closes it when demolished", async ({
  page,
}) => {
  await load(page);
  const before = await saved(page);
  await page.goto("/?demo=fog");
  await waitForMap(page);
  await expect(page.locator("#tile-title")).toHaveText("Дозорная башня");
  await expect(page.locator(".tower-sight")).toContainText("50");
  await page.locator("[data-spot='2']").click();
  const art = page.locator("#tile-image");
  await expect(art).toHaveAttribute("data-art", "fog");
  await page.locator("[data-tool=improve]").click();
  await page.locator("[data-improve=cartography]").click();
  await page.locator("#modal-close").click();
  await expect(art).toHaveAttribute("data-art", /^town-village-0-yard/);
  await expect(page.locator("#do-action")).toBeDisabled();
  await page.locator("[data-spot='0']").click();
  const { click } = await map(page);
  await click(-3, 0);
  await expect(page.locator("#tile-tag")).toHaveText("Видно с башни");
  await page.locator("[data-spot='0']").click();
  await click(0, 0);
  await expect(page.locator("#tap-hint")).toContainText("снести башню");
  await click(0, 0);
  await expect(page.locator("#tile-title")).toHaveText("Каменистый холм");
  await click(-3, 0);
  await expect(art).toHaveAttribute("data-art", "fog");
  await page.locator("[data-spot='0']").click();
  await page.locator("[data-plan=tower]").click();
  await expect(page.locator(".tower-sight")).toHaveText(
    "Новых клеток в обзоре · 37",
  );
  const balance = await gold(page);
  await click(0, 0);
  expect(await gold(page)).toBe(balance - 2000);
  await expect(page.locator(".tower-sight")).toHaveText(
    "Видно только с этой башни · 37",
  );
  expect(await saved(page)).toEqual(before);
});

test("Space collects in a selected settlement or explores the selected plot exactly once", async ({
  page,
}) => {
  await load(page);
  await page.keyboard.down("Space");
  await page.keyboard.down("Space");
  await page.keyboard.up("Space");
  expect(await gold(page)).toBe(9050);
  await expect(page.locator("#goal-progress")).toHaveAttribute(
    "aria-valuenow",
    "1",
  );
  const game = page.locator("#game");
  await game.focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.down("Space");
  await page.keyboard.down("Space");
  await page.keyboard.up("Space");
  expect(await gold(page)).toBe(8950);
  expect((await saved(page)).explored).toBe(5);
  await page.keyboard.press("Space");
  expect(await gold(page)).toBe(8950);
  await page.locator("#settings").click();
  await page.locator("#help").click();
  await expect(page.locator("dialog .help-title h2")).toHaveText("Как играть");
  await page.keyboard.press("Space");
  expect(await gold(page)).toBe(8950);
  await page.goto("/?demo=ruins");
  await expect(page.locator("#tile-title")).toHaveText("Руины деревни");
  await page.locator("#do-action").click();
  await page.locator("#do-action").click();
  await game.focus();
  await page.keyboard.press("Space");
  await expect(page.locator("#town-limit b")).toHaveText("10 / 11");
  await expect(page.locator(".town-record b")).toHaveText(["1","1"]);
  expect(await gold(page)).toBe(11859);
});

test("Space restores a village in four steps and never collects from the capital by mistake", async ({
  page,
}) => {
  const s = newGame(Date.parse("2026-01-01T12:00:00Z"), 7);
  for (const y of [1, 2, 3, 3]) expect(reveal(s, getTile(s, 0, y)!)).toBeNull();
  await load(page, serialize(s));
  await page.locator("#game").focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowDown");
  await expect(page.locator("#tile-title")).toHaveText("Руины деревни");
  for (const combo of ["Shift+Space", "Alt+Space", "Control+Space"])
    await page.keyboard.press(combo);
  expect(await gold(page)).toBe(8600);
  for (let step = 1; step <= 3; step++) {
    await page.keyboard.down("Space");
    await page.keyboard.down("Space");
    await page.keyboard.up("Space");
    await expect(page.locator("#tile-progress")).toHaveAttribute("aria-valuenow", String(step));
    expect(await gold(page)).toBe(8600 - step * 100);
  }
  await page.keyboard.press("Space");
  await expect(page.locator("#tile-title")).toHaveText("Деревня");
  expect(await gold(page)).toBe(11200);
  await page.keyboard.press("Space");
  // The freshly recovered village has no road yet.
  expect(await gold(page)).toBe(11200);
  await page.keyboard.press("0");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Space");
  await expect(page.locator(".inspector")).toBeHidden();
  expect(await gold(page)).toBe(11200);
  expect((await saved(page)).settlementTaps).toBe(0);
});

test("Space respects the land border, current tool, wallet and click reserve", async ({ page }) => {
  const s = newGame(Date.parse("2026-01-01T12:00:00Z"), 7);
  s.level = 2;
  s.resources.gold = 99;
  getTile(s, 0, 0)!.goldClicks = 0;
  await load(page, serialize(s));
  const game = page.locator("#game");
  await game.focus();
  await page.keyboard.press("Space");
  expect(await gold(page)).toBe(99);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  expect(await gold(page)).toBe(99);
  await expect(page.locator("#shortfall")).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  await expect(page.locator("#toast")).toContainText("границы");
  await useMapShortcut(page, "road");
  await game.focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Space");
  await expect(page.locator(".game-layout")).toHaveAttribute("data-mode", "road");
  expect(await gold(page)).toBe(99);
  expect((await saved(page)).explored).toBe(4);
});

test("the map, inspector and Space count one town point regardless of land strength",async ({page})=>{
  const s=demoGrowth(10);
  const v=getTile(s,-4,3)!;
  v.taps=v.presses=194;
  s.settlementTaps=194;
  s.improvements.strength=5;
  s.resources.gold=130000;
  s.lastSaved = Date.parse("2026-01-01T12:00:00Z");
  await load(page,serialize(s));
  const progress=page.locator("#village-progress");
  await (await map(page)).click(-4,3);
  await expect(progress).toHaveAttribute("aria-valuenow","195");
  await expect(page.locator("#tile-detail")).toContainText("+1 за клик");
  await expect(page.locator(".remaining")).toHaveText("Ещё нажатий — 5");
  await page.locator("#resources-toggle").click();
  await page.locator("#strength-card").click();
  await expect(page.locator("#modal")).toContainText("Сила не меняет золото и очки развития");
  await expect(page.locator(".power-example")).toContainText("Пример открытия земли");
  await page.locator("[data-improve=strength]").click();
  await page.locator("#modal-close").click();
  await expect(progress).toHaveAttribute("aria-valuenow","195");
  await expect(page.locator(".remaining")).toHaveText("Ещё нажатий — 5");
  await page.locator("#do-action").click();
  await expect(progress).toHaveAttribute("aria-valuenow","196");
  await page.locator("#game").focus();
  await page.keyboard.press("Space");
  await expect(progress).toHaveAttribute("aria-valuenow","197");
  expect((await saved(page)).settlementTaps).toBe(s.settlementTaps+3);
  expect(await gold(page)).toBe(46000+3*160);
  await page.reload();
  await waitForMap(page);
  await (await map(page)).click(-4,3,3);
  await expect(progress).toHaveAttribute("aria-valuenow","200");
  await expect(page.locator("#town-limit b")).toHaveText("12 / 18");
  await page.locator("#village-upgrade").click();
  await expect(progress).toHaveCount(0);
  await expect(page.locator("#village-task")).toContainText("10 / 10");
  await expect(page.locator("#town-limit b")).toHaveText("19 / 19");
  await expect(page.locator(".town-record b")).toHaveText(["200","200"]);
  expect(await gold(page)).toBe(46000+6*160-35000);
});

test("the village shortcut lets a phone develop and upgrade a connected village in the road demo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await load(page);
  const original = await saved(page);
  await page.goto("/?demo=roads");
  await waitForMap(page);
  await page.getByRole("button", { name: "Деревни", exact: true }).click();
  await expect(page.locator("#tile-title")).toHaveText("Деревня");
  await expect(page.locator("#town-limit b")).toHaveText("11 / 11");
  await expect(page.locator("#village-task")).toContainText("1 / 1");
  const { click } = await map(page);
  await click(0,0);
  await expect(page.locator("#town-limit b")).toHaveText("10 / 11");
  await expect(page.locator("#do-action")).toBeInViewport();
  await page.screenshot({path:"test-results/village-power-phone.png"});
  await expect(page.locator("#village-upgrade")).toBeInViewport();
  await page.locator("#village-upgrade").click();
  await expect(page.locator("#village-progress")).toHaveCount(0);
  await expect(page.locator("#town-limit b")).toHaveText("12 / 12");
  await expect(page.locator("#village-task")).toContainText("6 / 6");
  expect(await saved(page)).toEqual(original);
});

test("right-click and Escape cancel road endpoints, trees and quick building without acting on the tile", async ({
  page,
}) => {
  const s = productiveValley();
  await load(page, serialize(s));
  const { click, point } = await map(page);
  const p = point(0, 2);
  const before = await saved(page);
  const cancel = async () => {
    await page.mouse.click(p.x, p.y, { button: "right" });
    await expect(page.locator(".game-layout")).toHaveAttribute("data-mode", "inspect");
    await expect(page.locator("#route-guide")).toBeHidden();
    expect(await saved(page)).toEqual(before);
  };
  await useMapShortcut(page, "road");
  await click(0, 0);
  await expect(page.locator("#route-info")).toContainText("конец");
  await cancel();
  await useMapShortcut(page, "road");
  await expect(page.locator("#route-info")).toContainText("начало");
  await cancel();
  await useMapShortcut(page, "forest");
  await cancel();
  await click(0, 2);
  await page.locator("#plot-quick").check();
  await expect(page.locator("#modal")).toBeHidden();
  await page.locator("#plot-card [data-plan=house]").click();
  await cancel();
  await click(0, 2);
  await expect(page.locator("#tile-title")).toHaveText("Солнечный луг");
  await page.locator("#tile-detail [data-plan=farm]").click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".game-layout")).toHaveAttribute("data-mode", "inspect");
  expect(await saved(page)).toEqual(before);
});

test("holding a settlement repeats while pressed and a map drag never taps", async ({
  page,
}) => {
  await load(page);
  const { point } = await map(page);
  const home = point(0, 0);
  await page.mouse.move(home.x, home.y);
  await page.mouse.down();
  await page.mouse.move(home.x + 22, home.y + 12, { steps: 2 });
  await page.waitForTimeout(440);
  await page.mouse.up();
  expect(await gold(page)).toBe(9000);
  const action = await page.locator("#do-action").boundingBox();
  await page.mouse.move(action!.x + 12, action!.y + 10);
  await page.mouse.down();
  await expect
    .poll(async () => (await saved(page)).settlementTaps)
    .toBeGreaterThanOrEqual(2);
  await page.mouse.up();
  const after = await saved(page);
  expect(await gold(page)).toBe(9000 + 50 * after.settlementTaps);
  await page.waitForTimeout(420);
  expect((await saved(page)).settlementTaps).toBe(after.settlementTaps);
  await page.goto("/?demo=ruins");
  await expect(page.locator("#tile-title")).toHaveText("Руины деревни");
  const place = (await map(page)).point(-3, 0);
  await page.mouse.move(place.x, place.y);
  await page.mouse.down();
  await expect(page.locator("#tile-title")).toHaveText("Деревня");
  await page.waitForTimeout(450);
  await page.mouse.up();
  await expect(page.locator("#town-limit b")).toHaveText("11 / 11");
  await expect(page.locator(".town-record b")).toHaveText(["0","0"]);
  expect(await gold(page)).toBe(11784);
});

test("power trials combine modifiers and never import test boosts into the campaign", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await load(page);
  const old = await saved(page);
  await page.goto("/?demo=power");
  await expect(page.locator("#strength")).toHaveText("1");
  await page.locator("#resources-toggle").click();
  await page.locator("#strength-card").click();
  const buy = page.locator("[data-improve=strength]");
  for (const price of ["8 000", "13 000"]) {
    await expect(buy.locator(".cost")).toHaveText(price);
    await buy.click();
  }
  await expect(page.locator("#strength")).toHaveText("3");
  await expect(buy.locator(".cost")).toHaveText("20 000");
  await page.locator("#modal-close").click();
  await page.locator('[data-spot="2"]').click();
  const cost = page.locator("#tile-action .build-cost .cost");
  await expect(cost).toHaveText("600");
  await expect(page.locator("#tile-detail")).toContainText("×2");
  await page.locator("#resources-toggle").click();
  await page.locator("#strength-card").click();
  await page.locator('[data-trial="river"]').uncheck();
  await expect(cost).toHaveText("300");
  await page.locator('[data-trial="gems"]').selectOption("1");
  await expect(page.locator("#strength")).toHaveText("8");
  await page.locator('[data-trial="pass"]').check();
  await expect(page.locator("#strength")).toHaveText("12");
  await page.locator('[data-trial="burst"]').selectOption("5");
  await expect(cost).toHaveText("4 700");
  await page.locator("#finish-trial").click();
  await expect(page.locator("dialog")).not.toBeVisible();
  await page.locator("#do-action").click();
  await expect(page.locator("#tile-progress")).toHaveCount(0);
  await page.locator("#exit-demo").click();
  await expect(page.locator("#strength")).toHaveText("1");
  expect(await saved(page)).toEqual(old);
});

test("buying click strength changes the number of taps but keeps the full land price", async ({
  page,
}) => {
  const s = classicValley(Date.parse("2026-01-01T12:00:00Z"));
  s.level = 5;
  s.improvements.strength = 4;
  s.resources.gold = 80000;
  for (let y = 1; y <= 8; y++) {
    const t = getTile(s, 0, y)!;
    while (!t.revealed) expect(reveal(s, t)).toBeNull();
  }
  await load(page, serialize(s));
  await page.locator("#game").focus();
  for (let i = 0; i < 9; i++) await page.keyboard.press("ArrowDown");
  await expect(page.locator(".remaining")).toContainText("нажатий — 2");
  const price = page.locator("#tile-action .build-cost .cost");
  await expect(price).toHaveText("500");
  await expect(page.locator("#strength")).toHaveText("5");
  await page.locator("#resources-toggle").click();
  await page.locator("#strength-card").click();
  await expect(page.locator(".power-example")).toContainText("При силе 6");
  await expect(page.locator(".power-example > span > b").first()).toHaveText(
    "Нажатий — 2",
  );
  await expect(page.locator(".power-example > span > b").nth(1)).toHaveText(
    "Нажатий — 1",
  );
  await expect(page.locator(".land-total .cost")).toHaveText("600");
  await expect(page.locator("#land-total")).not.toBeChecked();
  await page.locator("#land-total").check();
  await page.screenshot({ path: "test-results/click-strength.png" });
  await page.locator("[data-improve=strength]").click();
  await expect(page.locator("#strength")).toHaveText("6");
  await expect(page.locator(".land-total .cost")).toHaveText("600");
  await page.locator("#modal-close").click();
  await expect(page.locator(".remaining")).toContainText("нажатий — 1");
  await expect(price).toHaveText("600");
  await page.locator("[data-tool=improve]").click();
  const discount = page.locator("[data-improve=discount]");
  await expect(discount).toContainText("100 → 98");
  await discount.click();
  await expect(discount).toContainText("98 → 96");
  await page.locator("#modal-close").click();
  await expect(price).toHaveText("588");
  await page.locator("#do-action").click();
  expect(await gold(page)).toBe(s.resources.gold - 52000 - 15000 - 588);
  await expect(page.locator("#tile-progress")).toHaveCount(0);
  await page.reload();
  await expect(page.locator("#strength")).toHaveText("6");
  await page.locator("#resources-toggle").click();
  await page.locator("#strength-card").click();
  await expect(page.locator("#land-total")).toBeChecked();
  await page.locator("#land-total").uncheck();
  expect((await saved(page)).showLandTotal).toBeUndefined();
});

test("early clearing banks wood once and only unlocks its resource row at level eight", async ({
  page,
}) => {
  const s = productiveValley();
  s.level = 1;
  s.resources.wood = 0;
  getTile(s, 0, 2)!.terrain = "forest";
  await load(page, serialize(s));
  const { click } = await map(page);
  await page.locator("[data-tool=clear]").click();
  await click(0, 2);
  await expect(page.locator(".timber-gain")).toContainText(
    "+1 древесины (в запас до ур. 8)",
  );
  await click(0, 2);
  expect((await saved(page)).resources.wood).toBe(1);
  await page.reload();
  await page.locator("#resources-toggle").click();
  await expect(page.locator("[data-resource=wood]")).toBeHidden();
  const next = await saved(page);
  next.level = 8;
  // The old page writes its level once more on pagehide. Start the new
  // document with the same stock at the wood unlock.
  await page.addInitScript(
    ([key, json]) => localStorage.setItem(key, json),
    [SAVE_KEY, JSON.stringify(next)],
  );
  await page.reload();
  await page.locator("#resources-toggle").click();
  await expect(page.locator("#wood")).toBeVisible();
  await expect(page.locator("#wood")).toHaveText("1");
});

test("free cutting shows the harvest before a single press, paid rocks require confirmation and both persist", async ({
  page,
}) => {
  const s = productiveValley();
  s.resources.gold = 42000;
  const tile = (x: number, y: number) => getTile(s, x, y)!;
  tile(1, 2).terrain = "hill";
  expect(build(s, tile(0, 1), "road")).toBeNull();
  expect(build(s, tile(0, 2), "forest")).toBeNull();
  expect(build(s, tile(1, 1), "farm")).toBeNull();
  expect(build(s, tile(-1, 1), "lumber")).toBeNull();
  await load(page, serialize(s));
  const { click } = await map(page);
  const start = await saved(page);
  await click(0, 2);
  await expect(page.locator("#do-action")).toContainText("Вырубить лес");
  await expect(page.locator("#do-action .clear-gain")).toHaveText("+1 древесины");
  const effects = page.locator(".felling-change");
  await expect(effects.locator('[title="Древесина"]')).toHaveText("−1");
  await expect(effects.locator('[title="Еда"]')).toHaveText("+1");
  await expect(effects.locator('[title="Золото"]')).toHaveText("−1");
  await page.screenshot({ path: "test-results/forest-clearing.png" });
  expect(await saved(page)).toEqual(start);
  await page.locator("#do-action").click();
  await expect(page.locator("#modal")).toBeHidden();
  await expect(page.locator("#tile-title")).toHaveText("Пшеничное поле");
  await click(1, 2);
  await expect(page.locator("#do-action")).toHaveText("Убрать камни");
  await page.locator("#do-action").click();
  await expect(page.locator("#modal-body")).toContainText("19 000");
  await page.locator("#clear-confirm").click();
  await expect(page.locator("#tile-title")).toHaveText("Пшеничное поле");
  const stored = await saved(page);
  expect(stored.clay).toBe(1);
  expect(stored.resources.wood).toBe(start.resources.wood + 1);
  expect(stored.resources.gold).toBe(s.resources.gold - 24000);
  await page.reload();
  await waitForMap(page);
  expect(await saved(page)).toEqual(stored);
});

test.describe("village crossing on a phone", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("the demo restores a village, passes through its street to a second village across the river and keeps the normal save", async ({
    page,
  }) => {
    await load(page);
    const before = await saved(page);
    await page.goto("/?demo=ruins");
    await expect(page.locator("#tile-title")).toHaveText("Руины деревни");
    await expect(page.locator("#tile-image")).toHaveAttribute(
      "data-art",
      "town-village-0-yard",
    );
    const { point } = await map(page);
    const first = point(-3, 0),
      last = point(3, 0);
    await page.touchscreen.tap(first.x, first.y);
    await expect(page.locator("#tile-progress")).toHaveAttribute(
      "aria-valuenow",
      "1",
    );
    await page.touchscreen.tap(first.x, first.y);
    await expect(page.locator("#tile-title")).toHaveText("Деревня");
    await expect(page.locator("#tile-image")).toHaveAttribute(
      "data-art",
      /^town-village-1-/,
    );
    await expect(page.locator("#population")).toHaveText("80");
    await useMapShortcut(page, "road", "tap");
    await page.touchscreen.tap(first.x, first.y);
    await page.touchscreen.tap(last.x, last.y);
    await expect(page.locator("#modal")).toContainText("На пути вырубят лес");
    await expect(page.locator("#population")).toHaveText("80");
    await page.locator("#road-confirm").tap();
    await expect(page.locator("#population")).toHaveText("115");
    await expect(page.locator("#gold-rate")).toHaveText("+304 / 9 сек");
    expect(await gold(page)).toBe(11752);
    await page.screenshot({ path: "test-results/crossing.png" });
    await page.reload();
    await expect(page.locator("#tile-title")).toHaveText("Руины деревни");
    await page.locator("#exit-demo").tap();
    await expect(page.locator("#tile-title")).toHaveText("Поместье");
    expect(await saved(page)).toEqual(before);
  });
});

test("the food demo changes spoilage at four stock levels without affecting rates or the campaign", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await load(page);
  const original = await saved(page);
  await page.goto("/?demo=food");
  await expect(page.locator(".granary")).toBeVisible();
  await expect(page.locator(".granary h2")).toHaveText("150");
  await expect(page.locator("#food-limit")).toHaveText("≈140");
  await expect(page.locator("#wood-limit")).toHaveText("500");
  await expect(page.locator("#harvest-estimate")).toContainText(
    "около 140 еды",
  );
  await expect(page.locator(".harvest")).toContainText("Урожай +7 · Порча −8");
  await expect(page.locator("#population")).toHaveText("599");
  for (const [stock, loss] of [[0, 0], [150, 8], [300, 16], [450, 23]]) {
    const button = page.locator(`[data-food="${stock}"]`);
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".granary h2")).toHaveText(String(stock));
    await expect(page.locator(".harvest")).toContainText(`Урожай +7 · Порча −${loss}`);
    await expect(page.locator(".harvest")).toContainText(`После следующего сбора · ${stock + 7 - loss} еды`);
    await expect(page.locator(".granary")).not.toContainText(/Норма|Изобилие|Доход|Нехватка/);
    await expect(page.locator("#gold-rate")).toHaveText("+807 / 9 сек");
    await expect(page.locator("#wood-rate")).toHaveText("+6 / 9 сек");
    await expect(page.locator("#food-rate")).toHaveText("+7 / 9 сек");
    await expect(page.locator("#population")).toHaveText("599");
    expect(
      await page
        .locator("#modal")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBe(0);
  }
  await page.screenshot({ path: "test-results/food-compact.png" });
  await page.locator("#modal-close").click();
  await expect(page.locator("#food-effect")).toHaveCount(0);
  await page.locator("#resources-toggle").click();
  await page.locator("[data-resource=wood]").click();
  await expect(page.locator(".production")).toContainText("+6 за 9 сек");
  await expect(page.locator("[data-granary]")).toHaveCount(0);
  await page.locator("#modal-close").click();
  await page.locator("#resources-toggle").click();
  await page.locator("[data-resource=population]").click();
  await expect(page.locator("#modal-body")).not.toContainText(/норма|бонуса|запас еды/i);
  await page.locator("#modal-close").click();
  expect(await saved(page)).toEqual(original);
  await page.locator("#exit-demo").click();
  await expect(page.locator("#food-effect")).toBeHidden();
  await page.locator("#resources-toggle").click();
  await expect(page.locator("#resources-list")).toBeVisible();
  await expect(page.locator("[data-resource=food]")).toBeHidden();
  await expect(page.locator("[data-food]")).toHaveCount(0);
  expect(await saved(page)).toEqual(original);
});

test("spending all food on an upgrade does not affect income during harvests or after a reload", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const s = castleQuest();
  s.resources.food = 250;
  await load(page, serialize(s));
  await expect(page.locator(".journal")).toBeHidden();
  await page.keyboard.press("Space");
  await expect(page.locator(".supply-forecast")).toHaveCount(0);
  await expect(page.locator("#upgrade")).toBeInViewport({ ratio: 1 });
  await expect(page.locator("#upgrade .cost")).toHaveCount(3);
  await expect(page.locator("#upgrade .cost").last()).toBeInViewport({
    ratio: 1,
  });
  // The route restores two forests to meet the village goal.
  await expect(page.locator("#gold-rate")).toHaveText("+1 160 / 9 сек");
  await page.locator("#upgrade").click();
  await expect(page.locator("#level-ok")).toBeInViewport({ ratio: 1 });
  await page.locator("#level-ok").click();
  await expect(page.locator("#food-effect")).toHaveCount(0);
  await expect(page.locator("#gold-rate")).toHaveText("+1 170 / 9 сек");
  await page.locator("#resources-toggle").click();
  await page.locator(".resource.food").click();
  await expect(page.locator("[data-food]")).toHaveCount(0);
  await expect(page.locator(".granary h2")).toHaveText("0");
  await page.clock.setFixedTime(new Date("2026-01-01T12:00:09Z"));
  await expect(page.locator(".granary h2")).toHaveText("13");
  await expect(page.locator("#food-effect")).toHaveCount(0);
  await expect(page.locator("#gold-rate")).toHaveText("+1 170 / 9 сек");
  await expect(page.locator("#population")).toHaveText("1 020");
  expect((await saved(page)).resources).toEqual({
    gold: 270 + 1170, // tap to open the journal, then one harvest
    wood: 2,
    food: 13,
  });
  await page.clock.setFixedTime(new Date("2026-01-01T12:00:45Z"));
  await expect(page.locator(".granary h2")).toHaveText("61");
  await expect(page.locator("#food-effect")).toHaveCount(0);
  await expect(page.locator("#population")).toHaveText("1 020");
  await page.locator("#modal-close").click();
  await page.reload();
  await expect(page.locator("#gold-rate")).toHaveText("+1 170 / 9 сек");
  await expect(page.locator("#food")).toHaveText("61");
});

test("earthworks for a long road are quoted once, require approval and survive a reload", async ({
  page,
}) => {
  const s = productiveValley();
  s.resources.gold = 29015;
  for (const y of [1, 2, 3]) getTile(s, 0, y)!.terrain = "hill";
  await load(page, serialize(s));
  const { click } = await map(page);
  await useMapShortcut(page, "road");
  await click(0, 0);
  await click(0, 2);
  await expect(page.locator(".road-price .cost")).toHaveText([
    "16",
    "19 000",
    "10 000",
    "29 016",
  ]);
  await expect(page.locator("#modal")).toContainText("Не хватает 1 золота");
  await expect(page.locator("#road-confirm")).toBeDisabled();
  await page.clock.setFixedTime(new Date(s.lastSaved + 9000));
  await expect(page.locator("#road-confirm")).toBeEnabled();
  await expect(page.locator("#modal")).toContainText("2 глины");
  expect(await gold(page)).toBe(29258);
  await page.screenshot({ path: "test-results/road-earthworks.png" });
  await page.locator("#road-cancel").click();
  expect(await gold(page)).toBe(29258);
  expect((await saved(page)).improvements.earthworks).toBe(0);
  await click(0, 2);
  // Reopen the same quote before the previous close event is delivered.
  // A slow frame on a busy map can put two fast taps in this order.
  await page.locator("#modal").evaluate(
    (dialog) =>
      new Promise<void>((resolve) => {
        dialog.addEventListener("close", () => resolve(), { once: true });
        document.getElementById("road-cancel")!.click();
        document.getElementById("do-action")!.click();
      }),
  );
  await page.locator("#road-confirm").click();
  expect(await gold(page)).toBe(242);
  const paid = await saved(page);
  expect(paid.clay).toBe(2);
  expect(paid.improvements.earthworks).toBe(1);
  await page.reload();
  await waitForMap(page);
  const again = await map(page);
  await useMapShortcut(page, "road");
  // The granary runs down while the game is open. Wait for the reduced
  // income to reach the actual quote before taking the next balance.
  await page.clock.setFixedTime(new Date(s.lastSaved + 360000));
  await expect.poll(() => gold(page)).toBeGreaterThanOrEqual(5008);
  await again.click(0, 3, 2);
  await expect(page.locator("#modal")).toContainText("1 глины");
  await expect(page.locator(".road-price .cost")).toHaveText([
    "8",
    "5 000",
    "5 008",
  ]);
  expect((await saved(page)).tiles).toEqual(paid.tiles);
  const balance = await gold(page);
  expect(balance).toBeGreaterThanOrEqual(5008);
  await page.locator("#road-confirm").click();
  expect(await gold(page)).toBe(balance - 5008);
  expect((await saved(page)).clay).toBe(3);
});

test("a road clearing trees needs approval even for one tile or a straight path", async ({
  page,
}) => {
  const s = productiveValley();
  getTile(s, 0, 2)!.terrain = "forest";
  await load(page, serialize(s));
  const { click } = await map(page);
  const before = await saved(page);
  await useMapShortcut(page, "road");
  await click(0, 2, 2);
  await expect(page.locator("#modal")).toContainText("вырубят лес");
  await expect(page.locator("#modal")).toContainText("+1 древесины");
  await page.locator("#road-cancel").click();
  expect(await saved(page)).toEqual(before);
  await page.keyboard.press("Escape");
  await useMapShortcut(page, "road");
  await click(0, 0);
  await click(0, 3);
  await expect(page.locator("#modal")).toContainText("вырубят лес");
  expect(await saved(page)).toEqual(before);
  await page.locator("#road-confirm").click();
  expect(await gold(page)).toBe(s.resources.gold - 24);
  expect((await saved(page)).resources.wood).toBe(before.resources.wood + 1);
  expect((await saved(page)).tiles).toContainEqual(
    expect.objectContaining({ x: 0, y: 2, building: "road", terrain: "grass" }),
  );
});

test("gold mines and deposits survive repeat taps, the inspector and road construction", async ({
  page,
}) => {
  const s = newGame(Date.parse("2026-01-01T12:00:00Z"));
  s.level = 9;
  s.resources.gold = 30000;
  s.improvements.earthworks = 1;
  for (let y = 1; y <= 3; y++) {
    const n = getTile(s, 0, y)!;
    n.revealed = true;
    s.explored++;
  }
  const mine = getTile(s, 0, 2)!;
  mine.terrain = "vein";
  expect(build(s, mine, "mine")).toBeNull();
  mine.tier = 3;
  const deposit = getTile(s, 1, 0)!;
  Object.assign(deposit, { revealed: true, terrain: "vein" });
  s.explored++;
  await load(page, serialize(s));
  const { click } = await map(page);
  const old = await saved(page);
  await click(0, 2, 2);
  await expect(page.locator("#tile-title")).toHaveText("Золотая шахта");
  await expect(page.locator('[data-action="demolish"]')).toHaveCount(0);
  await expect(page.locator("#tap-hint")).toBeHidden();
  await click(1, 0, 2);
  await expect(page.locator("#tile-title")).toHaveText("Золотая жила");
  await expect(page.locator('[data-action="clear"]')).toHaveCount(0);
  await useMapShortcut(page, "road");
  await click(1, 0, 2);
  await expect(page.locator("#do-action")).toBeDisabled();
  await expect(page.locator("#route-info")).toContainText("защищена");
  await click(0, 2);
  await expect(page.locator("#route-info")).toContainText(
    "Проезд через здание бесплатный",
  );
  await expect(page.locator('[data-action="replace"]')).toHaveCount(0);
  await click(0, 2);
  await expect(page.locator("#modal")).toBeHidden();
  expect(await saved(page)).toEqual(old);
  await click(0, 0);
  await click(0, 3);
  expect(await gold(page)).toBe(s.resources.gold - 16);
  const after = await saved(page);
  expect(after.tiles).toContainEqual(
    expect.objectContaining({
      x: 0,
      y: 2,
      terrain: "vein",
      building: "mine",
      tier: 3,
    }),
  );
  expect(
    after.tiles.filter((t: { building?: string }) => t.building === "road"),
  ).toHaveLength(2);
  await page.reload();
  await waitForMap(page);
  expect(await saved(page)).toEqual(after);
});

for (const building of ["farm", "lumber"] as const) {
  test(
    "only the building card can demolish a " + building,
    async ({ page }) => {
      const s = newGame(Date.parse("2026-01-01T12:00:00Z"));
      s.level = 9;
      s.resources.gold = 15000;
      for (let y = 1; y <= 3; y++) {
        getTile(s, 0, y)!.revealed = true;
        s.explored++;
      }
      getTile(s, 0, 3)!.terrain = "forest";
      expect(build(s, getTile(s, 0, 1)!, "road")).toBeNull();
      expect(build(s, getTile(s, 0, 2)!, building)).toBeNull();
      await load(page, serialize(s));
      const { click } = await map(page);
      const before = await saved(page);
      await useMapShortcut(page, "road");
      await click(0, 2);
      await expect(page.locator("#route-info")).toContainText(
        "Проезд через здание бесплатный",
      );
      await click(0, 2);
      await expect(page.locator('[data-action="replace"]')).toHaveCount(0);
      await useMapShortcut(page, "inspect");
      await click(0, 2, 2);
      await expect(page.locator("#tap-hint")).toBeHidden();
      await expect(page.locator("#modal")).toBeHidden();
      expect(await saved(page)).toEqual(before);
      await page.locator('[data-action="demolish"]').click();
      await page.locator("#demolish-cancel").click();
      expect(await saved(page)).toEqual(before);
      await page.locator('[data-action="demolish"]').click();
      await page.locator("#demolish-confirm").click();
      expect((await saved(page)).tiles).not.toContainEqual(
        expect.objectContaining({ building }),
      );
    },
  );
}

test.describe("rebuilding on a compact touch screen", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 568 } });
  test("the rebuilding demo lets players remove a house, hire for one stone and dismantle a bridge without editing their save", async ({
    page,
  }) => {
    test.setTimeout(80000);
    await load(page);
    const original = await saved(page);
    await page.goto("/?demo=build");
    const action = page.locator("[data-action=demolish]");
    const confirm = page.locator("#demolish-confirm");
    await expect(action).toHaveText("Снести дом");
    await expect(action).toBeInViewport();
    await expect(page.locator("#tile-image")).toHaveAttribute(
      "src",
      /^data:image/,
    );
    await action.tap();
    await expect(page.locator(".population-change")).toContainText("564 → 560");
    await expect(confirm).toBeInViewport();
    await page.screenshot({ path: "test-results/demo-house-phone.png" });
    await page.locator("#demolish-cancel").tap();
    await expect(action).toBeVisible();
    await action.tap();
    await confirm.tap();
    await expect(page.locator("#population")).toHaveText("560");
    await expect(page.locator("button.resource.gold")).toHaveAccessibleName(
      /Золото · 30\s000 ·/,
    );
    await page.locator("[data-spot='1']").tap();
    await expect(page.locator("#tile-title")).toHaveText("Каменистый холм");
    await useMapShortcut(page, "road", "tap");
    const p = (await map(page)).point(0, 0);
    await page.touchscreen.tap(p.x, p.y);
    await expect(page.locator("#route-info .cost")).toHaveText("24 008");
    await page.touchscreen.tap(p.x, p.y);
    await expect(page.locator(".road-price .cost")).toHaveText([
      "8",
      "19 000",
      "5 000",
      "24 008",
    ]);
    await expect(page.locator("#road-confirm")).toBeInViewport();
    await page.screenshot({ path: "test-results/demo-rock-phone.png" });
    await page.locator("#road-confirm").tap();
    await expect(page.locator("button.resource.gold")).toHaveAccessibleName(
      /Золото · 5\s992 ·/,
    );
    await page.locator("#cancel-road").tap();
    await expect(action).toHaveText("Убрать дорогу");
    await action.tap();
    await confirm.tap();
    await expect(page.locator("#tile-title")).toHaveText("Солнечный луг");
    await page.locator("[data-spot='2']").tap();
    await expect(action).toHaveText("Разобрать мост");
    await action.tap();
    await expect(page.locator(".population-change")).toContainText("560 → 525");
    await expect(confirm).toBeInViewport({ ratio: 1 });
    expect(
      await page
        .locator("#modal")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBe(0);
    await page.screenshot({ path: "test-results/demo-bridge-phone.png" });
    await confirm.tap();
    await expect(page.locator("#tile-title")).toHaveText("Тихая река");
    await expect(page.locator("#population")).toHaveText("525");
    expect(await saved(page)).toEqual(original);
  });
});

test("demolition of a bridge approach warns about disconnection, protects the village and persists across reload", async ({
  page,
}) => {
  const s = productiveValley();
  const approach = getTile(s, 0, 1)!;
  const water = getTile(s, 0, 2)!;
  const far = getTile(s, 0, 3)!;
  const village = getTile(s, 0, 4)!;
  approach.building = "road";
  water.terrain = "water";
  water.building = "bridge";
  water.bridgeAxis = "y";
  far.building = "road";
  for (const cell of townCells(s, village)) {
    cell.revealed = true;
    s.explored++;
  }
  village.rank = 4;
  village.taps = 11;
  await load(page, serialize(s));
  const { click } = await map(page);
  const action = page.locator("[data-action=demolish]");
  await expect(action).toHaveCount(0);
  await click(0, 4);
  await expect(page.locator("#village-progress")).toHaveCount(0);
  await expect(page.locator("#village-task")).toContainText("Клетки леса");
  await expect(action).toHaveCount(0);
  await click(0, 1);
  await expect(action).toHaveText("Убрать дорогу");
  const original = await saved(page);
  await action.click();
  await expect(page.locator("#modal")).toContainText("опорой моста");
  await expect(page.locator(".population-change")).toContainText("485 → 420");
  await expect(page.locator(".clear-yield")).toContainText("Золото");
  await page.screenshot({ path: "test-results/disconnect.png" });
  await page.locator("#demolish-cancel").click();
  expect(await saved(page)).toEqual(original);
  await action.click();
  await page.locator("#demolish-confirm").click();
  await expect(page.locator("#population")).toHaveText("420");
  expect(await gold(page)).toBe(original.resources.gold);
  await click(0, 2);
  await expect(page.locator("#tile-title")).toHaveText("Тихая река");
  await click(0, 4);
  await expect(page.locator("#tile-title")).toHaveText("Деревня");
  await expect(page.locator("#tile-detail")).toContainText("Нет дороги");
  await expect(action).toHaveCount(0);
  await page.reload();
  await waitForMap(page);
  const stored = await saved(page);
  // The press before disconnection counts, the one after it does not.
  expect(stored.tiles).toContainEqual({ ...village, taps: 12,presses:1,goldClicks:13 });
  expect(stored.tiles).toContainEqual(far);
  expect(stored.tiles).toContainEqual({
    x: 0,
    y: 2,
    terrain: "water",
    revealed: true,
  });
  await useMapShortcut(page, "road");
  const again = await map(page);
  await again.click(0, 0);
  await again.click(0, 4);
  await expect(page.locator("#population")).toHaveText("485");
  await expect(page.locator("#village-task")).toContainText("Клетки леса");
  expect(await gold(page)).toBe(original.resources.gold - 16);
});

test("wheat removal can be reversed after a reload and the farm can be demolished", async ({
  page,
}) => {
  const s = productiveValley();
  expect(build(s, getTile(s, 0, 1)!, "road")).toBeNull();
  expect(build(s, getTile(s, 0, 2)!, "farm")).toBeNull();
  await load(page, serialize(s));
  const action = page.locator("#do-action");
  const confirm = page.locator("#demolish-confirm");
  await (await map(page)).click(0, 3);
  await expect(action).toHaveText("Убрать пшеницу");
  await action.click();
  await expect(page.locator(".clear-yield")).toContainText("Еда -1");
  await confirm.click();
  await expect(page.locator("#food-rate")).toHaveText("+6 / 9 сек");
  await page.reload();
  await waitForMap(page);
  const { click } = await map(page);
  await click(0, 3);
  await expect(action).toHaveText("Возобновить посев");
  await action.click();
  await expect(page.locator("#food-rate")).toHaveText("+7 / 9 сек");
  await click(0, 2);
  await expect(action).toHaveText("Снести ферму");
  await action.click();
  await expect(page.locator(".clear-yield")).toContainText("Еда -7");
  await confirm.click();
  await expect(page.locator("#food-rate")).toHaveText("+0 / 9 сек");
  expect(await gold(page)).toBe(s.resources.gold);
});

function castleQuest() {
  const { state: s } = playChapter(4);
  s.level = 8;
  s.improvements.strength = 7;
  s.settlementTaps = 300;
  s.tickMs = 0;
  s.lastSaved = Date.parse("2026-01-01T12:00:00Z");
  s.resources = { gold: 35000, wood: 50, food: 240 };
  // Fix the spoilage sequence independently of time spent on the route.
  s.harvests = 84;
  // Rest one riverside plot to isolate an exact harvest of 13 food.
  getTile(s, 6, -1)!.fallow = true;
  return s;
}

test("a completed castle quest explains the last twelve harvests, then enables the button automatically", async ({
  page,
}) => {
  const s = castleQuest();
  await load(page, serialize(s));
  await expect(page.locator(".journal")).toBeHidden();
  await page.keyboard.press("Space");
  const upgrade = page.locator("#upgrade");
  const needs = page.locator("#upgrade-needs");
  await expect(page.locator(".goal-met")).toContainText(
    "Поселения ур. 5 · 7 / 7",
  );
  await expect(page.locator(".tap-reward")).toContainText("270 → 280");
  await expect(page.locator("#strength")).toHaveText("8");
  await expect(upgrade).toBeDisabled();
  await expect(upgrade).toHaveAccessibleDescription(/Не хватает 10 еды/);
  await expect(needs).toContainText("В амбаре 240 из 250");
  await expect(needs).toContainText("Урожая хватает. Урожаев до цели — 12");
  await expect(upgrade.locator(".short")).toHaveCount(1);
  await expect(upgrade.locator(".short")).toHaveText("250");
  await page.screenshot({ path: "test-results/castle-needs.png" });
  await page.clock.setFixedTime(new Date(s.lastSaved + 99000));
  await expect(needs).toContainText("Не хватает 1 еды");
  await expect(needs).toContainText("Урожаев до цели — 1");
  await expect(upgrade).toBeDisabled();
  await page.clock.setFixedTime(new Date(s.lastSaved + 108000));
  await expect(upgrade).toBeEnabled();
  await expect(needs).toHaveCount(0);
  await expect(page.locator("#food")).toHaveText("250");
  await upgrade.click();
  await expect(page.locator(".level-stats")).toContainText("270 → 280");
  await expect(page.locator(".level-studies")).toContainText("Двуручная пила");
  await page.keyboard.press("Enter");
  await expect(page.locator("#modal")).toBeHidden();
  await expect(page.locator("#level-name")).toHaveText("Замок");
  await expect(page.locator("#food")).toHaveText("0");
  expect((await saved(page)).level).toBe(9);
});

test("a compact castle quest lists every shortage and tells the player when 12 food per cycle cannot fill the granary", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const s = castleQuest();
  getTile(s, 8, 1)!.fallow = true;
  s.resources.gold = 31000 - 270; // Open the journal with one capital tap.
  s.resources.wood = 47.5;
  await load(page, serialize(s));
  await expect(page.locator(".journal")).toBeHidden();
  await page.keyboard.press("Space");
  const needs = page.locator("#upgrade-needs");
  await expect(needs).toContainText(
    "Не хватает 4 000 золота, 3 древесины, 10 еды",
  );
  await expect(needs).toContainText("Урожай 12 из 13 еды");
  await expect(page.locator("#upgrade")).toBeDisabled();
  await expect(needs).toBeInViewport({ ratio: 1 });
  await expect(page.locator("#upgrade")).toBeInViewport({ ratio: 1 });
  const buy = (await page.locator("#upgrade").boundingBox())!;
  await page.mouse.click(buy.x + buy.width / 2, buy.y + buy.height / 2);
  const shortfall = page.locator("#shortfall");
  await expect(shortfall.locator("span")).toHaveText([
    "4 000 золота",
    "3 древесины",
    "10 еды",
  ]);
  await expect(shortfall).toBeInViewport({ ratio: 1 });
  expect(await gold(page)).toBe(31000);
  await page.screenshot({ path: "test-results/castle-needs-compact.png" });
  await page.clock.setFixedTime(new Date(s.lastSaved + 90000));
  await expect(needs.locator("strong")).toHaveText("Не хватает 9 еды");
  await expect(page.locator("#food")).toHaveText("241");
  await expect(needs).toContainText("Урожай 12 из 13 еды");
  await expect(page.locator("#upgrade")).toBeDisabled();
});

test("a detached road under neighbouring trees can be demolished and stays gone after loading", async ({
  page,
}) => {
  const s = productiveValley();
  const target = getTile(s, 0, 2)!;
  getTile(s, 1, 2)!.terrain = "forest";
  getTile(s, 0, 3)!.terrain = "forest";
  expect(build(s, target, "road")).toBeNull();
  s.resources.gold = 0;
  await load(page, serialize(s));
  const { click, point } = await map(page);
  const hint = page.locator("#tap-hint");
  await click(0, 2);
  await expect(page.locator(".connection")).toHaveText("Нет дороги к поместью");
  await expect(page.locator("#do-action")).toHaveText("Убрать дорогу");
  await expect(hint).toContainText("убрать дорогу");
  const p = point(0, 2);
  await page.mouse.click(p.x, p.y, { button: "right" });
  await expect(hint).toBeHidden();
  await click(0, 2);
  await expect(hint).toBeVisible();
  expect((await saved(page)).tiles).toContainEqual(target);
  await page.keyboard.press("Escape");
  await expect(hint).toBeHidden();
  await click(0, 2, 2);
  await expect(page.locator("#tile-title")).toHaveText("Солнечный луг");
  await expect(page.locator("#modal")).not.toBeVisible();
  await page.reload();
  await waitForMap(page);
  await click(0, 2);
  expect((await saved(page)).tiles).toContainEqual({
    x: 0,
    y: 2,
    terrain: "grass",
    revealed: true,
  });
  expect(await gold(page)).toBe(0);
});

test.describe("direct confirmation on a small phone", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 568 } });
  test("an isolated road can be removed with the trash button or a second tap in road mode", async ({
    page,
  }) => {
    await load(page);
    const before = await saved(page);
    await page.goto("/?demo=build");
    await page.locator("[data-spot='3']").tap();
    await expect(page.locator("#do-action")).toHaveText("Убрать дорогу");
    const p = (await map(page)).point(0, 0);
    const tap = () => page.touchscreen.tap(p.x, p.y);
    await useMapShortcut(page, "road", "tap");
    await tap();
    await expect(page.locator("#route-info")).toContainText("убрать дорогу");
    const remove = page.locator("#road-remove");
    await expect(remove).toBeInViewport({ ratio: 1 });
    await remove.tap();
    await expect(page.locator("#demolish-confirm")).toBeEnabled();
    await page.locator("#demolish-cancel").tap();
    await tap();
    await expect(remove).toBeVisible();
    await tap();
    await expect(remove).toBeHidden();
    await expect(page.locator("#modal")).not.toBeVisible();
    await expect(page.locator("#route-info")).toContainText("начало");
    await page.locator("#cancel-road").tap();
    await expect(page.locator("#tile-title")).toHaveText("Солнечный луг");
    await useMapShortcut(page, "road", "tap");
    await tap();
    await tap();
    await expect(remove).toBeVisible();
    await remove.tap();
    await page.locator("#demolish-confirm").tap();
    await page.locator("#cancel-road").tap();
    await expect(page.locator("#tile-title")).toHaveText("Солнечный луг");
    await expect(page.locator("button.resource.gold")).toHaveAccessibleName(
      /Золото · 29\s992 ·/,
    );
    expect(await saved(page)).toEqual(before);
  });
});

test("repeat taps confirm construction and house removal but never clear a hill or planted forest", async ({
  page,
}) => {
  const s = productiveValley();
  s.resources.gold = 30000;
  getTile(s, 1, 2)!.terrain = "hill";
  await load(page, serialize(s));
  const { click, point } = await map(page);
  await click(0, 2);
  await page.locator("[data-plan=house]").click();
  const hint = page.locator("#tap-hint");
  await expect(hint).toContainText("построить");
  await click(0, 1);
  await click(0, 2);
  await page.locator("[data-plan=house]").click();
  expect(await gold(page)).toBe(30000);
  const p = point(0, 2);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x + 12, p.y + 1, { steps: 3 });
  await page.mouse.move(p.x, p.y, { steps: 3 });
  await page.mouse.up();
  await expect(hint).toBeHidden();
  await click(0, 2);
  expect(await gold(page)).toBe(30000);
  await click(0, 2);
  await expect(page.locator("#tile-title")).toHaveText("Дом поселенца");
  await expect(hint).toBeHidden();
  expect(await gold(page)).toBe(28500);
  await page.keyboard.press("Escape");
  await click(0, 2);
  await expect(hint).toContainText("снести дом");
  await page.locator("#do-action").click();
  await page.locator("#demolish-cancel").click();
  await click(0, 2);
  await expect(page.locator("#do-action")).toHaveText("Снести дом");
  await click(0, 2);
  await expect(page.locator("#tile-title")).toHaveText("Солнечный луг");
  expect(await gold(page)).toBe(28500);
  const beforeHill = await saved(page);
  await click(1, 2, 3);
  await expect(hint).toBeHidden();
  await expect(page.locator("#modal")).toBeHidden();
  await expect(page.locator("#do-action")).toHaveText("Убрать камни");
  expect(await saved(page)).toEqual(beforeHill);
  await page.locator("#do-action").click();
  await expect(page.locator("#modal")).toContainText("19 000");
  await page.locator("#clear-cancel").click();
  await click(1, 2, 2);
  await expect(page.locator(".inspector")).toBeHidden();
  await click(1, 2);
  expect(await saved(page)).toEqual(beforeHill);
  await page.locator("#do-action").click();
  await page.locator("#clear-confirm").click();
  await expect(page.locator("#tile-title")).toHaveText("Солнечный луг");
  const after = await saved(page);
  expect(after.improvements.earthworks).toBe(1);
  expect(after.resources.gold).toBe(4500);
  expect(after.clay).toBe(1);
  await useMapShortcut(page, "forest");
  await click(0, 2, 2);
  await page.keyboard.press("Escape");
  const beforeForest = await saved(page);
  await click(0, 2, 3);
  await expect(hint).toBeHidden();
  await expect(page.locator("#modal")).toBeHidden();
  await expect(page.locator("#do-action")).toContainText("Вырубить лес");
  await expect(page.locator("#do-action .clear-gain")).toHaveText("+1 древесины");
  expect(await saved(page)).toEqual(beforeForest);
  await page.locator("#do-action").click();
  await expect(page.locator("#modal")).toBeHidden();
  await expect(page.locator("#tile-title")).toHaveText("Солнечный луг");
  expect(await gold(page)).toBe(3800);
});

test("repeat tap restores wheat, leaves a house standing and starts a road at an existing segment", async ({
  page,
}) => {
  const s = productiveValley();
  expect(build(s, getTile(s, 0, 1)!, "road")).toBeNull();
  expect(build(s, getTile(s, 0, 2)!, "farm")).toBeNull();
  expect(build(s, getTile(s, -1, 1)!, "house")).toBeNull();
  await load(page, serialize(s));
  const { click } = await map(page);
  await click(0, 3);
  await expect(page.locator("#tap-hint")).toContainText("убрать пшеницу");
  await click(0, 3);
  await expect(page.locator("#do-action")).toHaveText("Возобновить посев");
  await click(0, 3, 2);
  await expect(page.locator("#tile-title")).toHaveText("Пшеничное поле");
  await useMapShortcut(page, "road");
  await click(-1, 1);
  await expect(page.locator("#route-info")).toContainText(
    "Проезд через здание бесплатный",
  );
  await click(-1, 1);
  await expect(page.locator("#modal")).not.toBeVisible();
  await click(0, 1);
  await expect(page.locator("#route-info")).toContainText("убрать дорогу");
  await click(1, 1);
  expect(await gold(page)).toBe(s.resources.gold - 8);
  const roads = (await saved(page)).tiles.filter(
    (t: { building?: string }) => t.building === "road",
  );
  expect(roads).toHaveLength(2);
  expect((await saved(page)).tiles).toContainEqual(
    expect.objectContaining({ x: -1, y: 1, building: "house" }),
  );
  await page.keyboard.press("Escape");
  await click(0, 0, 2);
  await expect(page.locator("#tap-hint")).toBeHidden();
  await expect(page.locator("#do-action")).toHaveAttribute(
    "data-action",
    "tap",
  );
});

test("delivery demo moves carts over the bridge, supports reduced motion and stops when the crossing is gone", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await load(page);
  const save = await saved(page);
  await page.goto("/?demo=delivery");
  await expect(page.locator("#tile-title")).toHaveText("Пшеничная ферма");
  await expect(page.locator("#food-rate")).toHaveText("+13 / 9 сек");
  await page.locator("[data-spot='3']").click();
  await expect(page.locator("#tile-title")).toHaveText("Деревянный мост");
  const { click, point } = await map(page);
  const start = point(0, 0);
  // No village travellers use this bridge. The blue river shimmers even
  // without the cart. Compare warm pixels (cart, driver and timber) so
  // a ripple can neither fake a passing cart nor fail a removed crossing.
  const traffic = (png: Buffer) =>
    page.evaluate(async (data) => {
      const img = new Image();
      img.src = "data:image/png;base64," + data;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const c = canvas.getContext("2d")!;
      c.drawImage(img, 0, 0);
      const pixels = c.getImageData(0, 0, img.width, img.height).data;
      let mask = "";
      for (let i = 0; i < pixels.length; i += 4)
        mask += pixels[i] > pixels[i + 2] + 20 ? "1" : "0";
      return mask;
    }, png.toString("base64"));
  const strip = () =>
    page.screenshot({
      clip: { x: start.x - 45, y: start.y - 60, width: 160, height: 128 },
    });
  await page.emulateMedia({ reducedMotion: "reduce" });
  // Let Chromium present the last frame queued before the preference
  // changed. A slower WebGL renderer can still be drawing the old bank.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  const still = await strip();
  expect((await strip()).equals(still)).toBe(true);
  const before = await traffic(still);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(async () => (await traffic(await strip())) !== before, {
      timeout: 16000,
      intervals: [150, 280, 400],
    })
    .toBe(true);
  await click(0, 0);
  await expect(page.locator("#tap-hint")).toContainText("разобрать мост");
  await click(0, 0);
  await expect(page.locator("#tile-title")).toHaveText("Тихая река");
  await expect(page.locator("#food-rate")).toHaveText("+7 / 9 сек");
  await expect(page.locator("#toast")).not.toHaveClass(/visible/, {
    timeout: 8000,
  });
  const unbridged = await traffic(await strip());
  for (let i = 0; i < 3; i++) {
    await page.waitForTimeout(300);
    expect((await traffic(await strip())) === unbridged).toBe(true);
  }
  expect(await saved(page)).toEqual(save);
  expect(errors).toEqual([]);
});

test.describe("growing hamlets", () => {
  const now = Date.parse("2026-01-01T12:00:00Z");
  test("four quarters share one rank, tap reward, job and yield across a reload", async ({
    page,
  }) => {
    const s = demoTowns();
    s.lastSaved = now;
    await load(page, serialize(s));
    const { click } = await map(page);
    for (const [x, y] of [
      [3, -1],
      [4, -1],
      [4, -2],
      [3, -2],
    ]) {
      await click(x, y);
      await expect(page.locator("#coordinates")).toHaveText(`X ${x} · Y ${y}`);
      await expect(page.locator("#tile-image")).toHaveAttribute(
        "data-art",
        /^town-village-6-/,
      );
      await expect(page.locator("#village-task")).toContainText("5 / 5");
      await expect(page.locator("#village-progress")).toHaveCount(0);
    }
    expect(await gold(page)).toBe(s.resources.gold + 4 * 140);
    await expect(page.locator("#specialty")).toHaveCount(0);
    await expect(page.locator(".specialty-unlock")).toContainText(
      "с 7-го уровня деревни",
    );
    await page.locator("#village-upgrade").click();
    await expect(page.locator("#tile-image")).toHaveAttribute(
      "data-art",
      /^town-village-7-/,
    );
    await expect(page.locator("#village-task")).toContainText("78 / 81");
    await page.locator("#show-village-task").click();
    await expect(page.locator(".map-instructions")).toContainText("Задание");
    await page.locator("#show-village-area").click();
    await expect(page.locator(".map-instructions")).toContainText("Зона помощи");
    await page.locator("#specialty").click();
    await expect(page.locator("[data-specialty=food]")).toContainText("+5");
    await page.locator("[data-specialty=food]").click();
    await expect(page.locator("#food-rate")).toHaveText("+27 / 9 сек");
    await page.locator("#resources-toggle").click();
    await page.locator("[data-resource=food]").click();
    for (const text of [
      "Занятия жителей",
      "Пшеничные поля",
      "Плодородная почва",
      "Мельницы",
    ])
      await expect(page.locator(".income-lines")).toContainText(text);
    await page.locator("#modal-close").click();
    // Both scope buttons reframe the map around the selected village.
    await page.keyboard.press("0");
    await (await map(page)).click(-3, -4);
    await expect(page.locator("#tile-title")).toHaveText("Лесопилка");
    const wood = "+6 / 9 сек";
    await expect(page.locator("#workshop")).toHaveCount(0);
    await expect(page.locator("#tile-kicker")).toHaveText("ПРОИЗВОДСТВО");
    await expect(page.locator("#wood-rate")).toHaveText(wood);
    await page.reload();
    await expect(page.locator("#wood-rate")).toHaveText(wood);
    await expect(page.locator("#food-rate")).toHaveText("+27 / 9 сек");
    await expect(page.locator("#tile-image")).toHaveAttribute(
      "src",
      /^data:image/,
    );
    await (await map(page)).click(4, -2);
    await expect(page.locator("#specialty")).toContainText("Хлебопашцы");
    await expect(page.locator("#village-progress")).toHaveCount(0);
    await expect(page.locator("#village-task")).toContainText("78 / 81");
  });
  test("the riverside demo shows a small homestead, restoration, and a crossing without touching the campaign", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.clock.setFixedTime(new Date(now));
    await page.goto("/?demo=towns");
    const art = page.locator("#tile-image");
    await expect(art).toHaveAttribute("data-art", /^town-village-6-/, {
      timeout: 15000,
    });
    await page.locator("#village-upgrade").click();
    await expect(art).toHaveAttribute("data-art", /^town-village-7-/);
    await page.locator("[data-spot='3']").click();
    await expect(art).toHaveAttribute("data-art", "ruined-chapel");
    await expect(page.locator("#remove-ruins")).toHaveCount(0);
    await page.locator("#do-action").click();
    await expect(art).toHaveAttribute("data-art", "chapel");
    await expect(page.locator('[data-action="demolish"]')).toHaveCount(0);
    await expect(page.locator("#food-rate")).toHaveText("+22 / 9 сек");
    await page.locator("[data-spot='1']").click();
    await expect(art).toHaveAttribute("data-art", "bridge-x");
    await page.goto("/?demo=bridge");
    await expect(art).toHaveAttribute("data-art", "bridge-x");
    expect(
      await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY),
    ).toBeNull();
  });
  test("a single turn is previewed with two paths, and builds only the chosen one", async ({
    page,
  }) => {
    const s = newGame(now);
    s.level = 2;
    for (let x = 0; x <= 2; x++)
      for (let y = 0; y <= 2; y++) {
        const n = getTile(s, x, y)!;
        if (!n.revealed) s.explored++;
        n.revealed = true;
        n.terrain = "grass";
      }
    await load(page, serialize(s));
    const { click } = await map(page);
    await useMapShortcut(page, "road");
    await click(0, 0);
    await click(2, 2);
    await expect(page.locator("[data-bend]")).toHaveCount(2);
    await page.locator("[data-bend=y]").click();
    await expect(page.locator("[data-bend=y]")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(await gold(page)).toBe(s.resources.gold);
    await page.locator("#road-confirm").click();
    expect(await gold(page)).toBe(s.resources.gold - 32);
    const routes = (await saved(page)).tiles.filter(
      (t: { building?: string }) => t.building === "road",
    );
    expect(routes.map((t: { x: number; y: number }) => [t.x, t.y])).toEqual([
      [0, 1],
      [0, 2],
      [1, 2],
      [2, 2],
    ]);
  });
  test("a severed town sees the price of repair and can reconnect through the missing link", async ({
    page,
  }) => {
    const s = demoFor("roads")!.state;
    s.lastSaved = now;
    expect(demolish(s, getTile(s, 1, 0)!)).toBeNull();
    await load(page, serialize(s));
    const { click } = await map(page);
    await click(3, -1);
    await expect(page.locator(".road-missing")).toHaveText("Нет дороги к поместью");
    await expect(page.locator(".road-missing .icon, #repair-link .icon")).toHaveCount(0);
    await expect(page.locator("#repair-link")).toContainText("8");
    await page.locator("#repair-link").click();
    await expect(page.locator("#modal-body")).toContainText(
      "Восстановить связь",
    );
    expect(await gold(page)).toBe(s.resources.gold);
    await page.locator("#road-confirm").click();
    await expect(page.locator("#repair-link")).toHaveCount(0);
    await expect(page.locator("#village-task")).toBeVisible();
    expect(await gold(page)).toBe(s.resources.gold - 8);
    await expect(page.locator("#population")).toHaveText("599");
  });

  test("a watchtower reveals a chapel without spending gold or sending an offline expedition", async ({
    page,
  }) => {
    const s = demoFor("fog")!.state;
    s.lastSaved = now;
    await load(page, serialize(s));
    const { click } = await map(page);
    await click(-2, 2);
    await expect(page.locator("#tower-finding")).toContainText("Часовня");
    await page.locator("#tower-finding").click();
    await expect(page.locator("#coordinates")).toHaveText("X -4 · Y -2");
    await expect(page.locator("#tile-title")).toContainText("Часовня");
    await page.locator("#gold-card").click();
    await expect(
      page.locator("#scouts-menu, #commission, [data-open-gems]"),
    ).toHaveCount(0);
    await expect(page.locator("#modal")).not.toContainText("Обменять золото");
    await page.locator("#modal-close").click();
    await page.locator("[data-tool=improve]").click();
    await expect(page.locator("[data-improve=scouts]")).toBeVisible();
    await expect(page.locator("#scouts-menu, #commission")).toHaveCount(0);
    await expect(page.locator("#modal")).not.toContainText(/разведчик/i);
    await page.locator("#modal-close").click();
    const before = await saved(page);
    expect(before.expedition).toBeUndefined();
    // Suspend the game while looking at the separate, read-only album.
    await page.goto("/?gallery=towns");
    await expect(page.locator("#hero canvas")).toBeVisible();
    await page.clock.setFixedTime(new Date(now + 5 * 60_000));
    await page.goto("/");
    await expect(page.locator("#modal .offline-reward")).toBeVisible();
    await expect(page.locator("#modal .current-order")).toHaveCount(0);
    const after = await saved(page);
    expect(after.expedition).toBeUndefined();
    expect(after.explored).toBe(before.explored);
    expect(after.tiles).toEqual(before.tiles);
    expect(after.resources.gold).toBeGreaterThan(before.resources.gold);
    await page.reload();
    await waitForMap(page);
    await expect(page.locator("#modal")).not.toBeVisible();
  });
  test("upgrades a one-cell castle even after the previous release saved its other towns", async ({
    page,
  }) => {
    const s = seedValley(now);
    s.level = 9;
    const lots = townLots(classicValley(now)).filter(
      ([i]) => i !== tileIndex(0, 0),
    );
    expect(applyTownLots(s, lots)).toBe(true);
    for (const t of area(s, getTile(s, 0, 0)!, 2)) {
      if (t.building) continue;
      t.revealed = true;
      t.terrain =
        Math.abs(t.x) === 1 && Math.abs(t.y) === 1 ? "forest" : "grass";
      if (distance(t) === 1) t.building = "road";
    }
    s.explored = s.tiles.filter((t) => t.revealed).length;
    const old = serialize(s);
    await load(page, old);
    const art = page.locator("#tile-image");
    await expect(art).toHaveAttribute("data-art", /^town-manor-9-/);
    expect((await saved(page)).towns).toHaveLength(51);
    const { click } = await map(page);
    for (const [x, y] of [
      [-1, -1],
      [0, -1],
      [-1, 0],
      [0, 0],
    ]) {
      await click(x, y);
      await expect(page.locator("#coordinates")).toHaveText(`X ${x} · Y ${y}`);
      await expect(art).toHaveAttribute("data-art", /^town-manor-9-/);
    }
    await page.reload();
    await waitForMap(page);
    await expect(art).toHaveAttribute("data-art", /^town-manor-9-/);
    expect((await saved(page)).towns).toHaveLength(51);
    expect(
      await page.evaluate(
        (k) => localStorage.getItem(k + ".before-towns"),
        SAVE_KEY,
      ),
    ).toBe(old);
  });
  test("a crowded legacy map offers a choice without destroying homes or mines", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    const s = seedValley(now);
    s.level = 9;
    for (const t of s.tiles.filter((cell) => distance(cell) === 1)) {
      t.revealed = true;
      t.terrain = t.x === 1 ? "vein" : "grass";
      t.building = t.x === 1 ? "mine" : "house";
      s.explored++;
    }
    const original = serialize(s);
    await load(page, original);
    await expect(page.locator("#modal")).toContainText("(0, 0)");
    const restart = page.locator('#modal a[href="?new=1"]');
    await expect(restart).toBeVisible();
    const unchanged = async () => {
      const current = await saved(page);
      expect(current.level).toBe(9);
      expect(current.tiles).toEqual(
        expect.arrayContaining(s.tiles.filter((t) => t.revealed)),
      );
      expect(
        await page.evaluate(
          (k) => localStorage.getItem(k + ".before-towns"),
          SAVE_KEY,
        ),
      ).toBe(original);
    };
    await unchanged();
    await restart.click();
    await expect(page.locator("#confirm-reset")).toBeVisible();
    await unchanged();
    await page.locator('a[href="/"]').click();
    await expect(page.locator("#modal")).toBeVisible();
    await page.locator("#modal-close").click();
    await unchanged();
  });
  test("keeps a legacy backup, new colours, sound preference and decorative plots", async ({
    page,
  }) => {
    const s = seedValley(now);
    s.level = 3;
    getTile(s, 1, 0)!.revealed = true;
    s.explored++;
    const legacy = JSON.parse(serialize(s));
    delete legacy.towns;
    delete legacy.banner;
    const before = JSON.stringify(legacy);
    await load(page, before);
    expect(
      await page.evaluate(
        (k) => localStorage.getItem(k + ".before-towns"),
        SAVE_KEY,
      ),
    ).toBe(before);
    await page.locator("#settings").click();
    await expect(page.locator("#backup-map")).toBeVisible();
    await page.locator("#bells").uncheck();
    await page.locator("#modal-close").click();
    await page.locator("#settings").click();
    await page.locator("[data-banner=azure]").click();
    await expect(page.locator("#tile-image")).toHaveAttribute(
      "data-art",
      /^town-manor-3-azure/,
    );
    const { click } = await map(page);
    await click(1, 0);
    await page.locator("[data-plan=lantern]").click();
    await expect(page.locator("#decoration-confirm")).toContainText("1");
    await page.locator("#decoration-confirm").click();
    await page.reload();
    await expect(page.locator("#tile-image")).toHaveAttribute(
      "data-art",
      /^town-manor-3-azure/,
    );
    await page.locator("#settings").click();
    await expect(page.locator("#bells")).not.toBeChecked();
    expect((await saved(page)).tiles).toContainEqual(
      expect.objectContaining({ x: 1, y: 0, building: "lantern" }),
    );
    expect(
      await page.evaluate(
        (k) => localStorage.getItem(k + ".before-towns"),
        SAVE_KEY,
      ),
    ).toBe(before);
  });
  test("compares unique levels, varies the occupation and downloads 100 distinct draft PNGs", async ({
    page,
  }) => {
    test.setTimeout(80000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?gallery=towns&plan=0&role=wood&level=20");
    await expect(page.locator("#detail")).toHaveText("Лесной двор");
    await expect(page.locator(".collection canvas")).toHaveCount(63);
    await expect(
      page.locator(".collection [data-plan='0'][data-rank='7'] small"),
    ).toHaveText("Колодец с ведром");
    const sheet = page.waitForEvent("download");
    await page.locator("#sheet").click();
    const sheetFile = await sheet;
    expect(sheetFile.suggestedFilename()).toBe("quiet-valley-01-wood-1-20.png");
    const image = await readFile(await sheetFile.path());
    expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([
      3040, 2464,
    ]);
    for (const role of ["food", "gold", "wood"]) {
      await page.locator("[data-cargo=" + role + "]").click();
      expect(
        await page
          .locator(".collection .illustrations")
          .evaluateAll((rows) =>
            rows.map(
              (row) =>
                new Set(
                  [...row.querySelectorAll("canvas")].map((c) => c.toDataURL()),
                ).size,
            ),
          ),
      ).toEqual([21, 21, 21]);
    }
    await page.locator(".styles [data-plan='1']").click();
    await expect(page.locator("#detail")).toHaveText("Площадь для соседей");
    await page.locator(".collection [data-rank='5'][data-plan='2']").click();
    await expect(page.locator("#detail")).toHaveText("Первые инструменты");
    await expect(page).toHaveURL(/plan=2&level=5/);
    await page.locator("#next").click();
    await page.reload();
    await expect(page.locator("#level")).toHaveValue("6");
    expect(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    ).toBe(true);
    await page.locator("footer a").first().click();
    await expect(page.locator(".collection canvas")).toHaveCount(100);
    const download = page.waitForEvent("download");
    await page.locator("#zip").click();
    const archive = await download;
    const images = Object.values(
      unzipSync(await readFile(await archive.path())),
    );
    expect(images).toHaveLength(100);
    expect(
      images.every(
        (bytes) => Buffer.from(bytes.subarray(1, 4)).toString() === "PNG",
      ),
    ).toBe(true);
    expect(
      new Set(images.map((bytes) => Buffer.from(bytes).toString("base64")))
        .size,
    ).toBe(100);
    expect(
      await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY),
    ).toBeNull();
  });
});

test("the merchants update a village card on every quarter and only its passive income", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const s = demoTowns();
  getTile(s, 3, -1)!.rank = 7;
  getTile(s, 3, -1)!.taps = 0;
  s.lastSaved = Date.parse("2026-01-01T12:00:00Z");
  await load(page, serialize(s));
  await (await map(page)).click(4, -2);
  await expect(page.locator(".town-income")).toHaveText("+155 / 9 сек");
  const button = page.locator("#do-action");
  const click = await button.innerText();
  await page.locator("#specialty").click();
  await expect(page.locator("[data-specialty=gold]")).toContainText("+39");
  await page.locator("[data-specialty=gold]").click();
  await expect(page.locator(".town-income")).toHaveText("+194 / 9 сек");
  await expect(page.locator(".merchant-bonus")).toContainText(
    "+39 от торговцев (+25%)",
  );
  await expect(button).toHaveText(click);
  await expect(page.locator("#gold-rate")).toHaveText(/1\s?205/);
  await expect(page.locator("#toast")).not.toHaveClass(/visible/);
  await page.screenshot({ path: "test-results/merchant-income.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".merchant-bonus")).toBeHidden();
  await page.locator("#tile-expand").click();
  await expect(page.locator(".merchant-bonus")).toBeVisible();
  await page.locator(".merchant-bonus").scrollIntoViewIfNeeded();
  await expect(page.locator(".merchant-bonus")).toBeInViewport();
  await expect(page.locator("#tile-image")).toBeInViewport({ ratio: 0.98 });
  await page.screenshot({ path: "test-results/merchant-phone.png" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload();
  await waitForMap(page);
  await (await map(page)).click(3, -1);
  await expect(page.locator(".town-income")).toHaveText("+194 / 9 сек");
  await page.locator("#specialty").click();
  await page.locator("[data-specialty=food]").click();
  await expect(page.locator(".town-income")).toHaveText("+155 / 9 сек");
  await expect(page.locator(".merchant-bonus")).toHaveCount(0);
  await expect(page.locator("#show-village-area")).toContainText(
    /Ферм с бонусом \+25% · [1-9]/,
  );
  const coins = await gold(page);
  await page.locator("#show-village-area").click();
  await expect(page.locator("#toast")).not.toHaveClass(/visible/);
  expect(await gold(page)).toBe(coins);
  await page.screenshot({ path: "test-results/scope-village.png" });
});

for (const level of [4, 10])
  test(`the capital highlights qualifying forests without spending at level ${level}`, async ({
    page,
  }) => {
    const s = level === 10 ? demoGrowth(10) : playChapter(3, 6).state;
    s.level = level;
    s.lastSaved = Date.parse("2026-01-01T12:00:00Z");
    await load(page, serialize(s));
    const scope = page.locator("#show-goal-area");
    await expect(scope).toBeHidden();
    await page.keyboard.press("Space");
    await expect(scope).toHaveText(level===4 ? "Лес по всей карте" : "Природа в радиусе 5");
    await useMapShortcut(page, "road");
    await expect(scope).toBeHidden();
    await page.keyboard.press("Escape");
    await page.locator("#game").focus();
    await page.keyboard.press("Space");
    const funded=await gold(page);
    await scope.click();
    await expect(page.locator(".game-layout")).toHaveAttribute("data-mode", "inspect");
    await expect(page.locator("#coordinates")).toHaveText("X 0 · Y 0");
    await expect(page.locator("#tile-description")).toContainText(
      level === 4 ? "на всей карте" : "Внутри контура",
    );
    await expect(page.locator(".map-instructions")).toContainText("Галочки");
    await expect(page.locator("canvas")).toBeVisible();
    expect(await gold(page)).toBe(funded);
    await page.mouse.move(20, 20);
    await page.screenshot({ path: `test-results/scope-${level}.png` });
    await page.setViewportSize({ width: 390, height: 844 });
    await scope.click();
    await expect(page.locator("#collapse-inspector")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await page.screenshot({ path: `test-results/scope-${level}-phone.png` });
    expect(await gold(page)).toBe(funded);
  });

test("a house can be built with quick build and an empty granary", async ({
  page,
}) => {
  const s = demoTowns();
  s.improvements.ledger = 10;
  const start = Date.parse("2026-01-01T12:00:00Z");
  s.lastSaved = start;
  getTile(s, -2, 7)!.building = "royalMine";
  s.resources.food = 0;
  await load(page, serialize(s));
  const { click } = await map(page);
  await click(1,1);
  await page.locator("#plot-quick").check();
  await expect(page.locator("#modal")).toBeHidden();
  await page.locator("#plot-card [data-plan=house]").click();
  await expect(page.locator(".house-loss")).toHaveCount(0);
  await expect(page.locator("#do-action")).toBeEnabled();
  await expect(page.locator("#tile-action")).not.toContainText("нехватки еды");
  await click(1, 1, 2);
  await expect.poll(() => gold(page)).toBe(s.resources.gold - 1500);
  await expect(page.locator("#population")).toHaveText("1 478");
});

test("quick build still previews the lost harvest before replacing wheat with a house", async ({
  page,
}) => {
  const s = productiveValley();
  s.level = 10;
  expect(build(s, getTile(s, 0, 1)!, "road")).toBeNull();
  expect(build(s, getTile(s, 0, 2)!, "farm")).toBeNull();
  await load(page, serialize(s));
  const { click } = await map(page);
  await click(1,1);
  await page.locator("#plot-quick").check();
  await expect(page.locator("#modal")).toBeHidden();
  await page.locator("#plot-card [data-plan=house]").click();
  await expect(page.locator(".house-yield small")).toContainText(
    "Для уровня нужно 40",
  );
  await expect(page.locator("#tap-hint")).toContainText("построить");
  expect(await gold(page)).toBe(s.resources.gold);
  await page.screenshot({ path: "test-results/field-home.png" });
  await click(1, 1);
  expect(await gold(page)).toBe(s.resources.gold - 1500);
  await expect(page.locator(".house-yield")).toContainText("Работа рядом +4");
});

test("map price and completed study filters survive a reload and include the last purchased rank", async ({
  page,
}) => {
  const s = newGame(Date.parse("2026-01-01T12:00:00Z"), 7);
  s.level = 4;
  s.improvements.collector = 1;
  s.improvements.purse = 7;
  s.gems.rank = 5;
  await load(page, serialize(s));
  const research = page.locator("[data-tool=improve]");
  const filter = page.locator("#study-filter");
  const prices = page.locator("#show-land-prices");
  const close = page.locator("#modal-close");
  await page.locator("#settings").click();
  await expect(prices).toBeChecked();
  await prices.uncheck();
  await close.click();
  await research.click();
  await expect(
    page.locator("[data-study=collector],[data-study=gemStrength]"),
  ).toHaveCount(2);
  await expect(page.locator("[data-study=strength] button")).toBeDisabled();
  await expect(page.locator("[data-study=farmRadius]")).toHaveCount(0);
  await filter.click();
  await expect(
    page.locator("[data-study=collector],[data-study=gemStrength]"),
  ).toHaveCount(0);
  await page.locator("[data-improve=purse]").click();
  await expect(page.locator("[data-study=purse]")).toHaveCount(0);
  await expect(filter).toBeFocused();
  await close.click();
  await page.reload();
  await page.locator("#settings").click();
  await expect(prices).not.toBeChecked();
  await prices.check();
  await close.click();
  await research.click();
  await expect(filter).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-study=purse]")).toHaveCount(0);
  await filter.click();
  await expect(page.locator("[data-study=purse]")).toContainText("8 / 8");
  const after = await saved(page);
  expect(after.hideLandPrices).toBeUndefined();
  expect(after.hideCompletedStudies).toBeUndefined();
  expect(after.improvements.purse).toBe(8);
});

test("quick placement still asks before spending gems and inspecting a well cannot demolish it", async ({
  page,
}) => {
  const s = newGame(Date.parse("2026-01-01T12:00:00Z"), 7);
  s.level = 4;
  const t = getTile(s, 1, 0)!;
  t.revealed = true;
  s.explored++;
  await load(page, serialize(s));
  const { click } = await map(page);
  await click(1, 0);
  await page.locator("#plot-quick").check();
  await expect(page.locator("#modal")).toBeHidden();
  await page.locator("#plot-card [data-plan=well]").click();
  const confirm = page.locator("#decoration-confirm");
  await expect(confirm).toContainText("2");
  const sprite = page.locator('#modal .decoration-offer [data-art="well"]');
  await expect(sprite).toHaveAttribute("src", /^data:image/);
  await expect
    .poll(() => sprite.evaluate((el) => (el as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  const cancel = page.locator("#decoration-cancel");
  await expect(cancel).toBeFocused();
  await cancel.click();
  expect((await saved(page)).gems.balance).toBe(s.gems.balance);
  await click(1, 0);
  await confirm.click();
  await expect(page.locator("#tile-title")).toHaveText("Колодец");
  expect((await saved(page)).gems.balance).toBe(s.gems.balance - 2);
  await useMapShortcut(page, "inspect");
  await click(1, 0, 2);
  await expect(page.locator("#modal")).not.toBeVisible();
  await expect(page.locator("#tile-title")).toHaveText("Колодец");
  expect(await gold(page)).toBe(s.resources.gold);
});

test("the demolition tool and four navigation buttons fit on screen in portrait and short landscape", async ({
  page,
}) => {
  await load(page, serialize(newGame(Date.parse("2026-01-01T12:00:00Z"), 7)));
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [500, 292],
    [568, 320],
    [770, 313],
    [667, 375],
    [812, 375],
    [1024, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(
        () =>
          page.evaluate(async () => {
            await document.fonts.ready;
            const tools = [
              ...document.querySelectorAll<HTMLElement>(".bottom-bar .tool, #clear-tool"),
            ];
            return tools.filter((btn) => {
              const image =
                btn.querySelector<HTMLImageElement>(".tool-pic img")!;
              const box = btn.getBoundingClientRect();
              const icon = image.getBoundingClientRect();
              const text = btn.querySelector<HTMLElement>("strong")!;
              const label = text.getBoundingClientRect();
              const top = document.elementFromPoint(
                box.x + box.width / 2,
                box.y + box.height / 2,
              );
              return (
                btn.contains(top) &&
                image.naturalWidth > 0 &&
                image.src.includes("/icons/") &&
                box.bottom <= innerHeight + 1 &&
                box.left >= -1 &&
                box.right <= innerWidth + 1 &&
                Math.min(icon.width, icon.height) >= 20 &&
                icon.left >= box.left - 1 &&
                icon.top >= box.top - 1 &&
                icon.bottom <= box.bottom + 1 &&
                icon.right <= box.right + 1 &&
                (label.width ? label.left >= box.left - 1 && label.right <= box.right + 1 : !!btn.getAttribute("aria-label")) &&
                text.scrollWidth <= text.clientWidth + 1
              );
            }).length;
          }),
        { message: `tool visibility at ${width}x${height}` },
      )
      .toBe(5);
  }
});

test("a gem shortfall on a mine or its upgrade opens the shop and keeps the selected site", async ({page}) => {
  const s = productiveValley();
  s.gems.balance = 49;
  const plot = getTile(s, 2, -2)!;
  plot.revealed = true;
  s.explored++;
  await load(page, serialize(s));
  await (await map(page)).click(2, -2);
  const before = await saved(page);
  const royal = page.locator("[data-plan=royalMine]");
  await royal.click();
  await expect(page.locator("[data-treasury=shop]")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#gem-result")).toContainText("1 гема");
  await expect(page.locator(".pack-card").first()).toBeVisible();
  await expect(page.locator("#decoration-confirm, #shortfall, #confirm-pack")).toHaveCount(0);
  await page.locator("#modal-close").click();
  await expect(royal).toBeVisible();
  expect(await saved(page)).toEqual(before);
  await page.locator("[data-plan=mine]").click();
  await page.locator("#do-action").click();
  await expect(page.locator("#tile-title")).toHaveText("Золотая шахта");
  const placed = await saved(page);
  await royal.press("Enter");
  await expect(page.locator("#gem-result")).toContainText("1 гема");
  await expect(page.locator("#gem-balance")).toHaveText("49");
  await page.keyboard.press("Escape");
  await expect(page.locator("#tile-title")).toHaveText("Золотая шахта");
  expect(await saved(page)).toEqual(placed);
});
test("a gem shortfall on research, the pick or the market takes the same path", async ({page}) => {
  const s = productiveValley();
  s.gems.balance = 0;
  await load(page, serialize(s));
  const before = await saved(page);
  for (const key of ["[data-study-gems=racks]", "[data-study=gemStrength]"]) {
    await page.locator("#improve").click();
    await page.locator(key).click();
    await expect(page.locator(".pack-card").first()).toBeVisible();
    await expect(page.locator("#shortfall, #study-confirm")).toHaveCount(0);
    await page.locator("#modal-close").click();
  }
  await page.locator("#gems-card").click();
  await page.locator("[data-treasury=market]").click();
  await page.locator("[data-order=energy]").click();
  await expect(page.locator("#gem-result")).toContainText("200 гемов");
  await expect(page.locator("[data-treasury=shop]")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#gem-balance")).toHaveText("0");
  await page.locator("#modal-close").click();
  expect(await saved(page)).toEqual(before);
});
test("a royal mine can be chosen from a deposit, cancelled and paid for once, even without a road", async ({
  page,
}) => {
  const s = productiveValley();
  s.gems.balance = 50;
  // A real seam on the historical teaching map.
  const plot = getTile(s, 2, -2)!;
  plot.revealed = true;
  s.explored++;
  expect(plot.terrain).toBe("vein");
  await load(page, serialize(s));
  const { click } = await map(page);
  await click(2, -2);
  const before = await saved(page);
  const plans = page.locator("#tile-detail [data-plan]");
  await expect(plans).toHaveCount(2);
  await expect(plans.first()).toContainText("+100");
  await expect(plans.last()).toContainText("+250");
  await page.locator("[data-plan=mine]").click();
  await page.locator("#back-to-site").click();
  await page.locator("[data-plan=royalMine]").click();
  await expect(page.locator("#decoration-confirm")).toContainText("50");
  await page.locator("#decoration-cancel").click();
  expect(await saved(page)).toEqual(before);
  await page.locator("[data-plan=royalMine]").click();
  await page.locator("#decoration-confirm").click();
  await expect(page.locator("#tile-title")).toHaveText("Королевская шахта");
  const placed = await saved(page);
  expect(placed.gems.balance).toBe(0);
  expect(placed.resources.gold).toBe(before.resources.gold);
  expect(placed.tiles).toContainEqual(
    expect.objectContaining({ x: 2, y: -2, building: "royalMine" }),
  );
  await page.locator("[data-tool=clear]").click();
  await click(2, -2);
  expect(await saved(page)).toEqual(placed);
  await page.reload();
  await waitForMap(page);
  await (await map(page)).click(2, -2);
  await expect(page.locator("#tile-title")).toHaveText("Королевская шахта");
  await expect(page.locator("#tile-yield")).toContainText("250");
});
test("clear removes a road, a house and a forest on single presses, protects towns and stops on escape", async ({
  page,
}) => {
  const s = productiveValley();
  expect(build(s, getTile(s, 0, 1)!, "road")).toBeNull();
  expect(build(s, getTile(s, 1, 1)!, "house")).toBeNull();
  const tree = getTile(s, 1, 2)!;
  tree.terrain = "forest";
  await load(page, serialize(s));
  const { click } = await map(page);
  await page.locator("[data-tool=clear]").click();
  const original = await saved(page);
  await click(0, 0);
  expect(await saved(page)).toEqual(original);
  for (const [x, y] of [
    [0, 1],
    [1, 1],
    [1, 2],
  ]) {
    await click(x, y);
    await expect(page.locator("#modal")).toBeHidden();
    const cell = (await saved(page)).tiles.find(
      (t: { x: number; y: number }) => t.x === x && t.y === y,
    );
    expect(cell.building).toBeUndefined();
    expect(cell.terrain).toBe("grass");
    await expect(page.locator("#end-clear")).toBeVisible();
  }
  expect((await saved(page)).resources.wood).toBe(original.resources.wood + 1);
  await page.keyboard.press("Escape");
  await expect(page.locator("#end-clear")).toHaveCount(0);
  const after = await saved(page);
  await click(1, -1);
  expect(await saved(page)).toEqual(after);
});
test("mill and mine playtests have isolated saves and show contextual details", async ({
  page,
}) => {
  await load(page, serialize(productiveValley()));
  const old = await saved(page);
  await page.goto("/?demo=mill");
  await expect(page.locator("#tile-title")).toHaveText("Ветряная мельница");
  await expect(page.locator("#tile-yield")).toContainText("×2");
  await page.locator('[data-spot="2"]').click();
  await expect(page.locator("#tile-title")).toHaveText("Часовня");
  await page.goto("/?demo=mines");
  await expect(page.locator("#tile-title")).toHaveText("Королевская шахта");
  await page.locator('[data-spot="2"]').click();
  await page.locator("[data-plan=royalMine]").click();
  await page.locator("#decoration-confirm").click();
  expect(await saved(page)).toEqual(old);
});
