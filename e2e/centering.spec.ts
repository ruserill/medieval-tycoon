import { expect, test, type Page } from "@playwright/test";
import { newGame, stats } from "../src/game";
import { SAVE_KEY, serialize } from "../src/save";

const sizes = [
  [320, 568], [375, 667], [390, 844], [535, 760], [536, 760],
  [568, 320], [770, 313], [844, 390], [960, 420], [1136, 480],
  [1024, 768], [1440, 900],
] as const;
const now = Date.parse("2026-01-02T08:00:00Z");
type Example = "small" | "landscape" | "large";

async function open(page: Page, example: Example) {
  const state = newGame(now, 7);
  state.animationsOff = true;
  if (example === "landscape") {
    // Reproduce the reported 663 958 balance, +4 309 per tick and power 16.
    state.level = 179;
    state.resources.gold = 663958;
    state.resources.food = stats(state).supply.abundant;
    state.gems.balance = 1240;
    state.gems.rank = 3;
    for (const tile of state.tiles.filter(t => t.terrain === "forest" && !t.revealed).slice(0, 2)) {
      tile.revealed = true;
      state.explored++;
    }
  } else if (example === "large") {
    state.level = 249;
    state.resources.gold = state.gems.balance = Number.MAX_SAFE_INTEGER;
    state.gems.rank = 5;
    state.gems.dailyTaken = false;
  } else {
    state.resources.gold = state.gems.balance = 1;
  }
  await page.clock.setFixedTime(new Date(now));
  await page.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    [SAVE_KEY, serialize(state)],
  );
  await page.goto("/");
  await expect(page.locator("#gold")).not.toBeEmpty();
  await page.evaluate(() => document.fonts.ready);
}

for (const example of ["small", "landscape", "large"] as const) {
  test("resource controls stay centred with " + example + " amounts", async ({ page }) => {
    await open(page, example);
    if (example === "landscape") {
      await expect(page.locator("#hud-strength")).toHaveText("16");
      await expect(page.locator("#gold-rate")).toHaveText("+4 309 / 9 сек");
    }
    if (example === "large") {
      await expect(page.locator("#gift-ready")).toBeVisible();
      await expect(page.locator("#food-warning")).toBeVisible();
    }
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      const issues = await page.locator(".topbar").evaluate((bar) => {
        const get = (q: string) => bar.querySelector<HTMLElement>(q)!;
        const cx = (r: DOMRect) => r.x + r.width / 2;
        const cy = (r: DOMRect) => r.y + r.height / 2;
        const errors: string[] = [];
        const close = (key: string, a: number, b: number) => {
          if (Math.abs(a - b) > 1) errors.push(key + ": " + a + " vs " + b);
        };
        const axis = cy(get("#gold-card").getBoundingClientRect());
        if (get(".brand").clientWidth)
          close("resources centre", cx(get(".resources").getBoundingClientRect()), innerWidth / 2);
        for (const [q, target] of [["#gift-ready", "#gems"], ["#food-warning", "#resources-toggle i"]]) {
          const badge = get(q).getBoundingClientRect();
          if (badge.width && (badge.top < -1 || badge.right > get(target).getBoundingClientRect().left))
            errors.push(q + " clipping or overlap");
        }
        let edge = 0;
        for (const q of [".brand", "#gems-card", "#gold-card", "#quick-strength", "#resources-toggle", "#help"]) {
          const control = get(q);
          const box = control.getBoundingClientRect();
          if (!box.width && q === ".brand") continue;
          if (!box.width || box.left < edge || box.right > innerWidth ||
            control.scrollWidth > control.clientWidth + 1) errors.push(q + " overflow");
          edge = box.right;
          close(q + " axis", cy(box), axis);
          const parts = [...control.children]
            .filter(part => part.tagName !== "B")
            .map(part => part.getBoundingClientRect()).filter(r => r.width);
          for (const part of parts) close(q + " contents", cy(part), axis);
          close(q + " padding", parts[0].left - box.left, box.right - parts.at(-1)!.right);
          if (parts[0].left < box.left || parts.at(-1)!.right > box.right)
            errors.push(q + " clipping");
        }
        // Measure the actual glyph run, since a centred block may contain
        // left-aligned text or a partial divider inside its second line.
        for (const q of ["#gold", "#gold-rate", "#gems", "#gem-note"]) {
          const line = get(q);
          if (!line.clientWidth) continue;
          const range = document.createRange();
          range.selectNodeContents(line);
          close(q + " text", cx(range.getBoundingClientRect()), cx(line.parentElement!.getBoundingClientRect()));
        }
        if (getComputedStyle(get("#gold-rate")).borderLeftWidth !== "0px")
          errors.push("stray divider");
        return errors;
      });
      expect(issues, width + " × " + height).toEqual([]);
      if (example === "landscape") await expect(page.locator("#gold")).toHaveText("663 958");
    }
  });
}

test("save and import share a centred label and an aligned arrow", async ({ page }) => {
  await open(page, "small");
  await page.locator("#settings").click();
  await expect(page.locator("#export")).toBeVisible();
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    const [download, upload] = await page.locator(".save-files").evaluate((panel) =>
      ["#export", ".import-label"].map(q => {
        const control = panel.querySelector(q)!;
        const box = control.getBoundingClientRect();
        const arrow = control.querySelector(".icon")!.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(control.firstChild!);
        const text = range.getBoundingClientRect();
        return {
          bounds: [box.left, box.width, box.height, arrow.left, arrow.width, arrow.height],
          dx: (text.left + text.right - box.left - box.right) / 2,
          dy: (text.top + text.bottom - box.top - box.bottom) / 2,
          arrowY: (arrow.top + arrow.bottom - box.top - box.bottom) / 2,
          gap: arrow.left - text.right,
        };
      }),
    );
    expect(upload.bounds).toEqual(download.bounds);
    for (const { dx, dy, arrowY, gap } of [download, upload]) {
      expect(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(arrowY))).toBeLessThanOrEqual(1);
      expect(gap).toBeGreaterThan(0);
    }
  }
});
