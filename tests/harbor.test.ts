import { describe, expect, it } from "vitest";
import { FISHING_GROUP, FISH_OFFSETS, FISH_START } from "../src/harbor/placement";
import { plan, type Site } from "../src/harbor/plan";
import { ShoalPlayer } from "../src/harbor/shoals";

const port = { x: 17, y: 15 };
const shoal: Site = { x: 17, y: 16, id: "Р13", phase: 11 };

describe("Fishing on an occupied tile", () => {
  it("only turns the boat at the wharf's front-left stall", () => {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (!dx && !dy) continue;
        const [spot] = plan(
          [{ ...shoal, x: port.x + dx, y: port.y + dy }],
          [port],
        );
        const stall = dx === 0 && dy === 1;
        expect(spot.boat).toBe(stall ? "west-seiner" : "seiner");
        expect(spot.fish).toBe(stall ? "west-stock" : "inshore");
        expect(spot.boatOffset).toEqual([0, 0]);
      }
    }
  });

  it("centres a freed shoal and preserves its species and phase", () => {
    for (const id of Object.keys(FISH_START) as Site["id"][]) {
      const water = { ...shoal, id };
      const [alone] = plan([water], []);
      expect(alone.fishOffset).toEqual(FISH_OFFSETS[id]);
      expect(alone.boatOffset).toEqual([-16, -10]);
      const [free] = plan([{ ...water, boat: false }], [port]);
      expect(free).toMatchObject({
        id,
        phase: shoal.phase,
        first: FISH_START[id],
        boat: null,
        fish: "stock",
        fishOffset: [0, 0],
      });
    }
  });

  it("keeps all other boats in place regardless of order or occupancy", () => {
    const full = plan(FISHING_GROUP, [port]);
    expect(plan([...FISHING_GROUP].reverse(), [port])).toEqual(full);
    for (let mask = 0; mask < 16; mask++) {
      const sites = FISHING_GROUP.map((site, i) => ({
        ...site,
        boat: Boolean(mask & (1 << i)),
      }));
      const next = plan(sites, [port]);
      for (const [i, spot] of next.entries()) {
        expect(spot.id).toBe(full[i].id);
        if (spot.boat) expect(spot).toEqual(full[i]);
      }
    }
  });

  it("rejects two shoals or a wharf sharing a tile", () => {
    expect(() => plan([shoal, shoal], [])).toThrow(/Duplicate/);
    expect(() => plan([shoal], [shoal])).toThrow(/wharf/);
  });

  it("keeps boat and fish in step and never crosses into another fish", () => {
    const player = new ShoalPlayer();
    const calls: number[] = [];
    const image = {
      setFrame(frame: number, size: boolean, origin: boolean) {
        expect([size, origin]).toEqual([false, false]);
        calls.push(frame);
      },
    } as unknown as Parameters<ShoalPlayer["bind"]>[0];
    player.bind(image, FISH_START.Р19, 39);
    player.bind(image, 0, 39);
    for (const frame of [0, 1, 1, 41, 42]) player.frame(frame);
    expect(calls).toEqual([159, 39, 120, 0, 121, 1]);
    player.clear();
    player.bind(image);
    player.frame(42);
    expect(calls.at(-1)).toBe(2);
  });
});
