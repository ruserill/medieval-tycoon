import { test, expect, type Page } from "@playwright/test";
import { getTile, newGame, startingTerrain } from "../src/game";
import { SAVE_KEY, serialize } from "../src/save";

const now = Date.parse("2026-01-01T12:00:00Z");
async function show(page: Page, route = "") {
  await page.goto("/" + route);
  await expect(page.locator("#tile-image")).toHaveAttribute(
    "src",
    /^data:image/,
    { timeout: 15000 },
  );
  await page.evaluate(() => document.fonts.ready);
}
const rows = async (page: Page) =>
  page
    .locator("#resources-list button[data-resource]:visible")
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

test("the first 25 studies plus a preview of level 12 fit phones and desktops, with shared gold and gem ranks", async ({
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
  await expect(page.locator("[data-study]")).toHaveCount(26);
  await expect(page.locator("[data-improve=stoneStorage]")).toBeDisabled();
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
  unlocked.resources.gold = 5_149_852;
  await page.addInitScript(
    ([k, raw]) => localStorage.setItem(k, raw),
    [SAVE_KEY, serialize(unlocked)],
  );
  await show(page);
  const initial = await save(page);
  await expect(page.locator("#gems-card")).toBeVisible();
  await expect(page.locator("#gold-card")).toBeVisible();
  await expect(page.locator("#gold")).toHaveText("5 149 852");
  await expect(page.locator("#gold-income")).toBeVisible();
  await expect(page.locator("#supply-heading")).toBeHidden();
  await expect(page.locator("#food-warning")).toBeHidden();
  await expect(page.locator("#gift-ready")).toBeHidden();
  await toggle(page).focus();
  await page.keyboard.press("ArrowDown");
  await expect(toggle(page)).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("button.population")).toBeFocused();
  expect(await rows(page)).toEqual(["population", "strength", "lands"]);
  await expect(list(page).locator("#income-boost")).toBeHidden();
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
  await page.locator("#gold-card").click();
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

test("level 11 persists and unlocks the first task of the second chapter", async ({
  page,
}) => {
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
  await expect(page.locator("#upgrade")).toHaveText("Повысить до ур. 12");
  await page.locator("#upgrade").click();
  await page.locator("#level-ok").click();
  await expect(page.locator("#tile-kicker")).toContainText("УРОВЕНЬ 12");
});

test("the release ends at level 23, without offering level 24 on the phone or desktop", async ({page}) => {
  await show(page, "?demo=levels&level=24");
  await expect(page.locator("#tile-kicker")).toContainText("УРОВЕНЬ 23");
  // A tour starts on its navigation shortcuts. Collect once to open
  // the same journal that the player sees in a live campaign.
  await page.locator("#do-action").click();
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
    await expect(page.locator("#quest-count")).toHaveText("23 / 23");
    await expect(page.locator("#level-dots .filled")).toHaveCount(12);
    await expect(page.locator("#level-dots i:not(.filled)")).toHaveCount(0);
    await expect(page.locator("#upgrade")).toHaveCount(0);
    await expect(page.locator("#quest-content")).not.toContainText("24");
    await page.setViewportSize({ width: 320, height: 568 });
    const finished = page.locator("#quest-content .completed");
    await expect(finished).toBeVisible();
    await expect(finished).toContainText("Уровень 23 из 23");
    expect(
      await finished.evaluate(
        (el) => el.scrollWidth <= el.clientWidth && el.clientHeight < 30,
      ),
    ).toBe(true);

});

test("growth demo shows the first stone cost in the quarry, storehouse and ledger", async ({
  page,
}) => {
  await show(page, "?demo=levels&level=13");
  await drawer(page);
  await expect(page.locator("#stone")).toHaveText("3 000");
  await expect(page.locator("#stone-rate")).toHaveText("+10 / 9 сек");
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
  await expect(page.locator("#quest-count")).toHaveText("14 / 23");
  await expect(page.locator(".chapter-head h2")).toHaveText("Каменный тракт");
  await expect(page.locator(".chapter-task")).toContainText("15%");
  await drawer(page);
  await expect(page.locator("#stone")).toHaveText("0");
  await expect(page.locator("#gems-card")).toBeVisible();
});

test("a paid forest tier needs confirmation and raises gold but preserves sawmill yield", async ({
  page,
}) => {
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
  await expect(page.locator("#grow-forest")).toHaveCount(0);
  await expect(page.locator("#tile-detail")).not.toContainText("51");
  await expect(page.locator("#tile-kicker")).toContainText("2 / 2");

});

test("stock and currency controls line up without clipping on small phones and wide screens", { tag: "@layout" }, async ({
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
  const boost = list(page).locator("button#income-boost");
  await expect(boost).toBeVisible();
  await expect(boost).not.toHaveAttribute("data-resource");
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
    "smoke",
    "heat",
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
    [500, 292],
    [536, 680],
    [568, 320],
    [760, 400],
    [768, 1024],
    [770, 313],
    [844, 390],
    [1080, 720],
    [1280, 720],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await boost.scrollIntoViewIfNeeded();
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const el = (q: string) => document.querySelector<HTMLElement>(q)!;
            const controls = [
              ".topbar .brand",
              "#gems-card",
              "#gold-card",
              "#charge-action",
              "#gold-income",
              "#resources-toggle",
              "#climate-overview [data-climate=smoke]",
              "#climate-overview [data-climate=heat]",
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
            if (box.bottom + 6 > el(".bottom-bar").getBoundingClientRect().top)
              problems.push("panel touches navigation");
            const lines = Array.from(
              panel.querySelectorAll<HTMLButtonElement>("button[data-resource]:not([hidden])"),
            ).filter(line => line.offsetWidth);
            const center = (box: DOMRect) => box.left + box.width / 2;
            const base = center(lines[0].querySelector("img")!.getBoundingClientRect());
            for (const line of lines) {
              // The two climate rows use a chevron in the same icon column.
              const img = line.querySelector(":scope > img, :scope > b")!.getBoundingClientRect();
              const label = line
                .querySelector(".goods-name")!
                .getBoundingClientRect();
              const amount = line.children[1].getBoundingClientRect();
              if (
                Math.abs(center(img) - base) > 0.5 ||
                amount.right > img.left ||
                label.right > amount.left ||
                line.scrollWidth > line.clientWidth + 1
              )
                problems.push(line.dataset.resource!);
            }
            const boost = el("#income-boost");
            const button = boost.getBoundingClientRect();
            const hit = document.elementFromPoint(center(button), button.top + button.height / 2);
            if (
              button.top < el('[data-resource="clay"]').getBoundingClientRect().bottom ||
              button.bottom > el("#climate-summary").getBoundingClientRect().top ||
              button.top < box.top || button.bottom > box.bottom ||
              button.left < box.left || button.right > box.right ||
              !boost.contains(hit)
            ) problems.push("income boost position");
            for (const part of [boost, ...boost.querySelectorAll<HTMLElement>("*")]) {
              const rect = part.getBoundingClientRect();
              if (!rect.width) continue;
              if (
                rect.left < button.left || rect.right > button.right ||
                rect.top < button.top || rect.bottom > button.bottom ||
                (part.clientWidth && part.scrollWidth > part.clientWidth + 1)
              ) problems.push("income boost clipping " + part.className);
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

test("a new seed survives reload and an empty granary never triggers a production warning", async ({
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
  await expect(page.locator("#food-warning")).toHaveCount(0);
  await drawer(page);
  await expect(page.locator("#food-effect")).toHaveCount(0);
  expect(await rows(page)).toEqual(["food", "population", "strength", "lands"]);
  await page.locator("#settings").click();
  await expect(list(page)).toBeHidden();
  await expect(page.locator(".map-edition")).toContainText(
    "Новая карта · Долина 100",
  );
  await page.reload();
  await expect(page.locator("#food-warning")).toHaveCount(0);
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
  await page.locator("#settings").click();
  await page.locator("#help").click();
  await expect(page.locator("dialog .help-title h2")).toHaveText("Как играть");
  await expect(page.locator("#modal-close")).toBeVisible();
  await expect(page.locator("#modal")).not.toHaveAttribute(
    "aria-labelledby",
    "level-title",
  );
  await page.locator("#modal-close").click();
  expect(await save(page)).toBe("untouched");
});
