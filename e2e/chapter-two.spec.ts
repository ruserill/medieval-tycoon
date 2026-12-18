import { expect, test, type Page } from "@playwright/test";
import { demoGrowth } from "../src/demo";
import { build, getTile, newGame, soilAt, stats, type State } from "../src/game";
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

test("a tall forest card and the stone road guide leave every map tool accessible", async ({ page }) => {
  const s = newGame(now, 0);
  s.level = 12;
  Object.assign(getTile(s, 1, 0)!, { terrain: "forest", revealed: true });
  s.explored++;
  await load(page, s);
  await move(page, 1, 0);
  await expect(page.locator("#tile-title")).toContainText("лес");
  for (const routing of [false, true]) {
    if (routing) {
      await page.locator('[data-tool="road"]').tap();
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
        return [...document.querySelectorAll<HTMLElement>(".map-tools button")]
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
  const s = newGame(now, 0);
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
  await expect(page.locator("[data-plan=farm], [data-plan=forest]")).toHaveCount(0);
  await expect(page.locator("#reclaim-ground")).toContainText("24 000");
  await page.locator("#reclaim-ground").tap();
  await expect(page.locator("#reclaim-ground")).toHaveCount(0);
  await expect(page.locator("[data-plan=farm]")).toHaveCount(1);
  await page.reload();
  await ready(page);
  const after = await save(page);
  expect(after.resources.gold).toBe(66000);
  expect(soilAt(getTile(after, -8, 13)!)).toBeUndefined();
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

test("second chapter studies fit at 320px and store the shared gold rank, with rifts hidden", async ({page}) => {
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
