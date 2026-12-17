import type Phaser from "phaser";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Restoration } from "../src/restoration.ts";

function effects() {
  const ink = {
    clear: vi.fn().mockReturnThis(),
    setDepth: vi.fn().mockReturnThis(),
    fillStyle: vi.fn().mockReturnThis(),
    lineStyle: vi.fn().mockReturnThis(),
    beginPath: vi.fn().mockReturnThis(),
    moveTo: vi.fn().mockReturnThis(),
    lineTo: vi.fn().mockReturnThis(),
    closePath: vi.fn().mockReturnThis(),
    fillPath: vi.fn().mockReturnThis(),
    strokePath: vi.fn().mockReturnThis(),
    fillRect: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
  };
  const graphics = vi.fn(() => ink);
  const scene = { add: { graphics } } as unknown as Phaser.Scene;
  const pulses = new Restoration();
  const clock = vi.spyOn(performance, "now").mockReturnValue(0);
  function frame(ms: number, visible = true) {
    clock.mockReturnValue(ms);
    ink.fillStyle.mockClear();
    ink.fillRect.mockClear();
    pulses.update(visible);
    // One green fill per cross, separate from the rim and highlight.
    return ink.fillStyle.mock.calls.filter(([colour]) => colour === 0x69ea55)
      .length;
  }
  return { ink, graphics, scene, pulses, frame };
}

describe("restoration feedback", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });
  it.each([
    [false, 3, 470],
    [true, 5, 660],
  ] as const)(
    "raises crosses over their tile and releases the effect (complete=%s)",
    (complete, count, duration) => {
      const { ink, scene, pulses, frame } = effects();
      pulses.add(scene, 142, 317, complete);
      expect(frame(140)).toBe(count);
      const [, y] = ink.fillRect.mock.calls[0];
      expect(frame(300)).toBe(count);
      expect(ink.fillRect.mock.calls[0][1]).toBeLessThan(y);
      expect(frame(duration)).toBe(0);
      expect(ink.destroy).toHaveBeenCalledOnce();
      frame(3000);
      expect(ink.clear).toHaveBeenCalledTimes(3);
    },
  );
  it("limits a long hold to one shared layer and drops it on disabling motion or entering the atlas", () => {
    const { ink, graphics, scene, pulses, frame } = effects();
    for (let i = 0; i < 30; i++) pulses.add(scene, i, 0, true);
    expect(graphics).toHaveBeenCalledOnce();
    expect(frame(200)).toBe(5 * 5);
    expect(frame(201, false)).toBe(0);
    expect(ink.destroy).toHaveBeenCalledOnce();
    expect(frame(205)).toBe(0);
  });
});
