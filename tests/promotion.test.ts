import { describe, expect, it } from "vitest";
import {
  BUILDINGS,
  RELEASE_LEVEL,
  FORESTS,
  IMPROVEMENTS,
  LEVEL_NAMES,
  UNLOCK,
  emptyResearch,
  improvementIds,
  newGame,
  residents,
  tapGold,
  townGold,
  type Buildable,
} from "../src/game";
import { number } from "../src/goods-ui";
import { GEM_STRENGTH_LEVEL } from "../src/gems";
import { levelUpPanel } from "../src/promotion";
import { demoFor, demoGrowth } from "../src/demo";

describe("capital level-up notice", () => {
  for (let level = 2; level <= RELEASE_LEVEL; level++)
    it(`shows only new construction, effects and improvements at level ${level}`, () => {
      const state = newGame();
      state.level = level;
      const view = levelUpPanel(state, "town-demo");
      expect(view).toContain(
        `<h2 id="level-title">${LEVEL_NAMES[level - 1]}</h2>`,
      );
      expect(view).toContain(`data-art="town-demo"`);
      for (const id of improvementIds) {
        const row = IMPROVEMENTS[id];
        expect(view.includes(`<strong>${row.name}</strong>`)).toBe(
          row.level === level && id !== "dailySkips",
        );
        if (row.level === level && id !== "dailySkips")
          expect(view).toContain(row.detail);
      }
      expect(view.includes("Самоцветная кирка")).toBe(
        level === GEM_STRENGTH_LEVEL,
      );
      for (const id of Object.keys(UNLOCK) as Buildable[]) {
        const name = id === "road" ? "Дороги и мосты" : BUILDINGS[id].name;
        expect(view.includes(`<strong>${name}</strong>`)).toBe(
          UNLOCK[id] === level,
        );
      }
      expect(view.includes(FORESTS[2].name)).toBe(level === FORESTS[2].unlock);
      expect(view).toContain(
        `${townGold(level - 1, true)} <i>→</i> <b>${townGold(level, true)}</b>`,
      );
      expect(view).toContain(
        `${number(residents(level - 1))} <i>→</i> <b>${number(residents(level))}</b>`,
      );
      expect(view).not.toMatch(/undefined|NaN/);
    });

  it("uses connected towns and current upgrades on both sides of the comparison", () => {
    const s = demoGrowth(9);
    s.improvements.purse = 3;
    s.improvements.collector = 1;
    const old = { ...s, level: 8 };
    const before = JSON.stringify(s);
    expect(levelUpPanel(s, "town")).toContain(
      `${tapGold(old)} <i>→</i> <b>${tapGold(s)}</b>`,
    );
    expect(JSON.stringify(s)).toBe(before);
  });
  it("omits rift filling on old maps without rifts", () => {
    const s = newGame(0, 0);
    s.level = 18;
    s.geography = 3;
    const view = levelUpPanel(s, "town");
    expect(view).not.toContain(IMPROVEMENTS.riftFill.name);
    expect(view).toContain(IMPROVEMENTS.doubleStrength.name);
  });
  it("explains the prerequisite and skips a fully researched item from an older save", () => {
    const s = demoGrowth(10);
    s.improvements = emptyResearch();
    expect(levelUpPanel(s, "town")).toContain("Сначала изучите артель");
    s.improvements.strength = 1;
    s.improvements.guild = IMPROVEMENTS.guild.max;
    const view = levelUpPanel(s, "town");
    expect(view).not.toContain("Сначала изучите артель");
    expect(view).not.toContain(IMPROVEMENTS.guild.name);
  });
  it("keeps the preview between level 2 and the public level cap", () => {
    expect(demoFor("promotion")?.state.level).toBe(8);
    expect(demoFor("promotion", 2)?.state.level).toBe(2);
    expect(demoFor("promotion", 99)?.state.level).toBe(RELEASE_LEVEL);
  });
});
