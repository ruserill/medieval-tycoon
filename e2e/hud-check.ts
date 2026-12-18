import { expect, type Page, type TestInfo } from "@playwright/test";

// Measure the controls the player can actually touch, including a browser's
// safe area. Restrict collision checks to independent controls in one layer.
export async function checkHud(page: Page, controls: string[], info: TestInfo) {
  const result = await page.evaluate(async (selectors) => {
    await document.fonts.ready;
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)";
    document.body.append(probe);
    const css = getComputedStyle(probe);
    const safe = {
      left: parseFloat(css.paddingLeft), top: parseFloat(css.paddingTop),
      right: parseFloat(css.paddingRight), bottom: parseFloat(css.paddingBottom),
    };
    probe.remove();
    const errors: string[] = [];
    const boxes: Record<string, DOMRect> = {};
    const hits: Record<string, [number, number]> = {};
    const small: string[] = [];
    for (const selector of selectors) {
      const node = document.querySelector<HTMLElement>(selector);
      if (!node || !node.clientWidth || !node.clientHeight) {
        errors.push(selector + " missing");
        continue;
      }
      const box = node.getBoundingClientRect();
      if (box.left < safe.left - 1 || box.right > innerWidth - safe.right + 1 ||
          box.top < safe.top - 1 || box.bottom > innerHeight - safe.bottom + 1)
        errors.push(selector + " outside safe area");
      if (node.scrollWidth > node.clientWidth + 1)
        errors.push(selector + " overflow by " + (node.scrollWidth - node.clientWidth));
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      const hit = document.elementFromPoint(x, y);
      if (!node.contains(hit)) {
        const style = getComputedStyle(node);
        errors.push(selector + " covered by " + (hit?.id || hit?.tagName) +
          ", pointer-events=" + style.pointerEvents + ", z-index=" + style.zIndex);
      } else {
        // A pseudo-element can make the hit target larger than the visible box.
        // Sample through its centre along each axis, in CSS pixels.
        const extent = (dx: number, dy: number) => {
          let n = 1;
          while (node.contains(document.elementFromPoint(x + n * dx, y + n * dy))) n++;
          return n - 1;
        };
        hits[selector] = [1 + extent(-1, 0) + extent(1, 0), 1 + extent(0, -1) + extent(0, 1)];
      }
      for (const [other, r] of Object.entries(boxes))
        if (Math.min(box.right, r.right) - Math.max(box.left, r.left) > 1 &&
            Math.min(box.bottom, r.bottom) - Math.max(box.top, r.top) > 1)
          errors.push(selector + " overlaps " + other);
      boxes[selector] = box;
    }
    for (const [selector, box] of Object.entries(boxes)) {
      if (box.width >= 44 && box.height >= 44) continue;
      let nearest = "", gap = Infinity;
      for (const [other, r] of Object.entries(boxes)) {
        if (selector === other) continue;
        const d = Math.hypot(Math.max(box.left - r.right, r.left - box.right, 0),
          Math.max(box.top - r.bottom, r.top - box.bottom, 0));
        if (d < gap) { gap = d; nearest = other; }
      }
      small.push(selector + " " + Math.round(box.width) + "×" + Math.round(box.height) +
        (nearest ? ", " + gap.toFixed(1) + "px to " + nearest : ""));
    }
    const canvas = document.querySelector<HTMLCanvasElement>("#game canvas")!;
    const renderer = canvas.getContext("2d") ? "Canvas" :
      canvas.getContext("webgl2") || canvas.getContext("webgl") ? "WebGL" : "unknown";
    return {
      errors, small, hits, safe, renderer, viewport: [innerWidth, innerHeight],
      boxes: Object.fromEntries(Object.entries(boxes).map(([id, box]) => [id, box.toJSON()])),
    };
  }, controls);
  const label = result.renderer + " " + result.viewport.join("×");
  await info.attach(label, { body: JSON.stringify(result), contentType: "application/json" });
  if (result.small.length)
    info.annotations.push({ type: "targets below 44px", description: label + " " + result.small.join(", ") });
  expect(result.renderer).not.toBe("unknown");
  if (process.env.TEST_CANVAS === "1") expect(result.renderer).toBe("Canvas");
  expect(result.errors, label).toEqual([]);
  return result;
}
