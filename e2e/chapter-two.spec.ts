import { useMapShortcut } from "./map-shortcuts";
import { expect, test, type Page } from "@playwright/test";
import { atlasFrame } from "../src/atlas";
import { demoGrowth } from "../src/demo";
import { startFinds } from "../src/finds";
import {
  addChunk, build, chunkId, expandSettlements, getTile, newGame, plotWork,
  seedValley, soilAt, stats, type State,
} from "../src/game";
import { parseSave, SAVE_KEY, serialize } from "../src/save";
import { CHAPTER_STUDIES } from "../src/chapter-studies";

const now = Date.parse("2026-12-17T12:00:00Z");
const tiny = { width: 320, height: 568 };
test.use({ viewport: { width: 1440, height: 900 }, hasTouch: true });

async function load(page: Page, state: State) {
  state.lastSaved = now;
  const initial = serialize(state);
  expect(parseSave(initial)?.level).toBe(state.level);
  await page.clock.setFixedTime(new Date(now));
  await page.addInitScript(([key, raw]) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, raw);
  }, [SAVE_KEY, initial]);
  await page.goto("/");
  await ready(page);
}

async function ready(page: Page) {
  await expect(page.locator("#tile-image")).toHaveAttribute("src", /^data:image/, { timeout: 15000 });
  await page.evaluate(() => document.fonts.ready);
}

const save = async (page: Page) =>
  parseSave(await page.evaluate(key => localStorage.getItem(key)!, SAVE_KEY))!;

async function move(page: Page, dx: number, dy: number) {
  const map = page.locator("#game");
  for (let i = 0; i < Math.abs(dx); i++) await map.press(dx < 0 ? "ArrowLeft" : "ArrowRight");
  for (let i = 0; i < Math.abs(dy); i++) await map.press(dy < 0 ? "ArrowUp" : "ArrowDown");
}

async function checkWidth(page: Page, scope: string) {
  const bad = await page.locator(scope).evaluate(root =>
    [root, ...root.querySelectorAll("button, h2, strong, .book-row, .cost, .resource-body, .study-row")]
      .filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
      .map(el => (el.id || el.className) + " " + el.textContent?.slice(0, 25)),
  );
  expect(bad).toEqual([]);
}

test("a tall forest card and the stone road guide keep demolition accessible", async ({ page }) => {
  const s = newGame(now, 0);
  s.level = 12;
  Object.assign(getTile(s, 1, 0)!, { terrain: "forest", revealed: true });
  s.explored++;
  await load(page, s);
  await move(page, 1, 0);
  await expect(page.locator("#tile-title")).toContainText("лес");
  for (const routing of [false, true]) {
    if (routing) {
      await useMapShortcut(page, "road", "tap");
      await expect(page.locator("#road-surface")).toBeVisible();
    }
    for (const [width, height] of [
      [320, 568], [360, 600], [375, 667], [390, 844],
      [320, 480], [480, 320], [500, 292], [568, 320],
    ]) {
      await page.setViewportSize({ width, height });
      const blocked = await page.evaluate(() => {
        const obstacles = [...document.querySelectorAll(".inspector, #route-guide")]
          .map(el => el.getBoundingClientRect()).filter(rect => rect.width);
        return [...document.querySelectorAll<HTMLElement>("#clear-tool")]
          .filter(t => t.offsetWidth)
          .filter(t => {
            const b = t.getBoundingClientRect();
            return !t.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
              || obstacles.some(r => r.left < b.right && r.right > b.left &&
                r.top < b.bottom && r.bottom > b.top);
          }).map(t => t.id || t.dataset.tool);
      });
      expect(blocked, `${width}×${height} routing=${routing}`).toEqual([]);
    }
  }
});

test("the shipyard price and road requirement fit together on a short screen", async ({ page }) => {
  const s = newGame(now, 7);
  s.level = 16;
  s.resources.gold = 100000;
  s.resources.wood = 2000;
  for (const y of [16, 17]) {
    getTile(s, 1, y)!.revealed = true;
    s.explored++;
  }
  await load(page, s);
  await move(page, 1, 17);
  const dock = page.locator('[data-action="shipyard"]');
  const hint = page.locator(".inspector .action-hint");
  await expect(dock).toBeDisabled();
  await expect(dock.locator(".cost")).toHaveCount(2);
  await expect(hint).toContainText("Подведите дорогу");
  for (const [width, height] of [
    [320, 568], [321, 375], [455, 310], [480, 320], [500, 292],
    [536, 320], [568, 320], [844, 390], [768, 531],
  ]) {
    await page.setViewportSize({ width, height });
    const card = await page.locator(".inspector").boundingBox();
    const line = await hint.boundingBox();
    expect(line!.y + line!.height, `${width}×${height}`).toBeLessThan(card!.y + card!.height);
    await checkWidth(page, '[data-action="shipyard"]');
  }
});

test("irrigation on a real dry zone, one debit, buildable meadow after reload", async ({ page }) => {
  const s = newGame(now, 0);
  s.level = 12;
  s.resources.gold = 90000;
  const t = getTile(s, -8, 13)!;
  expect(soilAt(t)).toBe("desert");
  t.revealed = true;
  s.explored++;
  await load(page, s);
  await move(page, t.x, t.y);
  await expect(page.locator("#tile-title")).toContainText("Пустыня");
  await expect(page.locator("#tile-image")).toHaveAttribute("data-art", /^land-desert-[012]$/);
  // The card must not cover the selected diamond after a rotation. Verify
  // the exposed spot by hit-testing the actual map, not the card's text alone.
  await page.setViewportSize(tiny);
  await expect(page.locator("#game canvas")).toHaveAttribute("width", "320");
  const card = (await page.locator(".inspector").boundingBox())!;
  await page.touchscreen.tap(tiny.width / 2, card.y - 28);
  await expect(page.locator("#compact-coordinates")).toHaveText("X -8 · Y 13");
  await expect(page.locator("[data-plan=farm], [data-plan=forest]")).toHaveCount(0);
  await expect(page.locator("#reclaim-ground")).toContainText("24 000");
  await page.locator("#reclaim-ground").tap();
  await expect(page.locator("#reclaim-ground")).toHaveCount(0);
  await expect(page.locator("#tile-image")).toHaveAttribute("data-art", "grass0");
  await expect(page.locator("[data-plan=farm]")).toHaveCount(1);
  await page.reload();
  await ready(page);
  const after = await save(page);
  expect(after.resources.gold).toBe(66000);
  expect(soilAt(getTile(after, -8, 13)!)).toBeUndefined();
});

test("irrigation updates the P04 road bed twice, even across a reload", async ({ page }) => {
  const s = newGame(now, 0);
  s.level = 14;
  s.resources.gold = 90000;
  const t = getTile(s, -8, 14)!;
  expect(soilAt(t)).toBe("sand");
  Object.assign(t, { revealed: true, building: "road" });
  s.explored++;
  await load(page, s);
  await move(page, t.x, t.y);
  const photo = page.locator("#tile-image");
  const irrigate = page.locator("#reclaim-ground");
  await expect(photo).toHaveAttribute("data-art", /^land-sand-road-track-/);
  const sand = await photo.getAttribute("src");
  await expect(irrigate).toContainText("35 000");
  await irrigate.tap();
  await expect(photo).toHaveAttribute("data-art", /^land-desert-road-track-/);
  const desert = await photo.getAttribute("src");
  expect(desert).not.toEqual(sand);
  await page.reload();
  await ready(page);
  await move(page, t.x, t.y);
  await expect(photo).toHaveAttribute("src", desert!);
  await expect(irrigate).toContainText("24 000");
  await irrigate.tap();
  await expect(photo).toHaveAttribute("data-art", "road");
  const after = await save(page);
  expect(getTile(after, t.x, t.y)).toMatchObject({ biome: "meadow", building: "road" });
  expect(after.resources.gold).toBe(31000);
});

test("both B03 swamp cards drain to meadows at level 5 and survive reload", async ({ page }) => {
  const s = newGame(now, 0);
  s.level = 5;
  s.improvements.earthworks = 1;
  s.resources.gold = 72000;
  s.clay = 9;
  for (const x of [18, 19]) {
    const t = getTile(s, x, -24)!;
    expect(soilAt(t)).toBe(x === 18 ? "swamp" : "rockSwamp");
    t.revealed = true;
    s.explored++;
  }
  await load(page, s);
  await move(page, 18, -24);
  await page.setViewportSize(tiny);
  const photo = page.locator("#tile-image");
  const drain = page.locator("#reclaim-ground");
  for (const rocky of [false, true]) {
    if (rocky) await move(page, 1, 0);
    await expect(photo).toHaveAttribute("data-art", rocky ? /^land-rockSwamp-[012]$/ : /^land-swamp-[012]$/);
    await expect(drain).toContainText("Осушить");
    if (rocky) await expect(drain).toContainText("55 000");
    await checkWidth(page, ".soil-work");
    await drain.tap();
    await expect(photo).toHaveAttribute("data-art", "grass0");
    await expect(drain).toHaveCount(0);
  }
  await page.reload();
  await ready(page);
  const after = await save(page);
  expect(after.resources.gold).toBe(17000);
  expect(after.clay).toBe(0);
  for (const x of [18, 19])
    expect(getTile(after, x, -24)).toMatchObject({ biome: "meadow", soil: "cleared" });
});

test("paving a road and a wooden span in place keeps both orientations and adds two passive coins", async ({page}) => {
  const s = demoGrowth(14);
  s.materials.stone = 100;
  const before = stats(s);
  await load(page, s);
  await move(page, 1, 0);
  await expect(page.locator("#pave-route")).toContainText("500");
  await page.locator("#pave-route").tap();
  await expect(page.locator("#tile-title")).toHaveText("Каменная дорога");
  await move(page, 4, 0);
  await expect(page.locator("#pave-route")).toContainText("7 500");
  await page.locator("#pave-route").tap();
  await expect(page.locator("#tile-title")).toHaveText("Каменный мост");
  await expect(page.locator("#pave-route")).toHaveCount(0);
  const after = await save(page);
  expect(getTile(after, 5, 0)).toMatchObject({building:"bridge", paved:true, bridgeAxis:"x"});
  expect(getTile(after, 1, 0)).toMatchObject({building:"road", paved:true});
  expect(after.resources.gold).toBe(s.resources.gold - 8000);
  expect(after.materials.stone).toBe(0);
  expect(stats(after).baseIncome.gold).toBe(before.baseIncome.gold + 2);
  await page.reload();
  await ready(page);
  await move(page, 5, 0);
  await expect(page.locator("#tile-title")).toHaveText("Каменный мост");
});

test("paid skip persists across refresh and cannot replace the heat check", async ({page}) => {
  const s = demoGrowth(20);
  s.gems.balance = 150;
  await load(page, s);
  await page.keyboard.press("Space");
  const skip = page.locator("[data-skip-task=manor]");
  await expect(skip).toContainText("150");
  await skip.tap();
  await expect(page.locator("#modal")).toContainText("Оба условия");
  await page.locator("#skip-confirm").tap();
  await expect(skip).toHaveCount(0);
  await expect(page.locator(".chapter-task")).toContainText("60 тепла");
  await expect(page.locator("#upgrade")).toBeDisabled();
  await page.reload();
  await ready(page);
  await page.keyboard.press("Space");
  await expect(page.locator(".chapter-task")).toContainText("Задание пропущено");
  await expect(page.locator("#upgrade")).toBeDisabled();
  const after = await save(page);
  expect(after.level).toBe(20);
  expect(after.gems.balance).toBe(0);
  expect(getTile(after, 0, 0)?.skippedAt).toBe(20);
  expect(getTile(after, 3, -1)?.skippedAt).toBeUndefined();
});

test("heat and smoke show actual connected supply, demand and sources after rotating a small phone", async ({page}) => {
  const s = demoGrowth(23);
  for (const [x, y] of [[3, 2], [7, -1]]) expect(build(s, getTile(s,x,y)!, "charcoalYard")).toBeNull();
  expect(build(s, getTile(s,5,1)!, "lilies")).toBeNull();
  const { climate } = stats(s);
  expect(climate.free).toBe(90);
  await load(page, s);
  await page.locator("[data-climate=heat]").tap();
  await expect(page.locator("[data-book=heat]")).toContainText("Свободно · 90");
  await page.locator("#modal-close").tap();
  for (const size of [tiny, {width: 568, height: 320}, {width: 390, height: 844}]) {
    await page.setViewportSize(size);
    await page.locator("#resources-toggle").tap();
    await expect(page.locator("#heat")).toHaveText("210 / 300");
    expect(Number((await page.locator("#smoke").innerText()).replace(/\s/g,""))).toBe(climate.smoke);
    await checkWidth(page, "#resources-list");
    await page.locator("[data-resource=smoke]").tap();
    const dialog = page.locator("[data-book=smoke]");
    await expect(dialog).toContainText("Угольные дворы");
    await expect(dialog).toContainText("Кувшинки");
    await checkWidth(page,"#modal");
    await page.locator("#modal-close").tap();
  }
});

test("second chapter studies fit at 320px and store the shared gold rank, with rifts hidden on classic maps", async ({page}) => {
  const s = demoGrowth(23);
  s.improvements.discount = 3;
  await page.setViewportSize(tiny);
  await load(page,s);
  await page.locator("[data-tool=improve]").tap();
  for (const key of Object.keys(CHAPTER_STUDIES)) {
    await expect(page.locator("[data-study=" + key + "]")).toHaveCount(key === "riftFill" ? 0 : 1);
  }
  await checkWidth(page, "#modal");
  await page.locator("[data-improve=stoneStorage]").tap();
  await expect(page.locator("[data-study=stoneStorage]")).toContainText("1 / 5");
  const after = await save(page);
  expect(after.improvements.stoneStorage).toBe(1);
  expect(after.resources.gold).toBe(s.resources.gold - 50000);
  expect(after.gems.balance).toBe(s.gems.balance);
});

// The two meadows share a chart on seed 0. The atlas avoids scrolling past
// 73 plots before each action, including on the previous map version.
function riftChart() {
  const s = newGame(now, 0);
  expect(s.geography).toBe(6);
  s.level = 18;
  s.gems.balance = 1200;
  s.resources.gold = 1_400_000;
  s.clay = 175;
  Object.assign(s.improvements, { purse: 8, collector: 1, strength: 10, lodging: 6 });
  addChunk(s, chunkId(-52, -21));
  const small = getTile(s, -52, -21)!;
  const large = getTile(s, -52, -25)!;
  expect(small.soil).toBe("smallRift");
  expect(large.soil).toBe("largeRift");
  small.revealed = large.revealed = true;
  s.explored += 2;
  return { s, small, large };
}

async function visitRift(page: Page, y: number) {
  await page.locator("#resources-toggle").tap();
  await page.locator("#land-count").tap();
  await expect(page.locator("#overview")).toBeVisible();
  const frame = atlasFrame(await save(page), false);
  const box = (await page.locator("#game canvas").boundingBox())!;
  const scale = Math.min(box.width - 24, 2 * (box.height - 155)) / frame.span;
  const dx = -52 - frame.x, dy = y - frame.y;
  await page.touchscreen.tap(
    box.x + box.width / 2 + (dx - dy) * scale,
    box.y + box.height / 2 + (dx + dy) * scale / 2,
  );
  await expect(page.locator("#coordinates")).toHaveText("X -52 · Y " + y);
}

test("rift filling unlocks on the 25th rank and spends 1,200 gems just once", { tag: "@qa" }, async ({page}) => {
  const { s, small } = riftChart();
  s.improvements.collector = 0;
  await load(page, s);
  await visitRift(page, small.y);
  await page.setViewportSize(tiny);
  await expect(page.locator("#reclaim-ground")).toBeDisabled();
  await expect(page.locator(".soil-work")).toContainText("Засыпка разломов");
  await expect(page.locator(".soil-work small")).toBeInViewport({ ratio: 1 });
  await page.locator("#improve").tap();
  const study = page.locator("[data-study=riftFill]");
  const buy = study.locator("[data-study-gems=riftFill]");
  await expect(study).toContainText("Засыпка разломов");
  await expect(study).toContainText("24 / 25");
  await expect(buy).toBeDisabled();
  await page.locator("[data-improve=discount]").tap();
  await expect(buy).toBeEnabled();
  await buy.tap();
  await expect(page.locator("#study-confirm")).toContainText("1 200");
  await checkWidth(page, "#modal");
  await page.locator("#study-cancel").tap();
  expect((await save(page)).gems.balance).toBe(1200);
  await buy.tap();
  await page.locator("#study-confirm").tap();
  await expect(study).toContainText("Изучено");
  await expect(study.locator("button")).toBeDisabled();
  await page.locator("#modal-close").tap();
  await expect(page.locator("#reclaim-ground")).toBeEnabled();
  await page.reload();
  await ready(page);
  const after = await save(page);
  expect(after.improvements.riftFill).toBe(1);
  expect(after.resources.gold).toBe(s.resources.gold - 15000);
  expect(after.gems.balance).toBe(0);
});

test("one survey reveals a small rift and both sizes fill once, fit after rotation and survive reload", { tag: "@layout" }, async ({page}) => {
  const { s, small, large } = riftChart();
  s.improvements.riftFill = 1;
  s.resources.gold += 100;
  small.revealed = false;
  getTile(s, small.x, small.y + 1)!.revealed = true;
  small.work = plotWork(small) - 1;
  await load(page, s);
  await visitRift(page, small.y);
  await page.locator('#do-action[data-action="reveal"]').tap();
  const opened = await save(page);
  expect(opened.explored).toBe(s.explored + 1);
  expect(opened.resources.gold).toBe(1_400_000);
  expect(getTile(opened, small.x, small.y)).toMatchObject({ revealed: true, soil: "smallRift" });
  const fill = page.locator("#reclaim-ground");
  for (const [t, title, gold, clay] of [
    [small, "Малый разлом", 200_000, 25],
    [large, "Большой разлом", 1_200_000, 150],
  ] as const) {
    if (t === large) await move(page, 0, large.y - small.y);
    await expect(page.locator("#tile-title")).toContainText(title);
    await expect(page.locator("#tile-image")).toHaveAttribute("data-art", new RegExp("^land-" + t.soil + "-[0-9]+$"));
    await expect(page.locator("[data-plan=farm], [data-plan=forest]")).toHaveCount(0);
    await expect(fill).toContainText("Засыпать");
    const price = gold.toLocaleString("ru-RU");
    await expect(fill.locator(".cost")).toHaveText([price, String(clay)]);
    await expect(fill.locator(".cost").first()).toHaveAttribute("aria-label", "Золото " + price);
    await expect(fill.locator(".cost").last()).toHaveAttribute("aria-label", "Глина " + clay);
    for (const [width, height] of [[320, 568], [455, 292], [500, 292], [770, 313], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await expect(fill).toBeInViewport({ ratio: 1 });
      expect((await fill.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await checkWidth(page, ".soil-work");
      await fill.tap({ trial: true });
    }
    await fill.tap();
    await expect(fill).toHaveCount(0);
    await expect(page.locator("#tile-image")).toHaveAttribute("data-art", "grass0");
    await expect(page.locator("[data-plan=farm]")).toHaveCount(1);
    const paid = await save(page);
    expect([paid.resources.gold, paid.clay]).toEqual(t === small ? [1_200_000, 150] : [0, 0]);
  }
  await page.reload();
  await ready(page);
  const after = await save(page);
  expect([after.resources.gold, after.clay, after.gems.balance]).toEqual([0, 0, 1200]);
  for (const t of [small, large])
    expect(getTile(after, t.x, t.y)).toMatchObject({ biome: "meadow", soil: "filledRift", revealed: true });
});

for (const [missing, gold, clay, message] of [
  ["gold", 1_199_999, 150, "1 золота"],
  ["clay", 1_200_000, 149, "1 глины"],
] as const) {
  test("large rift missing one unit of " + missing + " spends nothing", async ({page}) => {
    const { s, large } = riftChart();
    s.improvements.riftFill = 1;
    s.resources.gold = gold;
    s.clay = clay;
    await load(page, s);
    await visitRift(page, large.y);
    await page.setViewportSize(missing === "gold" ? tiny : { width: 500, height: 292 });
    const fill = page.locator("#reclaim-ground");
    await expect(fill).toBeDisabled();
    await expect(fill).toBeInViewport({ ratio: 1 });
    await expect(fill.locator(".cost.short")).toHaveCount(1);
    const box = (await fill.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.locator("#shortfall span")).toHaveText([message]);
    const after = await save(page);
    expect([after.resources.gold, after.clay]).toEqual([gold, clay]);
    expect(getTile(after, large.x, large.y)?.soil).toBe("largeRift");
  });
}

test("a v4 road and partial survey survive rift migration, unused ground adopts the new terrain", { tag: "@qa" }, async ({page}) => {
  const s = seedValley(now, 0, 4);
  expandSettlements(s);
  startFinds(s);
  addChunk(s, chunkId(-52, -21));
  s.level = 17;
  Object.assign(getTile(s, -52, -21)!, { revealed: true, building: "road" });
  getTile(s, -52, -24)!.revealed = true;
  s.explored += 2;
  getTile(s, -52, -25)!.work = 11;
  const village = s.tiles.find(t => t.building === "village" && t.partOf !== undefined)!;
  const find = s.tiles.find(t => t.find)!;
  await load(page, s);
  await visitRift(page, -21);
  await expect(page.locator("#tile-title")).toContainText(/дорога/i);
  await expect(page.locator("#reclaim-ground")).toHaveCount(0);
  await page.locator("#improve").tap();
  await expect(page.locator("[data-study=riftFill]")).toContainText("С уровня 18");
  await expect(page.locator("[data-study-gems=riftFill]")).toBeDisabled();
  await page.reload();
  await ready(page);
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).geography, SAVE_KEY)).toBe(5);
  const after = await save(page);
  expect(after.geography).toBe(5);
  expect(after.explored).toBe(s.explored);
  expect(after.resources).toEqual(s.resources);
  expect(getTile(after, -52, -21)).toMatchObject({ building: "road", revealed: true });
  expect(getTile(after, -52, -25)).toMatchObject({ work: 11, revealed: false });
  expect(getTile(after, -52, -25)?.soil).toBeUndefined();
  expect(getTile(after, -54, -17)?.soil).toBe("smallRift");
  expect(getTile(after, village.x, village.y)).toMatchObject(village);
  expect(getTile(after, find.x, find.y)?.find).toBe(find.find);
});

test("gardeners fill a rift while planting only after opt-in and one combined payment", async ({page}) => {
  const { s, small } = riftChart();
  s.level = 23;
  s.improvements.gardening = 1;
  s.improvements.riftFill = 1;
  s.resources.gold = 200_700;
  s.clay = 25;
  await load(page, s);
  await visitRift(page, small.y);
  await useMapShortcut(page, "forest", "tap");
  await page.locator("[data-plant='1']").tap();
  const plant = page.locator("#do-action");
  await expect(plant).toBeDisabled();
  await expect(page.locator(".inspector")).toContainText("засыпку при посадке");
  await page.locator("#settings").tap();
  const setting = page.locator("#fill-rifts-planting");
  await expect(setting).not.toBeChecked();
  await setting.check();
  await page.locator("#modal-close").tap();
  await page.reload();
  await ready(page);
  await visitRift(page, small.y);
  await page.locator("#settings").tap();
  await expect(setting).toBeChecked();
  await page.locator("[data-tool=forest]").tap();
  await page.locator("[data-plant='1']").tap();
  await expect(plant).toBeEnabled();
  await expect(page.locator("#tile-action .build-cost .cost")).toHaveText(["200 700", "25"]);
  const before = await save(page);
  expect([before.resources.gold, before.clay]).toEqual([200_700, 25]);
  await plant.tap();
  await page.reload();
  await ready(page);
  const after = await save(page);
  expect([after.resources.gold, after.clay, after.gems.balance]).toEqual([0, 0, 1200]);
  expect(getTile(after, small.x, small.y)).toMatchObject({ terrain: "forest", soil: "filledRift" });
});

test("individual workshop prices and single confirmation for each gain on a small phone", async ({page}) => {
  const s=demoGrowth(20);
  await page.setViewportSize(tiny);
  await load(page,s);
  await move(page,0,-4);
  for (const [dx,price,balance] of [[0,25,75],[-3,35,40]]) {
    await move(page,dx,0);
    await expect(page.locator("#workshop")).toContainText(String(price));
    await checkWidth(page,".inspector");
    await page.locator("#workshop").tap();
    await expect(page.locator("#workshop-confirm")).toContainText(String(price));
    await checkWidth(page, "#modal");
    await page.locator("#workshop-confirm").tap();
    await expect(page.locator("#workshop")).toHaveCount(0);
    const after = await save(page);
    expect(after.gems.balance).toBe(balance);
    expect(getTile(after,dx,-4)?.tier).toBe(2);
  }
});

test("stone can be bought beyond capacity once, and a shortfall then opens the shop", async ({page})=>{
  const s=demoGrowth(12);
  s.gems.balance=220;
  s.materials.stone=1999;
  await page.setViewportSize(tiny);
  await load(page,s);
  await page.locator("#shop").tap();
  await page.locator("[data-treasury=market]").tap();
  const button=page.locator("[data-order=stone]");
  await expect(button).toContainText("220");
  await button.tap();
  await expect(page.locator(".gem-confirm")).toContainText("Весь камень");
  await checkWidth(page, "#modal");
  await page.locator("#confirm-order").tap();
  const after=await save(page);
  expect(after.gems.balance).toBe(0);
  expect(after.materials.stone).toBeGreaterThan(2000);
  await button.tap();
  await expect(page.locator("[data-treasury=shop]")).toHaveAttribute("aria-pressed", "true");
  expect((await save(page)).materials.stone).toBe(after.materials.stone);
});
