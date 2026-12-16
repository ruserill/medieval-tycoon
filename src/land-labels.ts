// At 2:1, adjacent rows are 24 pixels apart. Reserve a compact position
// on every plot before giving any label extra height or a roof offset.
export type LandLabel = {
  x: number;
  y: number;
  width: number;
  meter: boolean;
  courtyard: boolean;
  nearRoof: boolean;
};
function box(item: LandLabel, x: number, y: number, compact: boolean) {
  return {
    x,
    y,
    half: item.width / 2 + 1,
    top: y - (compact || !item.meter ? 11 : 14),
    bottom: y + (compact || !item.meter ? 11 : 15),
    compact,
  };
}
type Box = ReturnType<typeof box>;

export function landLabels(items: LandLabel[]) {
  const places = items.map((i) => box(i, i.x, i.y, i.meter));
  items.forEach((item, index) => {
    const { x, y, courtyard, nearRoof } = item;
    const fits = (a: Box) =>
      !places.some(
        (b, i) =>
          i !== index &&
          Math.abs(a.x - b.x) < a.half + b.half + 2 &&
          a.top < b.bottom + 2 &&
          b.top < a.bottom + 2,
      );
    const preferred = nearRoof
      ? box(item, x + Math.sign(x) * 17, y - 27, false)
      : box(item, x, y + (courtyard ? 18 : 0), false);
    if (fits(preferred)) {
      places[index] = preferred;
    } else if (nearRoof || courtyard) {
      const centered = box(item, x, y, false);
      if (fits(centered)) places[index] = centered;
    }
  });
  return places;
}
