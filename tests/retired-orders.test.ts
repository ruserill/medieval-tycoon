import { describe, expect, it } from "vitest";
import { newGame, getTile, tileIndex, reveal, OFFLINE_CAP } from "../src/game";
import { parseSave, restore, serialize } from "../src/save";

describe("retired scout orders", () => {
  it.each([
    { budget: 1000 },
    { budget: 2000, target: tileIndex(0, 4) },
    { budget: 15000, target: tileIndex(0, 2) },
  ])(
    "ignores an old order %o without spending or refunding its budget",
    (expedition) => {
      const s = newGame(0, 7);
      s.level = 5;
      expect(reveal(s, getTile(s, 0, 1)!)).toBeNull();
      const raw = serialize(s);
      const previous = JSON.stringify({ ...JSON.parse(raw), expedition });
      expect(serialize(parseSave(previous)!)).toEqual(raw);
      const elapsed = OFFLINE_CAP * 1000;
      const expected = restore(raw, elapsed);
      const migrated = restore(previous, elapsed);
      expect(migrated.invalid).toBe(false);
      expect(migrated.offline.gold).toBeGreaterThan(0);
      expect(migrated.state.explored).toBe(s.explored);
      expect(migrated.state.resources).toEqual(expected.state.resources);
      expect(serialize(migrated.state)).toEqual(serialize(expected.state));
      expect(migrated.state).not.toHaveProperty("expedition");
      const next = restore(serialize(migrated.state), elapsed * 2);
      expect(next.state.explored).toBe(s.explored);
    },
  );
});
