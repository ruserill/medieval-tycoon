import { test, expect, type Page } from "@playwright/test";
import { newGame } from "../src/game";
import { SAVE_KEY, serialize } from "../src/save";

async function checkType(page: Page) {
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    const root = document.querySelector("dialog[open]") ?? document.body;
    const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const wrong = new Set<string>();
    let count = 0;
    while (nodes.nextNode()) {
      const t = nodes.currentNode;
      const e = t.parentElement;
      if (
        !t.textContent?.trim() ||
        !e?.getClientRects().length ||
        e.closest("svg,option,[hidden]")
      )
        continue;
      const css = getComputedStyle(e);
      if (css.visibility !== "visible") continue;
      count++;
      if (!css.fontFamily.startsWith("Handjet"))
        wrong.add(css.fontFamily + " / " + t.textContent.slice(0, 40));
    }
    return {
      count,
      wrong: [...wrong],
      width: document.documentElement.scrollWidth - innerWidth,
    };
  });
  expect(fonts.count).toBeGreaterThan(1);
  expect(fonts.wrong).toEqual([]);
  expect(fonts.width).toBeLessThanOrEqual(1);
}

test("Cyrillic, Latin, numbers and the map use the bundled face", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "Platform glyphs require the Chromium protocol",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  const state = newGame(Date.now(), 7);
  state.level = 3; // Keep the research menu accessible.
  await page.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    [SAVE_KEY, serialize(state)],
  );
  await page.addInitScript(() => {
    const paint = CanvasRenderingContext2D.prototype.fillText;
    const drawn = new Set<string>();
    Object.assign(window, { drawn });
    CanvasRenderingContext2D.prototype.fillText = function (
      text,
      x,
      y,
      maxWidth,
    ) {
      if (/[а-яёА-ЯЁ0-9]/.test(text)) drawn.add(this.font);
      if (maxWidth === undefined) return paint.call(this, text, x, y);
      return paint.call(this, text, x, y, maxWidth);
    };
  });
  await page.goto("/");
  await expect(page.locator("#tile-image")).toHaveAttribute(
    "src",
    /^data:image/,
    { timeout: 15000 },
  );
  await checkType(page);
  await page.evaluate(async () => {
    const sample = document.createElement("span");
    sample.id = "type-sample";
    sample.textContent =
      "АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ абвгдеёжзийклмнопрстуфхцчшщъыьэюя ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789 + − % ×";
    sample.style.cssText =
      "position:fixed;left:0;top:0;width:90vw;overflow-wrap:anywhere";
    document.body.append(sample);
    await document.fonts.ready;
  });
  const session = await page.context().newCDPSession(page);
  await session.send("DOM.enable");
  await session.send("CSS.enable");
  const { root } = await session.send("DOM.getDocument");
  for (const selector of [
    "#type-sample",
    "#gold",
    "#gold-gain",
    "#gold-rate small",
    "#tile-title",
    ".bottom-bar .tool strong",
  ]) {
    const { nodeId } = await session.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector,
    });
    const { fonts } = await session.send("CSS.getPlatformFontsForNode", {
      nodeId,
    });
    expect(fonts.length, selector).toBeGreaterThan(0);
    for (const f of fonts)
      expect(f, selector).toMatchObject({
        familyName: "Handjet",
        isCustomFont: true,
      });
  }
  await session.detach();
  await page.locator("#type-sample").evaluate((e) => e.remove());
  const canvasFonts = await page.evaluate(() => [
    ...(window as Window & { drawn: Set<string> }).drawn,
  ]);
  expect(canvasFonts.length).toBeGreaterThan(0);
  for (const face of canvasFonts) expect(face).toContain("Handjet");
  for (const id of [
    "gold-card",
    "gold-income",
    "gems-card",
    "help",
    "stats",
    "settings",
    "shop",
    "improve",
  ]) {
    if (id === "help") await page.locator("#settings").click();
    await page.locator("#" + id).click();
    await expect(page.locator("#modal")).toBeVisible();
    if (id === "help") await expect(page.locator("dialog .help-title h2")).toHaveText("Как играть");
    await checkType(page);
    await page.locator("#modal-close").click();
  }
  await page.locator("#resources-toggle").click();
  await expect(page.locator("#land-count")).toBeVisible();
  await checkType(page);
});

test("albums and public tasks load Handjet even on a narrow phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.route(
    "https://api.github.com/repos/ruserill/medieval-tycoon/issues?**",
    (r) => r.fulfill({ json: [] }),
  );
  for (const url of [
    "/?gallery=towns",
    "/?gallery=stone&level=23",
    "/tasks/",
  ]) {
    await page.goto(url);
    await expect(page.locator("h1")).toBeVisible();
    await checkType(page);
  }
});

for (const level of [1, 3]) {
  test(
    "demolition stays accessible while the town journal is open at level " +
      level,
    async ({ page }) => {
      const s = newGame(Date.now(), 7);
      s.level = level;
      await page.addInitScript(
        ([k, sv]) => localStorage.setItem(k, sv),
        [SAVE_KEY, serialize(s)],
      );
      await page.goto("/");
      await expect(page.locator("#tile-image")).toHaveAttribute(
        "src",
        /^data:image/,
        { timeout: 15000 },
      );
      await page.keyboard.press("Space");
      await expect(page.locator(".journal")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      for (const [width, height] of [
        [1920, 920],
        [1550, 900],
        [1440, 740],
        [900, 630],
        [770, 540],
        [770, 313],
        [500, 292],
        [480, 320],
        [390, 844],
        [320, 568],
      ]) {
        await page.setViewportSize({ width, height });
        const errors = await page.evaluate(() => {
          const buttons = [
            ...document.querySelectorAll<HTMLElement>("#clear-tool"),
          ].filter((t) => t.offsetWidth);
          const obstacles = [
            ...document.querySelectorAll<HTMLElement>(
              ".journal,.map-instructions",
            ),
          ].filter((el) => getComputedStyle(el).visibility === "visible");
          const issues: string[] = [];
          for (const t of buttons) {
            const box = t.getBoundingClientRect();
            const x = box.x + box.width / 2,
              y = box.y + box.height / 2;
            const name = t.querySelector("strong,b")!.getBoundingClientRect();
            if (
              !t.contains(document.elementFromPoint(x, y)) ||
              t.scrollWidth > t.clientWidth + 1 ||
              (name.width && Math.abs(name.left + name.width / 2 - x) > 1)
            )
              issues.push(t.textContent!);
            for (const other of obstacles) {
              const r = other.getBoundingClientRect();
              if (
                r.width &&
                r.left < box.right &&
                r.right > box.left &&
                r.top < box.bottom &&
                r.bottom > box.top
              )
                issues.push([t.className, other.className].join(" / "));
            }
            obstacles.push(t);
          }
          return { count: buttons.length, issues };
        });
        expect(errors.count).toBe(1);
        expect(errors.issues, width + "×" + height).toEqual([]);
      }
    },
  );
}
