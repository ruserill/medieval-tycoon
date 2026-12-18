import { expect, test, type Page } from "@playwright/test";
import { newGame } from "../src/game";
import { SAVE_KEY, serialize } from "../src/save";

const sizes = [
  [320, 568], [375, 667], [390, 844], [535, 760], [536, 760],
  [568, 320], [770, 313], [844, 390], [960, 420], [1136, 480],
  [1024, 768], [1440, 900],
] as const;
const now = Date.parse("2026-01-02T08:00:00Z");
// In compact notation 999млрд is wider than the maximum safe value, 9квдр.
const charges = { small: 0, landscape: 10, millions: 10, billions: 999_999_999_999, large: Number.MAX_SAFE_INTEGER };
type Example = keyof typeof charges;

async function open(page: Page, example: Example) {
  const state = newGame(now, 7);
  state.animationsOff = true;
  state.gems.charges = charges[example];
  if (example === "landscape" || example === "millions") {
    // Both reported incomes come from the simulated economy, including forest income.
    const millions = example === "millions";
    state.level = millions ? 79 : 179;
    state.resources.gold = millions ? 1_907_000 : 663_958;
    state.resources.food = 450;
    state.gems.balance = 1240;
    state.gems.rank = 3;
    for (const tile of state.tiles.filter(t => t.terrain === "forest" && !t.revealed).slice(0, millions ? 12 : 2)) {
      tile.revealed = true;
      state.explored++;
    }
  } else if (example === "large" || example === "billions") {
    state.level = 249;
    state.resources.gold = state.gems.balance = charges[example];
    state.gems.rank = 5;
    state.gems.dailyTaken = false;
  } else {
    state.resources.gold = state.gems.balance = 1;
  }
  await page.clock.setFixedTime(new Date(now));
  await page.addInitScript(
    ([key, value]) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    },
    [SAVE_KEY, serialize(state)],
  );
  await page.goto("/");
  await expect(page.locator("#game canvas")).toBeVisible({ timeout: 15000 });
  await expect(page.locator("#tile-image")).toHaveAttribute("src", /^data:image/, { timeout: 15000 });
  await expect(page.locator("#gold")).not.toBeEmpty();
  await page.evaluate(() => document.fonts.ready);
}

for (const example of Object.keys(charges) as Example[]) {
  test("resource controls stay centred with " + example + " amounts", { tag: "@layout" }, async ({ page }) => {
    await page.clock.install({ time: now });
    await open(page, example);
    const charge = page.locator(".topbar #gems-card + #gold-card + #charge-action");
    await expect(charge).toBeVisible();
    await expect(page.locator("#charge-action + #gold-income + .resources-picker > #resources-toggle")).toBeVisible();
    await expect(page.locator(".topbar .resources > button, .topbar .resources-picker > button")).toHaveCount(5);
    await expect(page.locator(".topbar :is(#quick-strength, #help, #gem-note, #charge-factor)")).toHaveCount(0);
    await expect(page.locator('.topbar button[data-resource="gold"]')).toHaveCount(2);
    await expect(charge).toHaveAttribute("aria-pressed", "false");
    await expect(charge).toHaveAccessibleName(/×5\b/);
    if (charges[example] <= 10)
      await expect(charge.locator("#charge-count")).toHaveText(String(charges[example]));
    else
      await expect(charge.locator("#charge-count")).toHaveText(example === "billions" ? "999млрд" : "9квдр");
    if (example === "landscape") {
      await page.locator("#resources-toggle").click();
      await expect(page.locator("#strength-card > strong#strength")).toHaveText("16");
      await page.locator("#resources-toggle").click();
      await expect(page.locator("#gold-rate")).toHaveText("+3 917 / 9 сек");
      await charge.click();
      await expect(charge).toHaveAttribute("aria-pressed", "true");
    }
    if (example === "large" || example === "billions") {
      await expect(page.locator("#gift-ready")).toBeVisible();
      await expect(page.locator("#gems-card")).toHaveAccessibleName(/Забрать награду/);
      await expect(page.locator("#food-warning")).toHaveCount(0);
    }
    // Keep the one-second zoom timer from expiring between input and measurement.
    await page.clock.pauseAt(now + 1);
    const viewports = example === "billions" || example === "millions"
      ? [[500, 292], [770, 313], [320, 568], [329, 568], [330, 568], [349, 740], [350, 740],
         [359, 740], [360, 740], [375, 667], [389, 844], [390, 844], [415, 844], [416, 844],
         [439, 390], [440, 390], [455, 292], [456, 390], [496, 292], [535, 390], [536, 390],
         [540, 390], [541, 390], [579, 390], [580, 390], [625, 390], [626, 390], [650, 390],
         [760, 390], [761, 390], [1070, 844], [1071, 844], [1136, 844], [1159, 844],
         [1160, 844], [1161, 844], [1199, 844], [1200, 844], [1440, 900]]
      : [[500, 292], ...sizes];
    for (const [width, height] of viewports) {
      await page.setViewportSize({ width, height });
      await page.clock.fastForward(200);
      await page.keyboard.press("-");
      const issues = await page.locator(".topbar").evaluate((bar) => {
        const get = (q: string) => bar.querySelector<HTMLElement>(q)!;
        const cx = (r: DOMRect) => r.x + r.width / 2;
        const cy = (r: DOMRect) => r.y + r.height / 2;
        const errors: string[] = [];
        const close = (key: string, a: number, b: number) => {
          if (Math.abs(a - b) > 1) errors.push(key + ": " + a + " vs " + b);
        };
        const axis = cy(get("#gold-card").getBoundingClientRect());
        const zoom = document.querySelector(".map-controls")!.getBoundingClientRect();
        if (!zoom.width) errors.push("zoom hidden");
        else if (zoom.top < bar.getBoundingClientRect().bottom) errors.push("zoom overlaps header");
        if (get(".brand").clientWidth)
          close("resources centre", cx(get(".resources").getBoundingClientRect()), innerWidth / 2);
        const gift = get("#gift-ready").getBoundingClientRect();
        if (gift.width && (gift.top < 0 || gift.right > get("#gems").getBoundingClientRect().left))
          errors.push("gift clipping or overlap");
        const warning = get("#climate-warning").getBoundingClientRect();
        if (warning.width && warning.top < 0) errors.push("climate warning clipping");
        let edge = 0;
        for (const q of [".brand", "#gems-card", "#gold-card", "#charge-action", "#gold-income", "#resources-toggle"]) {
          const control = get(q);
          const box = control.getBoundingClientRect();
          if (!box.width && q === ".brand") continue;
          const hit = document.elementFromPoint(cx(box), cy(box));
          if (!control.contains(hit)) errors.push(q + " covered by " + (hit?.id || hit?.tagName));
          if (!box.width || box.right > innerWidth) errors.push(q + " outside viewport");
          if (box.left < edge) errors.push(q + " overlaps by " + (edge - box.left));
          const overflow = control.scrollWidth - control.clientWidth;
          if (overflow > 1) errors.push(q + " overflow by " + overflow);
          edge = box.right;
          close(q + " axis", cy(box), axis);
          const parts = [...control.children]
            .filter(part => part.tagName !== "B")
            .map(part => part.getBoundingClientRect()).filter(r => r.width);
          for (const [i, part] of parts.entries()) {
            close(q + " contents", cy(part), axis);
            if (i && parts[i - 1].right > part.left) errors.push(q + " overlapping contents");
          }
          close(q + " padding", parts[0].left - box.left, box.right - parts.at(-1)!.right);
          if (parts[0].left < box.left || parts.at(-1)!.right > box.right)
            errors.push(q + " clipping");
        }
        // Check the visible text of the climate summaries, including the
        // unwrapped labels that are direct text nodes of their buttons.
        for (const c of bar.querySelectorAll<HTMLElement>("#climate-overview button")) {
          const box = c.getBoundingClientRect();
          if (!box.width) continue;
          if (!c.contains(document.elementFromPoint(cx(box), cy(box)))) errors.push(c.dataset.climate + " covered");
          if (box.left < edge) errors.push(c.dataset.climate + " overlaps by " + (edge - box.left));
          if (box.right > innerWidth || c.scrollWidth > c.clientWidth + 1)
            errors.push(c.dataset.climate + " overflow");
          edge = box.right;
          close("climate button", cy(box), axis);
          const text = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
          while (text.nextNode()) {
            if (!text.currentNode.textContent?.trim()) continue;
            const range = document.createRange();
            range.selectNodeContents(text.currentNode);
            for (const r of range.getClientRects()) {
              if (r.width && Math.abs(cy(r) - axis) > 2) errors.push(c.dataset.climate + " line break");
            }
          }
        }
        // Each control displays one row. The second coin can hide on narrow screens.
        for (const q of ["#gold-card", "#gold-income"]) {
          const box = get(q).getBoundingClientRect();
          const parts = q === "#gold-card" ? ["#gold-card > img", "#gold"] :
            ["#gold-gain", "#gold-rate > img", "#gold-rate > small"];
          let left = Infinity, right = box.left;
          for (const part of parts) {
            const node = get(part), r = node.getBoundingClientRect();
            if (!r.width && part === "#gold-rate > img") continue;
            if (!r.width || !r.height || r.top < box.top || r.bottom > box.bottom ||
                r.left < right || r.right > box.right) errors.push(part + " clipped or overlapping");
            close(part + " axis", cy(r), axis);
            left = Math.min(left, r.left);
            right = r.right;
          }
          close(q + " group", (left + right) / 2, cx(box));
        }
        for (const q of ["#gold", "#gold-gain", "#gold-rate > small", "#gems-card > strong#gems", "#charge-action > strong#charge-count"]) {
          const line = get(q);
          if (!line.getBoundingClientRect().width) errors.push(q + " hidden");
          const range = document.createRange();
          range.selectNodeContents(line);
          close(q + " text", cx(range.getBoundingClientRect()), cx(line.getBoundingClientRect()));
        }
        if (getComputedStyle(get("#gold-rate")).borderLeftWidth !== "0px")
          errors.push("stray divider");
        return errors;
      });
      expect(issues, width + " × " + height).toEqual([]);
      if (width === 1440 && example !== "small")
        await expect(page.locator("#climate-overview button:visible")).toHaveCount(2);
      if (example === "landscape") await expect(page.locator("#gold")).toHaveText("663 958");
      if (example === "millions") {
        await expect(page.locator("#gold")).toHaveText("1 907 000");
        await expect(page.locator("#gold-rate")).toHaveText("+1 397 / 9 сек");
        await expect(page.locator("#gold-income")).toHaveAccessibleName("Доход золота · +1 397 / 9 сек");
        const period = page.locator("#gold-rate > small");
        await expect(period).toHaveText(width < 500 ? /^\/\s*9\s*с(ек)?$/ : "/ 9 сек", { useInnerText: true });
        if (width === 500 || width === 770) {
          await expect(page.locator("#gold-rate > img")).toBeVisible();
          for (const q of ["#gold-card", "#gold-income"]) {
            await page.locator(q).click();
            const book = page.locator('#modal [data-book="gold"]');
            await expect(book.locator(".resource-total")).toHaveText("1 907 000");
            await expect(book.locator(".production strong")).toHaveText("+1 397 за 9 сек");
            await page.locator("#modal-close").click();
          }
        }
      }
    }
    if (example === "landscape") {
      await charge.click();
      await expect(charge).toHaveAttribute("aria-pressed", "false");
      await expect(charge.locator("#charge-count")).toHaveText("10");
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
