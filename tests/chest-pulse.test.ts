import { describe, expect, it, vi } from "vitest";
import { ChestPulses, chestPulseAllowed, pulseFrame } from "../src/chest-pulse";
import type { Tile } from "../src/world";

type Sprite = Parameters<ChestPulses["add"]>[1];
function marker() {
  const image = {
    visible: true,
    frame: { name: 0 },
    setFrame: vi.fn((index: number) => { image.frame.name = index; }),
    setVisible: (show: boolean) => { image.visible = show; },
  };
  return image as unknown as Sprite;
}

describe("double wave on treasure", () => {
  it("plays 16 frames once every five seconds, including after a long pause", () => {
    for (const ms of [0, 5_000, 10_000, 15_000, 1_505_000]) {
      expect(pulseFrame(ms)).toBe(0);
      expect(pulseFrame(ms + 539)).toBe(5);
      expect(pulseFrame(ms + 540)).toBe(6);
      expect(pulseFrame(ms + 1439)).toBe(15);
      expect(pulseFrame(ms + 1440)).toBe(-1);
      expect(pulseFrame(ms + 4999)).toBe(-1);
    }
  });
  it("keeps the original deadline on redraw and clears the ring on pickup", () => {
    const tile: Tile = { x: 0, y: 52, terrain: "water", revealed: false, find: "chest-rich" };
    const waves = new ChestPulses();
    const first = marker();
    waves.add(tile, first, 20);
    waves.update(570);
    waves.update(585);
    expect(first.setFrame).toHaveBeenCalledExactlyOnceWith(6);
    expect(first.visible).toBe(true);
    expect(waves.idleDelay(1460)).toBe(0);
    waves.update(1460);
    expect(first.visible).toBe(false);
    expect(waves.idleDelay(1460)).toBe(3560);
    waves.reset();
    expect(waves.idleDelay(3000)).toBe(Infinity);
    const second = marker();
    waves.add(tile, second, 3000);
    expect(waves.idleDelay(3000)).toBe(2020);
    waves.update(5560);
    expect(second.visible).toBe(true);
    expect(second.setFrame).toHaveBeenCalledWith(6);
    delete tile.find;
    waves.update(5561);
    expect(second.visible).toBe(false);
    expect(waves.idleDelay(5561)).toBe(Infinity);
    waves.update(10560);
    expect(second.visible).toBe(false);
  });
  it("only wakes for the next uncollected chest", () => {
    const waves = new ChestPulses();
    const a: Tile = { x: 1, y: 1, terrain: "grass", revealed: false, find: "chest" };
    const b: Tile = { ...a, x: 2, find: "chest-rare" };
    waves.add(a, marker(), 0);
    waves.add(b, marker(), 8000);
    expect(waves.idleDelay(9500)).toBe(500);
    delete a.find;
    expect(waves.idleDelay(9500)).toBe(3500);
    delete b.find;
    expect(waves.idleDelay(9500)).toBe(Infinity);
  });
  it("only hints at ordinary and rare chests in unsurveyed fog", () => {
    const tile: Tile = { x: 8, y: -3, terrain: "grass", revealed: false };
    for (const find of ["chest", "chest-rare"] as const) {
      expect(chestPulseAllowed({ ...tile, find }, false)).toBe(true);
      expect(chestPulseAllowed({ ...tile, find, terrain: "water" }, false)).toBe(true);
      expect(chestPulseAllowed({ ...tile, find, x: 0, y: 52 }, false)).toBe(false);
    }
    const rich: Tile = { ...tile, terrain: "water", find: "chest-rich" };
    expect(chestPulseAllowed(rich, false)).toBe(false);
    expect(chestPulseAllowed({ ...rich, x: 0, y: 52 }, false)).toBe(false);
    expect(chestPulseAllowed({ ...rich, x: 0, y: 52 }, true)).toBe(true);
    for (const find of [undefined, "wreck-cart", "monument", "ruin-small"] as const)
      for (const seen of [false, true])
        expect(chestPulseAllowed({ ...tile, find }, seen)).toBe(false);
  });
  it("keeps a single wave in phase when a hidden chest enters scouting range", () => {
    const tile: Tile = { x: 4, y: 5, terrain: "forest", revealed: false, find: "chest" };
    const waves = new ChestPulses();
    const mist = marker();
    if (chestPulseAllowed(tile, false)) waves.add(tile, mist, 120);
    waves.update(600);
    expect(mist.setFrame).toHaveBeenCalledExactlyOnceWith(5);
    waves.reset();
    const scouted = marker();
    if (chestPulseAllowed(tile, true)) waves.add(tile, scouted, 650);
    waves.update(660);
    expect(mist.setFrame).toHaveBeenCalledTimes(1);
    expect(scouted.setFrame).toHaveBeenCalledExactlyOnceWith(6);
    waves.update(1_560);
    expect(waves.idleDelay(1_560)).toBe(3_560);
  });
  it("does not keep power saving awake for a chest outside the camera", () => {
    const tile: Tile = { x: 7, y: -5, terrain: "grass", revealed: false, find: "chest-rare" };
    let visible = false;
    const waves = new ChestPulses(() => visible);
    const ring = marker();
    waves.add(tile, ring, 0);
    waves.update(540);
    expect(ring.visible).toBe(false);
    expect(waves.idleDelay(540)).toBe(Infinity);
    visible = true;
    expect(waves.idleDelay(4_999)).toBe(1);
    expect(waves.idleDelay(5_000)).toBe(0);
    waves.update(5_540);
    expect(ring.setFrame).toHaveBeenCalledExactlyOnceWith(6);
    visible = false;
    waves.update(5_640);
    expect(ring.visible).toBe(false);
    expect(waves.idleDelay(10_000)).toBe(Infinity);
  });
});
