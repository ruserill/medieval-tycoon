import { describe, expect, it } from "vitest";
import source from "../scripts/study-icons.json?raw";
import {
  CHAPTER_LEVELS,
  IMPROVEMENTS,
  improvementIds,
  newGame,
} from "../src/game";
import { GEM_STRENGTH_LEVEL } from "../src/gems";
import { levelUpPanel } from "../src/promotion";
import { studyIcon, type StudyIcon } from "../src/study-icons";
import { improvementsMenu, studyConfirmation } from "../src/ui";

const keys: StudyIcon[] = [...improvementIds, "gemStrength"];

describe("council emblems", () => {
  it("keeps a unique hand-drawn silhouette for every study, even outside the chapter", () => {
    const { frames } = JSON.parse(source) as {
      frames: { name: string; rows: string[] }[];
    };
    expect(frames.map((f) => f.name).sort()).toEqual([...keys].sort());
    const shapes = new Set<string>();
    for (const { name, rows } of frames) {
      expect(rows, name).toHaveLength(28);
      expect(
        rows.every((row) => /^\..{26}\.$/.test(row)),
        name,
      ).toBe(true);
      expect(rows[0] + rows[27], name).toBe(".".repeat(56));
      const shape = rows.join("").replace(/[^.]/g, "#");
      expect(shape, name).toContain("#");
      shapes.add(shape);
    }
    expect(shapes.size).toBe(keys.length);
  });

  it("identifies each unlock with the same icon in the council and the notice", () => {
    const state = newGame(0, 7);
    state.level = CHAPTER_LEVELS;
    const menu = improvementsMenu(state);
    for (const key of keys) {
      const level =
        key === "gemStrength" ? GEM_STRENGTH_LEVEL : IMPROVEMENTS[key].level;
      const available = key !== "dailySkips" && level <= CHAPTER_LEVELS;
      expect(menu.includes(studyIcon(key)), key).toBe(available);
      if (available)
        expect(levelUpPanel({ ...state, level }, "town")).toContain(
          studyIcon(key),
        );
    }
  });

  it("keeps the original confirmation, purchase and filter rules", () => {
    const state = newGame(0, 7);
    state.level = 2;
    expect(improvementsMenu(state)).toContain(studyIcon("collector"));
    expect(improvementsMenu(state)).not.toContain(studyIcon("discount"));
    state.improvements.purse = IMPROVEMENTS.purse.max;
    state.hideCompletedStudies = true;
    expect(improvementsMenu(state)).not.toContain(studyIcon("purse"));
    state.level = 4;
    const dialog = studyConfirmation(state, "discount", 0, 150);
    expect(dialog).toContain(studyIcon("discount"));
    expect(dialog).not.toContain(studyIcon("gemStrength"));
  });
});
