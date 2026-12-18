import { describe, expect, it, vi } from "vitest";
import { ChestPulses, pulseFrame } from "../src/chest-pulse";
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
  it("plays 16 frames once every 15 seconds, including after a long pause", () => {
    for (const ms of [0, 15_000, 30_000, 1_500_000]) {
      expect(pulseFrame(ms)).toBe(0);
      expect(pulseFrame(ms + 539)).toBe(5);
      expect(pulseFrame(ms + 540)).toBe(6);
      expect(pulseFrame(ms + 1439)).toBe(15);
      expect(pulseFrame(ms + 1440)).toBe(-1);
      expect(pulseFrame(ms + 14999)).toBe(-1);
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
    expect(waves.idleDelay(1460)).toBe(13560);
    waves.reset();
    expect(waves.idleDelay(3000)).toBe(Infinity);
    const second = marker();
    waves.add(tile, second, 3000);
    expect(waves.idleDelay(3000)).toBe(12020);
    waves.update(15560);
    expect(second.visible).toBe(true);
    expect(second.setFrame).toHaveBeenCalledWith(6);
    delete tile.find;
    waves.update(15561);
    expect(second.visible).toBe(false);
    expect(waves.idleDelay(15561)).toBe(Infinity);
    waves.update(30560);
    expect(second.visible).toBe(false);
  });
  it("only wakes for the next uncollected chest", () => {
    const waves = new ChestPulses();
    const a: Tile = { x: 1, y: 1, terrain: "grass", revealed: false, find: "chest" };
    const b: Tile = { ...a, x: 2, find: "chest-rare" };
    waves.add(a, marker(), 0);
    waves.add(b, marker(), 8000);
    expect(waves.idleDelay(9500)).toBe(5500);
    delete a.find;
    expect(waves.idleDelay(9500)).toBe(13500);
    delete b.find;
    expect(waves.idleDelay(9500)).toBe(Infinity);
  });
});
