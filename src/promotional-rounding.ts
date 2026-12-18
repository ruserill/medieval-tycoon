// GDD SimplifiedNumber2(value, 10) used by promotions and the stone lot.
// Boundaries are strict. The jump from 1,000 to 100,000 is intentional.
const steps = [
  [1e12, 1e10], [1e11, 1e9], [1e10, 1e8], [1e9, 1e7],
  [1e8, 1e6], [1e7, 1e5], [1e5, 1e3], [1e4, 1e2],
] as const;

export function roundedAmount(value: number) {
  const whole = Math.round(value);
  for (const [above, step] of steps)
    if (whole > above) return Math.round(whole / step) * step;
  return whole;
}
