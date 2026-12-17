import { describe, it, expect } from "vitest";
import { playCampaign } from "./campaign.ts";
import { parseSave, serialize } from "../src/save.ts";
import { stats } from "../src/game.ts";

describe("new kingdoms", () => {
  it.each([1, 7, 96, 9999])(
    "reaches 11 with no gifts or edits on generated map %i",
    (seed) => {
      const { state, report } = playCampaign(seed);
      expect(report.map((r) => r.level)).toEqual([
        2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
      ]);
      expect(report[0]).toMatchObject({ taps: 40, wood: 0, food: 0, cells: 4 });
      expect(report[2].connected).toBeGreaterThanOrEqual(3);
      expect(report[3].forests).toBeGreaterThanOrEqual(25);
      expect(report[4].cells).toBeGreaterThanOrEqual(60);
      expect(report[5].connected).toBeGreaterThanOrEqual(5);
      expect(report[7].connected).toBeGreaterThanOrEqual(7);
      expect(report[8].towns).toBeGreaterThanOrEqual(10);
      // The starting ten plus the award on chest 26, 126, … after level 3.
      const milestone = Math.floor((state.finds!.opened + 74) / 100);
      expect(state.gems.balance).toBe(10 + 5 * milestone);
      expect(state.gems.rank).toBe(0);
      const restored = parseSave(serialize(state))!;
      expect(restored.level).toBe(11);
      expect(stats(restored).income).toEqual(stats(state).income);
    },
    15000,
  );
});
