// Both GDD SimplifiedNumber variants use the same rounding steps.
// Boundaries are strict, and the missing 10,000 step is intentional.
const steps = [
  [1e11, 1e10], [1e10, 1e9], [1e9, 1e8], [1e8, 1e7],
  [1e7, 1e6], [1e6, 1e5], [1e4, 1e3], [1e3, 1e2],
] as const;

export function simplifiedNumber(value: number, scale: 1 | 10 = 1) {
  for (const [above, step] of steps)
    if (value > above * scale) return Math.round(value / step) * step;
  return value;
}

export function roundedAmount(value: number) {
  return simplifiedNumber(Math.round(value), 10);
}
