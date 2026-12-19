import { describe, expect, it } from "vitest";
import {
  type State,
  type Tile,
  build,
  canReveal,
  directions,
  fleet,
  getTile,
  isConnected,
  newGame,
  reveal,
  revealError,
  stats,
  touchesBorder,
  WATER_ACCESS_HINT,
} from "../src/game.ts";
import { parseSave, serialize } from "../src/save.ts";
import { tilePanel } from "../src/ui.ts";

const at = (s: State, x: number, y: number) => getTile(s, x, y)!;
function open(s: State, t: Tile) {
  if (!t.revealed) s.explored++;
  t.revealed = true;
}

describe("water before a port", () => {
  it.each(["sea", "lake"] as const)("requires revealed land on a side of the %s cell", (biome) => {
    const s = newGame(100, 7);
    s.level = 23; // The level alone never replaces a port.
    const t = at(s, 7, 7);
    Object.assign(t, { terrain: "water", biome, revealed: false });
    for (const [dx, dy] of directions) {
      const n = at(s, t.x + dx, t.y + dy);
      Object.assign(n, { revealed: true, terrain: "water", biome });
    }
    for (const dx of [-1, 1]) for (const dy of [-1, 1])
      Object.assign(at(s, t.x + dx, t.y + dy), { terrain: "grass", revealed: true });
    expect(touchesBorder(s, t)).toBe(true);
    expect(canReveal(s, t)).toBe(false);
    for (const [dx, dy] of directions) {
      const n = at(s, t.x + dx, t.y + dy);
      Object.assign(n, { terrain: "water", biome: "river", building: "bridge" });
      expect(canReveal(s, t)).toBe(false);
      delete n.building;
      expect(canReveal(s, t)).toBe(false);
      Object.assign(n, { terrain: "grass", biome: "coast", revealed: false });
      expect(canReveal(s, t)).toBe(false);
      n.revealed = true;
      expect(canReveal(s, t)).toBe(true);
      Object.assign(n, { terrain: "water", biome });
    }
  });

  it.each([
    [1, 16, 1, 17, 1, 18, "sea"],
    [9, -10, 9, -9, 9, -8, "lake"],
  ] as const)("opens only one row from bank (%i, %i) on a generated map", (bx, by, x, y, dx, dy, biome) => {
    const s = newGame(100, 7);
    s.resources.gold = 500000;
    const bank = at(s, bx, by);
    expect(bank.terrain).not.toBe("water");
    open(s, bank);
    const first = at(s, x, y);
    const second = at(s, dx, dy);
    expect([first.biome, second.biome]).toEqual([biome, biome]);
    while (!first.revealed) expect(reveal(s, first)).toBeNull();
    expect(touchesBorder(s, second)).toBe(true);
    expect(canReveal(s, second)).toBe(false);
    s.gems.charges = 5;
    s.chargeMode = true;
    const saved = serialize(s);
    for (let i = 0; i < 4; i++) expect(reveal(s, second)).toBe(WATER_ACCESS_HINT);
    expect(s.gems.charges).toBe(5);
    expect(serialize(s)).toBe(saved);
    const view = tilePanel(s, second, "inspect", stats(s), undefined, 1);
    expect(view.actions).toContain(WATER_ACCESS_HINT);
    expect(view.actions).not.toContain('data-action="reveal"');
    expect(view.actions).not.toContain("build-cost");
    const reload = parseSave(saved)!;
    expect(at(reload, x, y).revealed).toBe(true);
    expect(revealError(reload, at(reload, dx, dy))).toBe(WATER_ACCESS_HINT);
  });

  it("allows an inland river to continue but stops when a channel becomes open sea", () => {
    const s = newGame(100, 6);
    const river = at(s, 0, 15);
    open(s, at(s, 0, 14));
    expect(river.biome).toBe("river");
    expect(canReveal(s, river)).toBe(true);
    open(s, river);
    const mouth = at(s, 0, 16);
    expect(mouth.biome).toBe("sea");
    expect(canReveal(s, mouth)).toBe(false);
    open(s, at(s, 1, 15));
    expect(canReveal(s, mouth)).toBe(false);
    open(s, at(s, -1, 17));
    expect(canReveal(s, at(s, 0, 17))).toBe(false);
    open(s, at(s, -3, 16));
    expect(canReveal(s, at(s, -2, 16))).toBe(true);
  });
});

it("reaches both islands through the new harbour with ordinary level 15 shipyards", () => {
  let s = newGame(100, 6);
  s.level = 15;
  s.resources.gold = 1_000_000;
  s.resources.wood = 4500;
  const survey = (x: number, y: number, site?: "road" | "shipyard") => {
    const t = at(s, x, y);
    while (!t.revealed) expect(reveal(s, t)).toBeNull();
    if (site) expect(build(s, t, site)).toBeNull();
  };
  // Follow the bank around the vein, then cross the inlet in four steps.
  for (let y = 0; y <= 8; y++) survey(-2, y, "road");
  for (let y = 8; y <= 15; y++) survey(-3, y, "road");
  survey(-2, 15, "road");
  survey(-2, 16, "shipyard");
  expect(fleet(s).radius).toBe(6);
  for (let y = 17; y < 20; y++) survey(-2, y);
  survey(-2, 20, "shipyard");
  survey(-2, 21, "road");
  s = parseSave(serialize(s))!;
  // The seven steps east require the extra range from the first landing.
  expect(fleet(s).radius).toBe(7);
  for (let x = -1; x < 5; x++) survey(x, 20);
  survey(5, 20, "shipyard");
  survey(6, 20, "road");
  const copy = parseSave(serialize(s))!;
  expect(fleet(copy).radius).toBe(8);
  expect(isConnected(copy, at(copy, -2, 21))).toBe(true);
  expect(isConnected(copy, at(copy, 6, 20))).toBe(true);
});
