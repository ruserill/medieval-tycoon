// Only the visual clock is paced here. Harvests, spending and repeat taps
// use their own elapsed time and always run at normal speed.
export const ECO_IDLE_MS = 15_000;
export type Motion = "still" | "detail" | "traffic";

export function frameRate(
  motion: Motion,
  mobile: boolean,
  economy: boolean,
  idleFor: number,
  busy: boolean,
) {
  if (busy) return mobile || economy ? 30 : 60;
  if (motion === "still" || (economy && idleFor >= ECO_IDLE_MS)) return 0;
  if (economy) return 8;
  if (motion === "detail") return 8;
  return mobile ? (idleFor >= 30_000 ? 8 : 15) : 30;
}

// Keep the fractional remainder. Waiting a whole interval after every RAF
// would make 59.94 Hz displays miss every second frame at a 30 Hz target.
export class FrameClock {
  private due = 0;
  private last?: number;
  private rate = 0;
  public reset() {
    this.due = this.rate = 0;
    this.last = undefined;
  }

  // Let an idle scene sleep until the next display refresh near the deadline.
  public delay(now: number) {
    return Math.max(0, Math.ceil(this.due - now));
  }

  public next(time: number, rate: number): number | undefined {
    if (!rate) return;
    if (rate !== this.rate || time < (this.last ?? 0)) this.due = time;
    this.rate = rate;
    if (time < this.due - 0.6) return;
    const period = 1000 / rate;
    this.due = Math.max(this.due + period, time + period / 2);
    const delta = this.last === undefined ? 1000 / 60 : time - this.last;
    this.last = time;
    return Math.max(0, Math.min(delta, 200));
  }
}
