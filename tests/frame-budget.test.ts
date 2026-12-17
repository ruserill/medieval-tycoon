import { describe, expect, it } from "vitest";
import { frameRate, FrameClock, ECO_IDLE_MS } from "../src/frame-budget";

describe("on-demand scene rendering", () => {
  it("stops for still maps and after 15 seconds in battery saver, while allowing gestures", () => {
    expect(ECO_IDLE_MS).toBe(15000);
    for (const mobile of [true, false]) {
      expect(frameRate("still", mobile, false, 0, false)).toBe(0);
      expect(frameRate("detail", mobile, true, 14999, false)).toBe(8);
      expect(frameRate("traffic", mobile, true, 15000, false)).toBe(0);
      expect(frameRate("traffic", mobile, true, 80000, true)).toBe(30);
      expect(frameRate("still", mobile, false, 0, true)).toBe(mobile ? 30 : 60);
      expect(frameRate("detail", mobile, false, 40000, false)).toBe(8);
    }
    expect(frameRate("traffic", true, false, 29999, false)).toBe(15);
    expect(frameRate("traffic", true, false, 30000, false)).toBe(8);
    expect(frameRate("traffic", false, false, 30000, false)).toBe(30);
  });
  it.each([59.94, 60, 90, 120, 144])(
    "paces a %s Hz display without losing alternate frames",
    (hz) => {
      for (const fps of [8, 15, 30, 60]) {
        const clock = new FrameClock();
        let displayed = 0;
        for (let n = 0; n < hz * 60; n++)
          if (clock.next((1000 * n) / hz, fps) !== undefined) displayed++;
        expect(Math.abs(displayed - Math.min(fps, hz) * 60)).toBeLessThan(2);
      }
    },
  );
  it("skips unused calls and bounds the first delta after sleep, resize or a dropped frame", () => {
    const clock = new FrameClock();
    expect(clock.next(0, 8)).toBeCloseTo(1000 / 60);
    expect(clock.delay(10)).toBe(115);
    expect(clock.delay(150)).toBe(0);
    expect(clock.next(9, 8)).toBeUndefined();
    expect(clock.next(10, 30)).toBe(10);
    expect(clock.next(15, 0)).toBeUndefined();
    expect(clock.next(8000, 30)).toBe(200);
    expect(clock.next(8010, 30)).toBeUndefined();
    clock.reset();
    expect(clock.next(80000, 30)).toBeCloseTo(1000 / 60);
    expect(clock.next(0, 30)).toBe(0);
  });
});
