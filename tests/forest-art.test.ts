import { describe, it, expect } from "vitest";
import { demoGrowth } from "../src/demo.ts";
import { getTile } from "../src/game.ts";
import { forestStems } from "../src/forest-art.ts";
import { forestTexture } from "../src/forest-textures.ts";
import { forestPanel } from "../src/goods-ui.ts";
import { clearancePanel } from "../src/ui.ts";

describe("woodland silhouettes", () => {
  for (const kind of ["forest", "pines"] as const) {
    it(`keeps the tree count and footprint consistent across every ${kind} variant`, () => {
      for (let variant = 0; variant < 3; variant++) {
        for (const [index, count] of [1, 3, 5, 9, 11].entries()) {
          const trees = forestStems(kind, variant, index + 1);
          for (const [x, y, , key] of trees) {
            if (kind === "pines") expect(key).toBe("spruce");
            else expect(["oak", "linden"]).toContain(key);
            expect(Math.abs(x) + 2 * Math.abs(y)).toBeLessThan(48);
          }
          expect(trees).toHaveLength(count);
          if (count <= 5) {
            for (const [i, [x, y]] of trees.entries())
              for (const [a, b] of trees.slice(0, i))
                expect(Math.hypot(x - a, y - b)).toBeGreaterThan(16);
          } else {
            // Mature woods span both the left/right and front/back of a diamond.
            for (const side of [-1, 1]) {
              expect(trees.some(([x]) => side * x >= 30)).toBe(true);
              expect(trees.some(([, y]) => side * y >= 4)).toBe(true);
            }
            if (count === 11)
              expect(trees.filter(([, , width]) => width > 60)).toHaveLength(1);
          }
        }
      }
    });
  }

  it("shows a grove's actual conifers and arrangement in both confirmation dialogs", () => {
    const s = demoGrowth(206);
    const t = getTile(s, -3, -5)!;
    t.biome = "grove";
    const current = forestTexture(t);
    expect(current).toMatch(/^pines(-[12])?$/);
    expect(forestTexture(t, 2)).toBe(current.replace("pines", "pines2"));
    const growth = forestPanel(s, t);
    expect(growth).toContain(`data-art="${current}"`);
    expect(growth).toContain(`data-art="${forestTexture(t, 2)}"`);
    t.forestLevel = 3;
    expect(clearancePanel(s, t)).toContain(`data-art="${forestTexture(t)}"`);
    t.biome = undefined;
    expect(forestTexture(t)).toBe(current.replace("pines", "forest3"));
  });
});
