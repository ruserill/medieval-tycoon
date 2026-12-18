import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { demoGrowth, demoValley } from "../src/demo";
import { newGame, getTile, type State, advance } from "../src/game";
import { serialize, SAVE_KEY } from "../src/save";

const now = Date.UTC(2026, 1, 1, 9);
const portrait = { width: 390, height: 844 };
const landscape = { width: 770, height: 313 };
test.use({ viewport: portrait, hasTouch: true });

async function open(page: Page, initial: State, elapsed = 0) {
  initial.lastSaved = now - elapsed * 1000;
  initial.tickMs = 0;
  await page.clock.setFixedTime(now);
  await page.addInitScript(
    ([key, value]) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, value);
    },
    [SAVE_KEY, serialize(initial)],
  );
  await page.goto("/");
  await expect(page.locator("#tile-image")).toHaveAttribute(
    "src",
    /^data:image/,
    { timeout: 15000 },
  );
  await page.evaluate(() => document.fonts.ready);
}
const saved = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), SAVE_KEY);

async function choose(page: Page, x: number, y: number) {
  await page.locator("#game").focus();
  await page.keyboard.press("0");
  for (let n = 0; n < Math.abs(x); n++)
    await page.keyboard.press(x > 0 ? "ArrowRight" : "ArrowLeft");
  for (let n = 0; n < Math.abs(y); n++)
    await page.keyboard.press(y > 0 ? "ArrowDown" : "ArrowUp");
  await expect(page.locator("#coordinates")).toHaveText(`X ${x} · Y ${y}`);
}

test("a second offshore cell cannot spend gold, charges or old progress with Space", async ({ page }) => {
  const s = newGame(now, 7);
  s.level = 11;
  s.resources.gold = 254000;
  for (const y of [15, 16]) {
    const t = getTile(s, 1, y)!;
    t.revealed = true;
    s.explored++;
  }
  getTile(s, 1, 17)!.work = 3;
  await open(page, s);
  await choose(page, 1, 17);
  await expect(page.locator("#tile-action")).toContainText("Без порта");
  await expect(page.locator("#do-action")).not.toBeVisible();
  const before = await saved(page);
  for (let n = 0; n < 3; n++) await page.keyboard.press("Space");
  await page.reload();
  await expect(page.locator("#gold")).not.toBeEmpty();
  const after = await saved(page);
  expect(after.resources).toEqual(before.resources);
  expect(after.gems.charges).toBe(before.gems.charges);
  expect(after.explored).toBe(s.explored);
  expect(after.tiles).toContainEqual(
    expect.objectContaining({ x: 1, y: 17, work: 3, revealed: false }),
  );
});

async function background(page: Page, hidden: boolean) {
  await page.evaluate((hidden) => {
    Object.defineProperty(document, "hidden", {
      value: hidden,
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(
      new PageTransitionEvent(hidden ? "pagehide" : "pageshow", {
        persisted: true,
      }),
    );
  }, hidden);
}

test("a cold return shows actual and capped time, and neither dismissal nor reload pays twice", async ({
  page,
}) => {
  const s = demoGrowth(11);
  s.resources.food = 2600;
  s.resources.wood = 0;
  await open(page, s, 8 * 3600);
  advance(s, 3600, true);
  await expect(page.locator("#return-title")).toHaveText("С возвращением!");
  await expect(page.locator(".homecoming dd")).toHaveText([
    "8 ч",
    "1 ч",
    "10%",
  ]);
  await expect(page.locator(".offline-reward li")).toHaveCount(3);
  await expect(page.locator('[data-gain="food"] .loss')).toBeVisible();
  expect((await saved(page)).resources).toEqual(s.resources);
  for (const viewport of [portrait, { width: 320, height: 568 }, landscape]) {
    await page.setViewportSize(viewport);
    await expect(page.locator("#return-ok")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".return-picture")).toBeInViewport({
      ratio: 0.98,
    });
    expect(
      await page
        .locator("#modal")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThan(2);
  }
  await page.locator("#return-ok").tap();
  await page.reload();
  await expect(page.locator("#tile-image")).toHaveAttribute(
    "src",
    /^data:image/,
    { timeout: 15000 },
  );
  await expect(page.locator("#modal")).not.toBeVisible();
  expect((await saved(page)).resources).toEqual(s.resources);
});

test("reload during the report and closing an unfinished view keep the base stock only", async ({
  page,
  context,
}) => {
  const s = demoGrowth(13);
  s.gems = newGame(now, 17).gems;
  s.gems.skips = 2;
  s.improvements.cellar = 1;
  s.resources.food = 440;
  s.resources.wood = s.materials.stone = 0;
  const checkStock = async (tab: Page) => {
    await expect(tab.locator("#save-status")).toContainText("Прогресс сохранён");
    const stored = await saved(tab);
    expect(stored.resources).toEqual(s.resources);
    expect(stored.materials).toEqual(s.materials);
    expect(stored.harvests).toBe(s.harvests);
    expect(stored.gems.skips).toBe(2);
    expect(stored.rewards?.serial ?? 0).toBe(0);
  };
  await open(page, s, 3600);
  advance(s, 3600, true);
  await expect(page.locator("#return-ok")).toBeVisible();
  await checkStock(page);
  await page.reload();
  await checkStock(page);
  await expect(page.locator("#modal")).toBeHidden();

  await background(page, true);
  await page.clock.setFixedTime(now + 1200_000);
  await background(page, false);
  advance(s, 1200, true);
  await page.locator('[data-watch="16"]').tap();
  await expect(page.locator('[data-finish="skip"]')).toBeVisible();
  await checkStock(page);
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto("/");
  await checkStock(reopened);
  await expect(reopened.locator("#modal")).toBeHidden();
});

test("another absence while the first report is open pays once and keeps its bonus separate", async ({
  page,
  context,
}) => {
  const s = newGame(now, 17);
  s.gems.skips = 1;
  await open(page, s, 3600);
  await background(page, true);
  await page.clock.setFixedTime(now + 90_000);
  await background(page, false);
  await background(page, false);
  expect((await saved(page)).resources.gold).toBe(9000 + 5200 + 130);
  // Both tabs hold the same timestamp. Only the original confirms a bonus.
  const other = await context.newPage();
  await other.goto("/");
  await expect(other.locator("#save-status")).toContainText("Прогресс сохранён");
  await expect(other.locator("#modal")).toBeHidden();
  await page.locator('[data-watch="16"]').tap();
  await page.locator('[data-finish="skip"]').tap();
  await background(other, true);
  expect((await saved(other)).gems.skips).toBe(0);
  await page.locator("[data-finish-ok]").tap();
  await expect(page.locator(".homecoming dd")).toHaveText([
    "1 мин",
    "1 мин",
    "10%",
  ]);
  await expect(page.locator('[data-watch="16"]')).toHaveCount(0);
  await page.reload();
  await expect(page.locator("#save-status")).toContainText("Прогресс сохранён");
  await expect(page.locator("#modal")).toBeHidden();
  expect(await saved(page)).toMatchObject({
    resources: { gold: 9000 + 5200 + 130 + 2600 },
    gems: { skips: 0 },
    rewards: { serial: 1 },
  });
});

test("closing the return window's tab preserves the payment when an older suspended tab comes back", async ({
  page,
  context,
}) => {
  const s = newGame(now, 17);
  await open(page, s);
  await background(page, true);

  // The player returns once in a new tab, then again via the old document.
  // Each absence earns its own hour. Restarting from the old clock loses one.
  await page.clock.setFixedTime(now + 3600_000);
  const visit = await context.newPage();
  await visit.goto("/");
  await expect(visit.locator("#return-ok")).toBeVisible();
  advance(s, 3600, true);
  expect((await saved(visit)).resources).toEqual(s.resources);
  await visit.close();

  await page.clock.setFixedTime(now + 7200_000);
  await background(page, false);
  await expect(page.locator("#return-ok")).toBeVisible();
  advance(s, 3600, true);
  expect((await saved(page)).resources).toEqual(s.resources);
  await expect(page.locator(".homecoming dd")).toHaveText(["1 ч", "1 ч", "10%"]);
  await page.reload();
  await expect(page.locator("#save-status")).toContainText("Прогресс сохранён");
  await expect(page.locator("#modal")).toBeHidden();
  expect((await saved(page)).resources).toEqual(s.resources);
});

test("a late pagehide from another copy of the same game cannot erase a return", async ({
  page,
  context,
}) => {
  const s = newGame(now, 17);
  await open(page, s);
  await page.evaluate((start) => {
    Date.now = () => start;
  }, now);
  const visit = await context.newPage();
  await visit.clock.setFixedTime(now + 3600_000);
  await visit.goto("/");
  await expect(visit.locator("#return-ok")).toBeVisible();
  advance(s, 3600, true);
  expect((await saved(visit)).resources).toEqual(s.resources);
  await background(page, true);
  expect((await saved(visit)).resources).toEqual(s.resources);
  await visit.reload();
  await expect(visit.locator("#save-status")).toContainText("Прогресс сохранён");
  await expect(visit.locator("#modal")).toBeHidden();
  expect((await saved(visit)).resources).toEqual(s.resources);
});

test("pagehide retries a failed save without applying the return again", async ({
  page,
}) => {
  await open(page, newGame(now, 17));
  await background(page, true);
  await page.clock.setFixedTime(now + 3600_000);
  await page.evaluate((key) => {
    const write = Storage.prototype.setItem;
    let failures = 2;
    Storage.prototype.setItem = function (k, v) {
      if (k === key && failures-- > 0)
        throw new DOMException("Full", "QuotaExceededError");
      write.call(this, k, v);
    };
  }, SAVE_KEY);
  await background(page, false);
  await expect(page.locator("#return-ok")).toBeVisible();
  await expect(page.locator("#save-status")).toContainText(
    "Не удалось сохранить",
  );
  await background(page, true);
  expect(await saved(page)).toMatchObject({
    resources: { gold: 14200 },
    lastSaved: now + 3600_000,
  });
});

test("when storage is disabled the in-memory return is available for export", async ({
  page,
}) => {
  await page.clock.setFixedTime(now);
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Blocked", "SecurityError");
      },
    });
  });
  await page.goto("/");
  await expect(page.locator("#save-status")).toContainText(
    "Не удалось сохранить",
  );
  await background(page, true);
  await page.clock.setFixedTime(now + 3600_000);
  await background(page, false);
  await page.locator("#return-ok").tap();
  await expect(page.locator("#gold")).toHaveText("14 200");
  await page.locator("#settings").tap();
  const downloaded = page.waitForEvent("download");
  await page.locator("#export").tap();
  const file = await downloaded;
  const copy = JSON.parse(await readFile(await file.path(), "utf8"));
  expect(copy.resources.gold).toBe(14200);
  expect(copy.lastSaved).toBe(now + 3600_000);
});

test("mobile lifecycle events credit one interval and queue the report behind the current menu", async ({
  page,
}) => {
  const s = newGame(now, 17);
  await open(page, s);
  await page.locator("#settings").tap();
  await background(page, true);
  await page.clock.setFixedTime(now + 7200_000);
  await background(page, false);
  advance(s, 3600, true);
  expect((await saved(page)).resources).toEqual(s.resources);
  await expect(page.locator("#animations")).toBeVisible();
  await page.locator("#modal-close").tap();
  await expect(page.locator(".homecoming dd")).toHaveText([
    "2 ч",
    "1 ч",
    "10%",
  ]);
  await page.locator("#return-ok").tap();
  await expect(page.locator("#modal")).toBeHidden();
  await background(page, true);
  await page.clock.setFixedTime(now + 7254_000);
  await background(page, false);
  advance(s, 54, true);
  expect((await saved(page)).resources).toEqual(s.resources);
  await expect(page.locator("#modal")).toBeHidden();
});

test("a village with an empty reserve stops counting and gets half its own stock at nine seconds", async ({
  page,
}) => {
  const s = demoGrowth(11);
  const a = getTile(s, 0, 4)!;
  a.goldClicks = 1;
  a.presses = 4;
  a.taps = 5;
  await open(page, s);
  await choose(page, 0, 4);
  await page.keyboard.press("Space");
  await expect(page.locator("#town-limit b")).toHaveText("0 / 19");
  await expect(page.locator(".town-record b")).toHaveText(["5", "6"]);
  const before = await saved(page);
  await page.keyboard.press("Space");
  await expect(page.locator(".town-record b")).toHaveText(["5", "6"]);
  await expect(page.locator("#do-action")).toBeDisabled();
  expect((await saved(page)).resources.gold).toBe(before.resources.gold);
  await page.clock.setFixedTime(now + 9050);
  await expect(page.locator("#town-limit b")).toHaveText("10 / 19");
  await expect(page.locator("#do-action")).toBeEnabled();
});

test("a plot offers both unlocked woods, paid once, and one two-second harvest receipt", async ({
  page,
}) => {
  const s = demoGrowth(11);
  s.animationsOff = true;
  const gold = s.resources.gold;
  const wood = s.resources.wood;
  await page.clock.install({ time: now });
  await open(page, s);
  await expect(page.locator(".bottom-bar .tool strong")).toHaveText([
    "Статистика",
    "Улучшения",
    "Магазин",
    "Меню",
  ]);
  await page.locator("[data-tool=clear]").tap();
  await page.locator("#stats").tap();
  await expect(page.locator(".kingdom-report")).toContainText("Открыто земель");
  await page.locator("#modal-close").tap();
  await expect(page.locator("[data-tool=clear]")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await page.locator("#shop").tap();
  await expect(page.locator(".shop-dialog")).toBeVisible();
  await page.locator("#modal-close").tap();
  await page.locator("#quick-strength").tap();
  await expect(page.locator("#modal")).toContainText("Сила клика");
  await page.locator("#modal-close").tap();
  await page.locator("[data-tool=forest]").tap();
  await expect(page.locator(".planting-card")).toHaveCount(2);
  await page.locator("#modal-close").tap();
  await choose(page, -1, 2);
  const options = page.locator("#tile-detail [data-plan=forest]");
  await expect(options).toHaveCount(2);
  await expect(options.first()).toContainText("Густой лес");
  await expect(page.locator("#tile-detail [data-plan=mine]")).toHaveCount(0);
  await options.first().tap();
  expect((await saved(page)).resources.gold).toBe(gold);
  await page.locator("#do-action").tap();
  await expect(page.locator("#tile-title")).toHaveText("Густой лес");
  expect((await saved(page)).resources.gold).toBe(gold - 8500);
  await expect(page.locator("#do-action")).toContainText("+1 древесины");
  // Start measuring at the tap, before any WebGL work or driver round trips.
  await page.clock.pauseAt(now + 1);
  await page.locator("#do-action").tap();
  await expect(page.locator("#modal")).toBeHidden();
  await expect(page.locator(".timber-gain")).toHaveText("+1 древесины");
  await expect(page.locator("#toast.visible")).toHaveCount(0);
  expect((await saved(page)).resources.wood).toBe(wood + 1);
  await page.clock.fastForward(1999);
  await expect(page.locator(".timber-gain")).toBeVisible();
  await page.clock.fastForward(1);
  await expect(page.locator(".timber-gain")).toHaveCount(0);
});

test("a wood store shows its price, survives a cut road and fits the narrow inspector", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const s = demoValley(now);
  s.level = 14;
  s.resources = { gold: 50000, wood: 2000, food: 500 };
  await open(page, s);
  await choose(page, 1, 2);
  await page.locator("#site-menu").tap();
  const offer = page.locator("#modal [data-plan=woodStore]");
  await expect(offer).toContainText(/14\s000/);
  await expect(offer).toContainText("400");
  await offer.tap();
  await expect(page.locator("#tile-yield")).toContainText(/500 → 3\s000/);
  expect((await saved(page)).resources.gold).toBe(50000);
  await page.locator("#do-action").tap();
  await expect(page.locator("#tile-image")).toHaveAttribute("data-art", "woodStore");
  expect((await saved(page)).resources).toMatchObject({ gold: 36000, wood: 1600 });
  await choose(page, 0, 2);
  await page.locator("#do-action").tap();
  await expect(page.locator("#modal")).toContainText(/3\s000 → 500/);
  await page.locator("#demolish-confirm").tap();
  await choose(page, 1, 2);
  await expect(page.locator("#tile-title")).toHaveText("Склад древесины");
  await expect(page.locator("#repair-link")).toBeInViewport({ ratio: 1 });
  await expect(page.locator("#do-action")).toBeInViewport({ ratio: 1 });
  await page.locator("#repair-link").tap();
  await page.locator("#road-confirm").tap();
  await expect(page.locator("#tile-yield")).toContainText(/1\s600 \/ 3\s000/);
  await expect(page.locator("#repair-link")).toHaveCount(0);
});

test("the mine upgrade is explicit and the entire kingdom changes flag colour", async ({
  page,
}) => {
  const s = demoGrowth(11);
  s.gems.balance = 50;
  const hill = getTile(s, -1, 2)!;
  hill.terrain = "hill";
  hill.building = "tower";
  await open(page, s);
  await choose(page, 2, -2);
  const promote = page.locator("#tile-detail [data-plan=royalMine]");
  await expect(promote).toContainText("Улучшить до королевской");
  await promote.tap();
  await expect(page.locator("#modal .decoration-offer [data-art]")).toHaveCount(
    2,
  );
  await page.locator("#decoration-cancel").tap();
  expect((await saved(page)).gems.balance).toBe(50);
  await page.setViewportSize(landscape);
  await promote.tap();
  await expect(page.locator("#decoration-confirm")).toBeInViewport({
    ratio: 1,
  });
  await page.locator("#decoration-confirm").tap();
  await expect(promote).toHaveCount(0);
  expect((await saved(page)).gems.balance).toBe(0);
  const images = new Set();
  for (const name of ["amber", "azure", "berry", "fern"]) {
    if (name !== "amber") {
      await page.locator("#settings").tap();
      await page.locator(`[data-banner=${name}]`).tap();
      expect((await saved(page)).banner).toBe(name);
    }
    for (const [x, y] of [
      [0, 0],
      [2, -2],
      [-1, 2],
    ]) {
      await choose(page, x, y);
      const sprite = page.locator("#tile-image");
      await expect(sprite).toHaveAttribute(
        "data-art",
        new RegExp(
          (x === 0 ? "town-manor" : x === 2 ? "royalMine" : "tower") +
            ".*" +
            (x !== 0 && name === "amber" ? "" : name),
        ),
      );
      images.add(await sprite.getAttribute("src"));
    }
  }
  expect(images.size).toBe(12);
  await page.reload();
  await expect(page.locator("#tile-image")).toHaveAttribute(
    "data-art",
    /town-manor-11-fern/,
    { timeout: 15000 },
  );
  await choose(page, 2, -2);
  await expect(page.locator("#tile-image")).toHaveAttribute(
    "data-art",
    "royalMine-fern",
  );
  expect((await saved(page)).gems.balance).toBe(0);
});

test("zoom controls and road guidance have separate space and consistent icon centres", async ({
  page,
}) => {
  const s = demoGrowth(9);
  s.gems.charges = 10;
  await page.clock.install({ time: now });
  await open(page, s);
  const controls = page.locator(".map-controls");
  await expect(controls).toBeHidden();
  await page.locator("[data-tool=road]").tap();
  await page.clock.pauseAt(now + 1);
  for (const size of [portrait, { width: 320, height: 568 }, landscape]) {
    await page.setViewportSize(size);
    await page.clock.fastForward(300);
    await page.keyboard.press("-");
    await expect(controls).toBeVisible();
    const defects = await page.evaluate(() => {
      const el = (q: string) => document.querySelector<HTMLElement>(q)!;
      const rect = (q: string) => el(q).getBoundingClientRect();
      const failures: string[] = [];
      const bar = rect(".map-controls");
      if (bar.top - rect(".topbar").bottom > 28) failures.push("too low");
      for (const q of [
        "#route-guide",
        "#overview",
        "#charge-action",
        ".map-tools",
      ]) {
        const r = rect(q);
        if (
          r.width &&
          r.left < bar.right &&
          r.right > bar.left &&
          r.top < bar.bottom &&
          r.bottom > bar.top
        )
          failures.push(q);
      }
      for (const q of [
        "#zoom-out",
        "#zoom-in",
        "#center",
        "#collapse-inspector",
        "#tile-expand",
      ]) {
        const box = rect(q);
        if (!box.width) continue;
        const icon = rect(q + " svg");
        if (
          Math.abs(icon.x + icon.width / 2 - box.x - box.width / 2) > 1.1 ||
          Math.abs(icon.y + icon.height / 2 - box.y - box.height / 2) > 1.1
        )
          failures.push(q);
      }
      return failures;
    });
    expect(defects).toEqual([]);
  }
  await page.keyboard.press("-");
  await page.clock.fastForward(490);
  await page.keyboard.press("=");
  await page.clock.fastForward(999);
  await expect(controls).toBeVisible();
  await page.clock.fastForward(1);
  await expect(controls).toBeHidden();
  await expect(page.locator("#charge-action")).toBeVisible();
  await expect(page.locator("#route-guide")).toBeVisible();
});
test("the moving landscape terrain aligns with the static map after rotation", async ({
  page,
}) => {
  await open(page, demoGrowth(11));
  await page.waitForTimeout(650);
  await page.setViewportSize(landscape);
  await expect
    .poll(() =>
      page
        .locator("#game canvas")
        .evaluate((canvas) => canvas.getBoundingClientRect().width),
    )
    .toBe(landscape.width);
  await page.keyboard.press("-");
  await page.waitForTimeout(1450);
  const map = (await page.locator("#game canvas").boundingBox())!;
  const clip = {
    x: Math.floor(map.x + map.width / 2 - 162),
    y: Math.floor(map.y + map.height / 2 - 48),
    width: 300,
    height: 117,
  };
  const capture = async () =>
    "data:image/png;base64," +
    (await page.screenshot({ clip, scale: "css" })).toString("base64");
  const animated = await capture();
  await page.locator("#settings").tap();
  await page.locator("#animations").uncheck();
  await page.locator("#modal-close").tap();
  await page.waitForTimeout(480);
  const still = await capture();
  const result = await page.evaluate(
    async ({ animated, still, clip }) => {
      const canvas = document.createElement("canvas");
      canvas.width = clip.width;
      canvas.height = clip.height;
      const c = canvas.getContext("2d", { willReadFrequently: true })!;
      const sample = async (src: string) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        c.drawImage(img, 0, 0);
        return c.getImageData(0, 0, canvas.width, canvas.height).data;
      };
      const a = await sample(animated),
        b = await sample(still);
      let grass = 0,
        changed = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (a[i + 1] > a[i] + 12 && a[i + 1] > a[i + 2] + 45) grass++;
        if (
          Math.abs(a[i] - b[i]) +
            Math.abs(a[i + 1] - b[i + 1]) +
            Math.abs(a[i + 2] - b[i + 2]) >
          130
        )
          changed++;
      }
      return {
        grass: (grass * 4) / a.length,
        changed: (changed * 4) / a.length,
      };
    },
    { animated, still, clip },
  );
  expect(result.grass).toBeGreaterThan(0.1);
  expect(result.changed).toBeLessThan(0.12);
});
