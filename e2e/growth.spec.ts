import { test, expect, type Page } from "@playwright/test";
import { getTile, newGame, startingTerrain } from "../src/game";
import { SAVE_KEY, serialize } from "../src/save";

const now = Date.parse("2026-01-01T12:00:00Z");
async function show(page: Page, route = "") {
  await page.goto("/" + route);
  await expect(page.locator("#tile-image")).toHaveAttribute(
    "src",
    /^data:image/,
  );
  await page.evaluate(() => document.fonts.ready);
}
const rows = async (page: Page) =>
  page
    .locator("#resources-list button:visible")
    .evaluateAll((buttons) =>
      buttons.map((b) => b.getAttribute("data-resource")),
    );
const list = (page: Page) => page.locator("#resources-list");
const toggle = (page: Page) => page.locator("#resources-toggle");
const drawer = async (page: Page) => {
  await toggle(page).click();
  await expect(list(page)).toBeVisible();
};
const save = (page: Page) =>
  page.evaluate((key) => localStorage.getItem(key), SAVE_KEY);

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(now));
});

test("the 25 studies fit a phone and a desktop, and both currencies purchase the same rank", async ({
  page,
}) => {
  const s = newGame(now, 7);
  s.level = 11;
  s.resources.gold = 800000;
  s.gems.balance = 1000;
  await page.addInitScript(
    ([k, raw]) => {
      if (!localStorage.getItem(k)) localStorage.setItem(k, raw);
    },
    [SAVE_KEY, serialize(s)],
  );
  await show(page);
  await page.locator("[data-tool=improve]").click();
  const modal = page.locator("#modal"),
    study = page.locator("[data-study=discount]");
  const gems = study.locator("[data-study-gems=discount]");
  await expect(page.locator("[data-study]")).toHaveCount(25);
  await expect(modal).not.toContainText("Пропуски");
  await expect(modal).not.toContainText("Единая подать");
  await expect(page.locator("[data-study-gems=masterStrength]")).toHaveCount(0);
  for (const [width, height] of [
    [1440, 900],
    [510, 812],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    await study.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await expect(study).toBeInViewport();
    const clipped = await modal.evaluate((d) =>
      [
        ...d.querySelectorAll<HTMLElement>(
          "[data-study],.study-row button, .study-row strong, .study-row .cost,.study-gems",
        ),
      ]
        .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
        .map((el) => el.innerText.slice(0, 35)),
    );
    expect(clipped).toEqual([]);
    expect(
      await modal.evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
    ).toBe(true);
    await page.screenshot({ path: "test-results/research-" + width + ".png" });
  }
  await expect(gems).toContainText("150");
  await gems.click();
  await expect(page.locator("#study-confirm")).toContainText("150");
  await expect(page.locator("#study-cancel")).toBeFocused();
  await page.screenshot({ path: "test-results/research-confirm-320.png" });
  await page.locator("#study-cancel").click();
  await expect(gems).toBeInViewport();
  expect(JSON.parse((await save(page))!).gems.balance).toBe(1000);
  await gems.click();
  await page.locator("#study-confirm").click();
  await expect(gems).toContainText("180");
  await expect(study).toContainText("1 / 5");
  const bought = JSON.parse((await save(page))!);
  expect(bought.gems.balance).toBe(850);
  expect(bought.resources.gold).toBe(800000);
  await study.locator("[data-improve=discount]").click();
  await expect(study).toContainText("2 / 5");
  expect(JSON.parse((await save(page))!).resources.gold).toBe(777500);
  await page.locator("[data-study-gems=cellar]").click();
  await page.locator("#study-confirm").click();
  await expect(page.locator("[data-study=cellar]")).toContainText("Изучено");
  await page.reload();
  await expect(page.locator("#tile-image")).toHaveAttribute(
    "src",
    /^data:image/,
  );
  const after = JSON.parse((await save(page))!);
  expect(after.improvements).toMatchObject({ discount: 2, cellar: 1 });
  expect(after.gems.balance).toBe(150);
});

test("currency badges stay outside the stock list, which supports the keyboard and never spends a resource", async ({
  page,
}) => {
  const unlocked = newGame(now, 7);
  unlocked.level = 3;
  await page.addInitScript(
    ([k, raw]) => localStorage.setItem(k, raw),
    [SAVE_KEY, serialize(unlocked)],
  );
  await show(page);
  const initial = await save(page);
  await expect(page.locator("#gems-card")).toBeVisible();
  await expect(page.locator("button.gold")).toBeVisible();
  await expect(page.locator("#supply-heading")).toBeHidden();
  await expect(page.locator("#food-warning")).toBeHidden();
  await expect(page.locator("#gift-ready")).toBeHidden();
  await toggle(page).focus();
  await page.keyboard.press("ArrowDown");
  await expect(toggle(page)).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("button.population")).toBeFocused();
  expect(await rows(page)).toEqual(["population", "strength", "lands"]);
  await page.keyboard.press("End");
  await expect(page.locator("#land-count")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(toggle(page)).toBeFocused();
  await expect(list(page)).toBeHidden();
  await drawer(page);
  await page.locator("#gems-card").click();
  await expect(list(page)).toBeHidden();
  await expect(page.locator("#gem-balance")).toHaveText("10");
  await page.locator("#modal-close").click();
  await drawer(page);
  await page.locator("button.gold").click();
  await expect(list(page)).toBeHidden();
  await expect(page.locator("#modal-body")).toContainText("Золото");
  expect(await save(page)).toBe(initial);
});

test("the art tour shows both courtyards changing at every early level, with farm and mill unlocks, and never changes the save", async ({
  page,
}) => {
  // Swapping all 22 town textures in sequence also runs on software WebGL.
  test.setTimeout(240000);
  await show(page);
  const initial = await save(page);
  await show(page, "?demo=art&level=1");
  const picture = page.locator("#tile-image");
  const seen = new Set<string>();
  for (const [spot, kind] of [
    ["0", "manor"],
    ["1", "village"],
  ]) {
    await page.locator("[data-spot='" + spot + "']").click();
    for (let i = 0; i < 11; i++) {
      const n = kind === "manor" ? i + 1 : 11 - i;
      if (i > 0)
        await page
          .locator(kind === "manor" ? "#art-next" : "#art-back")
          .click();
      await expect(picture).toHaveAttribute(
        "data-composite",
        new RegExp("^town-yard-town-" + kind + "-" + n + "-"),
      );
      const url = await picture.getAttribute("src");
      expect(seen.has(url!)).toBe(false);
      seen.add(url!);
      if (kind === "manor" && [5, 6, 7, 8, 11].includes(n)) {
        await drawer(page);
        expect(await rows(page)).toEqual([
          ...(n >= 6 ? ["food"] : []),
          ...(n >= 8 ? ["wood"] : []),
          "clay",
          "population",
          "strength",
          "lands",
        ]);
        await page.keyboard.press("Escape");
      }
    }
  }
  expect(seen.size).toBe(22);
  await page.locator("#art-iso").click();
  await expect(picture).toHaveAttribute("data-art", /^town-iso-village-1/);
  await expect(picture).not.toHaveAttribute("data-composite", /.+/);
  await page.locator("#art-yard").click();
  await expect(picture).toHaveAttribute(
    "data-composite",
    /^town-yard-town-village-1/,
  );
  expect(await save(page)).toBe(initial);
});

test("the level 11 promotion persists and only development offers level 12", async ({
  page,
}, testInfo) => {
  // This fixture opens a whole square in one step, bypassing page collection.
  const s = startingTerrain(now, 7);
  s.level = 10;
  for (const t of s.tiles)
    if (Math.max(Math.abs(t.x), Math.abs(t.y)) <= 6) t.revealed = true;
  s.explored = s.tiles.filter((t) => t.revealed).length;
  s.resources = { gold: 500000, food: 2000, wood: 1000 };
  await page.addInitScript(
    ([k, raw]) => {
      if (!localStorage.getItem(k)) localStorage.setItem(k, raw);
    },
    [SAVE_KEY, serialize(s)],
  );
  await show(page);
  await expect(page.locator(".journal")).toBeHidden();
  await page.keyboard.press("Space");
  await expect(page.locator("#upgrade")).toContainText("Уровень 11");
  await page.locator("#upgrade").click();
  await expect(page.locator(".level-features")).toContainText("Густой лес");
  await expect(page.locator(".level-studies")).toContainText("Ледник");
  await page.locator("#level-ok").click();
  await expect(page.locator("#tile-kicker")).toContainText("УРОВЕНЬ 11");
  await page.reload();
  await expect(page.locator("#modal")).toBeHidden();
  await expect(page.locator("#tile-kicker")).toContainText("УРОВЕНЬ 11");
  const current = JSON.parse((await save(page))!);
  expect(current.level).toBe(11);
  expect(current.resources).toEqual({ gold: 405140, food: 1200, wood: 750 });
  await expect(page.locator(".journal")).toBeHidden();
  await page.keyboard.press("Space");
  if (testInfo.config.metadata.production) {
    for (const width of [1440,1600]) {
      await page.setViewportSize({width,height:900});
      const heading = page.locator("#quest-content .quest-heading");
      await expect(heading).toHaveText("Глава пройдена");
      expect(await heading.evaluate(h=>{
        const mid=(el:Element)=>{const b=el.getBoundingClientRect();return b.top+b.height/2};
        const icon=h.querySelector(".quest-symbol")!;
        const text=h.lastElementChild!;
        const section=h.closest(".quest-card")!;
        return Math.abs(mid(icon)-mid(text))<1 && h.scrollWidth<=h.clientWidth && section.scrollWidth<=section.clientWidth;
      })).toBe(true);
    }
    await expect(page.locator("#quest-count")).toHaveText("11 / 11");
    await expect(page.locator("#level-dots .filled")).toHaveCount(11);
    await expect(page.locator("#level-dots i:not(.filled)")).toHaveCount(0);
    await expect(page.locator("#upgrade")).toHaveCount(0);
    await expect(page.locator("#quest-content")).not.toContainText("12");
    await page.setViewportSize({ width: 320, height: 568 });
    const finished = page.locator("#quest-content .completed");
    await expect(finished).toBeVisible();
    await expect(finished).toContainText("Уровень 11 из 11");
    expect(
      await finished.evaluate(
        (el) => el.scrollWidth <= el.clientWidth && el.clientHeight < 30,
      ),
    ).toBe(true);
    await page.keyboard.press("Space");
    const paid = JSON.parse((await save(page))!);
    expect(paid.resources.gold).toBe(current.resources.gold + 2 * 150);
    expect(paid.level).toBe(11);
  } else {
    await expect(page.locator("#upgrade")).toHaveText("Повысить до ур. 12");
    await page.locator("#upgrade").click();
    await page.locator("#level-ok").click();
    await expect(page.locator("#tile-kicker")).toContainText("УРОВЕНЬ 12");
  }
});

test("growth demo respects the release limit or shows the first stone cost in the quarry, storehouse and ledger", async ({
  page,
}, testInfo) => {
  await show(page, "?demo=levels&level=13");
  if (testInfo.config.metadata.production) {
    await expect(page.locator("#tile-kicker")).toContainText("УРОВЕНЬ 11");
    await expect(page.locator("#upgrade")).toHaveCount(0);
    await drawer(page);
    await expect(page.locator("button.stone")).toBeHidden();
    await page.keyboard.press("Escape");
    await page.locator("[data-spot='1']").click();
    await page.locator("#village-upgrade").click();
    await expect(page.locator("#tile-kicker")).toContainText("УРОВЕНЬ 11");
    await expect(page.locator("#tile-detail")).toContainText(
      "Высший уровень главы",
    );
    await expect(page.locator("#specialty")).toBeVisible();
    await page.locator("#do-action").click();
    await expect(
      page.locator("#village-progress, #village-upgrade"),
    ).toHaveCount(0);
    return;
  }
  await drawer(page);
  await expect(page.locator("#stone")).toHaveText("3 000");
  await expect(page.locator("#stone-rate")).toHaveText("+11 / 9 сек");
  await expect(page.locator("button.iron")).toBeHidden();
  await page.locator("button.stone").click();
  await expect(page.locator("#modal-body")).toContainText("Запаса хватает");
  await page.locator("#modal-body [data-stock]").click();
  await expect(page.locator(".stock-row")).toHaveCount(1);
  await page.locator("[data-workplace=quarry]").click();
  await expect(page.locator("#tile-title")).toHaveText("Каменоломня");
  await page.keyboard.press("0");
  await page.locator("#do-action").click();
  await page.locator("[data-ledger=manor]").click();
  await expect(
    page.locator(".ledger-line").filter({ hasText: "Камень" }),
  ).toContainText("3 000 / 3 000");
  await page.locator("#modal-close").click();
  await page.locator("#upgrade").click();
  await page.locator("#level-ok").click();
  await expect(page.locator(".chapter-head h2")).toHaveText("14 → 15");
  await drawer(page);
  await expect(page.locator("#stone")).toHaveText("0");
  await expect(page.locator("#gems-card")).toBeVisible();
});

test("a paid forest tier needs confirmation and raises gold but preserves sawmill yield", async ({
  page,
}, testInfo) => {
  await show(page, "?demo=forests");
  const income = page.locator(".forest-yield");
  const preview = page.locator("#tile-image");
  const stages = page.locator(".forest-stages");
  const current = await preview.getAttribute("src");
  await expect(page.locator("#tile-title")).toHaveText("Малый лес");
  await expect(income).toContainText("+1 золота");
  const timber = await page.locator("#wood-rate").textContent();
  await page.locator("#grow-forest").click();
  await expect(stages.locator("figcaption")).toHaveText([
    "1 дерево",
    "3 дерева",
  ]);
  await expect(stages.locator("img").first()).toHaveAttribute("src", current!);
  const upcoming = await stages.locator("img").last().getAttribute("src");
  expect(upcoming).not.toBe(current);
  await expect(page.locator(".forest-rates")).toContainText("+1 → +2");
  await page.locator("#forest-cancel").click();
  await expect(preview).toHaveAttribute("src", current!);
  await expect(income).toContainText("+1 золота");
  await page.locator("#grow-forest").click();
  await page.locator("#forest-confirm").click();
  await expect(page.locator("#tile-title")).toHaveText("Густой лес");
  await expect(preview).toHaveAttribute("src", upcoming!);
  await expect(income).toContainText("+2 золота");
  await expect(page.locator("#wood-rate")).toHaveText(timber!);
  if (testInfo.config.metadata.production) {
    await expect(page.locator("#grow-forest")).toHaveCount(0);
    await expect(page.locator("#tile-detail")).not.toContainText("51");
    await expect(page.locator("#tile-kicker")).toContainText("2 / 2");
    return;
  }
  await page.locator("#grow-forest").click();
  await expect(stages.locator("figcaption")).toHaveText([
    "3 дерева",
    "5 деревьев",
  ]);
  await page.locator("#forest-confirm").click();
  await page.locator("#grow-forest").click();
  await expect(stages.locator("figcaption")).toHaveText([
    "5 деревьев",
    "Сплошная чаща",
  ]);
  await page.locator("#forest-confirm").click();
  await expect(page.locator("#gems")).toHaveText("90");
  await expect(page.locator("#tile-title")).toHaveText("Заповедный лес");
  await page.locator("#grow-forest").click();
  await expect(stages.locator("figcaption")).toHaveText([
    "Сплошная чаща",
    "Тёмная крона",
  ]);
  await page.locator("#forest-confirm").click();
  await expect(page.locator("#tile-title")).toHaveText("Древний лес");
  await expect(page.locator("#grow-forest")).toHaveCount(0);
  await expect(page.locator("#gems")).toHaveText("80");
});

test("stock and currency controls line up without clipping on small phones and wide screens", async ({
  page,
}) => {
  test.setTimeout(90000);
  const s = newGame(now, 7);
  s.level = 249;
  s.resources.gold = 80430000000000;
  s.resources.food = 13800000000;
  s.resources.wood = 5520000000;
  s.improvements.earthworks = 1;
  s.clay = 14;
  s.gems.balance = 12345;
  for (const id of Object.keys(s.materials) as (keyof typeof s.materials)[])
    s.materials[id] = 122_345_600_000;
  await page.addInitScript(
    ([k, raw]) => localStorage.setItem(k, raw),
    [SAVE_KEY, serialize(s)],
  );
  await show(page);
  await expect(page.locator("#tile-kicker")).toContainText("УРОВЕНЬ 249");
  await expect(page.locator("#upgrade")).toHaveCount(0);
  await drawer(page);
  expect(await rows(page)).toEqual([
    "food",
    "wood",
    "stone",
    "iron",
    "brick",
    "resin",
    "copper",
    "sand",
    "glass",
    "clay",
    "population",
    "strength",
    "lands",
  ]);
  await expect(
    list(page).locator('[data-resource="iron"] .goods-name'),
  ).toHaveText("Железо");
  for (const [width, height] of [
    [320, 568],
    [359, 672],
    [360, 740],
    [375, 667],
    [390, 844],
    [455, 760],
    [536, 680],
    [760, 400],
    [768, 1024],
    [1080, 720],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const el = (q: string) => document.querySelector<HTMLElement>(q)!;
            const controls = [
              ".topbar .brand",
              "#gems-card",
              "button.gold",
              "#quick-strength",
              "#resources-toggle",
              "#help",
            ]
              .map(el)
              .filter((e) => e.clientWidth > 0);
            const problems: string[] = [];
            const boxes = controls.map((e) => e.getBoundingClientRect());
            controls.forEach((e, i) => {
              const r = boxes[i];
              if (
                r.left < 0 ||
                r.right > innerWidth ||
                e.scrollWidth > e.clientWidth + 1
              )
                problems.push("width " + (e.id || e.className));
              if (i && boxes[i - 1].right > r.left)
                problems.push("overlap " + (e.id || e.className));
              if (
                Math.abs(
                  r.y + r.height / 2 - (boxes[0].y + boxes[0].height / 2),
                ) > 1
              )
                problems.push("baseline " + e.id);
            });
            const panel = el("#resources-list"),
              box = panel.getBoundingClientRect();
            if (
              box.left < 0 ||
              box.right > innerWidth ||
              box.bottom > innerHeight ||
              panel.scrollWidth > panel.clientWidth + 1
            )
              problems.push("panel");
            const lines = Array.from(
              panel.querySelectorAll<HTMLButtonElement>("button:not([hidden])"),
            );
            const base = lines[0]
              .querySelector("img")!
              .getBoundingClientRect().left;
            for (const line of lines) {
              const img = line.querySelector("img")!.getBoundingClientRect();
              const label = line
                .querySelector(".goods-name")!
                .getBoundingClientRect();
              const amount = line.children[1].getBoundingClientRect();
              if (
                Math.abs(img.left - base) > 0.5 ||
                amount.right > img.left ||
                label.right > amount.left ||
                line.scrollWidth > line.clientWidth + 1
              )
                problems.push(line.dataset.resource!);
            }
            return problems;
          }),
        { message: "Viewport " + width + " × " + height },
      )
      .toEqual([]);
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await page.locator("#strength-card").click({ timeout: 5000 });
  await expect(page.locator("#modal-body")).toContainText("Сила клика");
});

test("a new seed survives reload and a poor harvest highlights the dropdown only when food is in use", async ({
  page,
}) => {
  const s = newGame(now, 100);
  s.level = 7;
  getTile(s, 0, 0)!.taps = 40;
  await page.addInitScript(
    ([k, raw]) => {
      if (!localStorage.getItem(k)) localStorage.setItem(k, raw);
    },
    [SAVE_KEY, serialize(s)],
  );
  await show(page);
  await expect(page.locator("#food-warning")).toBeVisible();
  await drawer(page);
  await expect(page.locator("#food-effect")).toHaveText("−10%");
  expect(await rows(page)).toEqual(["food", "population", "strength", "lands"]);
  await page.locator("#settings").click();
  await expect(list(page)).toBeHidden();
  await expect(page.locator(".map-edition")).toContainText(
    "Новая карта · Долина 100",
  );
  await page.reload();
  await expect(page.locator("#food-warning")).toBeVisible();
  expect(JSON.parse((await save(page))!).worldSeed).toBe(100);
});

test("the level-up preview fits a narrow phone, shows real art and leaves the active save intact", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(
    (k) => localStorage.setItem(k, "untouched"),
    SAVE_KEY,
  );
  await show(page, "?demo=promotion&level=8");
  const dialog = page.getByRole("dialog", { name: "Крепость" });
  await expect(dialog).toBeVisible();
  const ok = dialog.getByRole("button", { name: "ОК" });
  await expect(ok).toBeInViewport({ ratio: 1 });
  await expect(dialog.locator(".level-buildings li")).toHaveCount(2);
  await expect(dialog.locator(".level-buildings")).toContainText("250 золота");
  await expect(dialog.locator(".level-studies li")).toHaveCount(3);
  await expect(dialog.locator(".level-studies")).toContainText("Поленницы");
  await expect
    .poll(() =>
      dialog
        .locator("img")
        .evaluateAll((els) =>
          els.every((i) => (i as HTMLImageElement).naturalWidth > 0),
        ),
    )
    .toBe(true);
  await dialog.locator(".level-studies li").last().scrollIntoViewIfNeeded();
  await expect(ok).toBeInViewport({ ratio: 1 });
  expect(
    await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
  ).toBeTruthy();
  await ok.click();
  await expect(page.locator("#modal")).toBeHidden();
  await page.locator("#help").click();
  await expect(page.locator("#modal-close")).toBeVisible();
  await expect(page.locator("#modal")).not.toHaveAttribute(
    "aria-labelledby",
    "level-title",
  );
  await page.locator("#modal-close").click();
  expect(await save(page)).toBe("untouched");
});
