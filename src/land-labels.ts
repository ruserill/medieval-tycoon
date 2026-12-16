// Every coordinate here is in map space, before camera scaling.
export type LandLabel = {
  x: number;
  y: number;
  width: number;
  meter: boolean;
  courtyard?: boolean;
  nearRoof?: boolean;
  meterOnly?: boolean;
};

export type LabelObstacle = {
  x: number;
  half: number;
  top: number;
  bottom: number;
};

function box(item: LandLabel, x: number, y: number, compact: boolean) {
  return {
    x,
    y,
    half: item.width / 2 + 1,
    top: y - (item.meterOnly ? 4 : compact || !item.meter ? 11 : 14),
    bottom: y + (item.meterOnly ? 4 : compact || !item.meter ? 11 : 15),
    compact,
    hidden: false,
  };
}

function overlaps(a: LabelObstacle, b: LabelObstacle) {
  return (
    Math.abs(a.x - b.x) < a.half + b.half + 2 &&
    a.top < b.bottom + 2 &&
    b.top < a.bottom + 2
  );
}

// Search the plot first. For a price directly behind a roof, try above
// its peak. Limit sideways movement so quotes never swap columns.
const offsets: [number, number][] = [];
for (let dy = -72; dy <= 16; dy += 4)
  for (let dx = -24; dx <= 24; dx += 4)
    if ((dx || dy) && (dy < -16 || Math.abs(dx) + 2 * Math.abs(dy) <= 36))
      offsets.push([dx, dy]);
offsets.sort(([a, b], [c, d]) => a * a + 2 * b * b - c * c - 2 * d * d);

export function landLabels(
  items: LandLabel[],
  art: readonly LabelObstacle[] = [],
) {
  // Adjacent rows are 24 px apart. Reserve a compact slot on every
  // plot before allowing another quote to move or use a taller bar.
  const places = items.map((i) => box(i, i.x, i.y, i.meter && !i.meterOnly));
  items.forEach((item, index) => {
    const { x, y, courtyard, nearRoof } = item;
    const fits = (a: LabelObstacle) =>
      !places.some((b, i) => i !== index && !b.hidden && overlaps(a, b)) &&
      !art.some((b) => overlaps(a, b));
    const preferred = nearRoof
      ? box(item, x + Math.sign(x) * 17, y - 27, false)
      : box(item, x, y + (courtyard ? 18 : 0), false);
    if (fits(preferred)) {
      places[index] = preferred;
      return;
    }
    const centered = box(item, x, y, false);
    if ((nearRoof || courtyard) && fits(centered)) {
      places[index] = centered;
      return;
    }
    if (fits(places[index])) return;
    for (const [dx, dy] of offsets) {
      const proposed = box(item, x + dx, y + dy, false);
      if (fits(proposed)) {
        places[index] = proposed;
        return;
      }
      if (item.meter && !item.meterOnly) {
        const small = box(item, x + dx, y + dy, true);
        if (fits(small)) {
          places[index] = small;
          return;
        }
      }
    }
    // A dense cluster may have no legible space. The inspector still
    // provides the exact cost and progress.
    places[index].hidden = true;
  });
  return places;
}
