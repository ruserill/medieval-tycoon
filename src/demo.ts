import { build, distance, getTile, newGame } from "./game.ts";
import { buildRoad } from "./roads.ts";

export const landmarks = [
  { title: "Ферма", x: 0, y: -4 },
  { title: "Лесопилка", x: -3, y: -4 },
  { title: "Мост", x: 5, y: 0 },
] as const;

// A separate, disposable playtest on the normal terrain. Use the same costs,
// placement checks, road network and production rules as the campaign.
export function demoValley(now = Date.now()) {
  const s = newGame(now);
  s.level = 9;
  s.resources.gold = 25000;
  for (const t of s.tiles) {
    t.revealed =
      distance(t) <= 9 || (t.x >= 4 && t.x <= 8 && Math.abs(t.y) <= 4);
  }
  s.explored = s.tiles.filter((t) => t.revealed).length;
  const tile = (x: number, y: number) => getTile(s, x, y)!;
  const must = (error: string | null) => {
    if (error) throw Error(error);
  };
  for (const [x, y] of [
    [0, -3],
    [-3, 0],
    [0, 4],
    [7, 0],
  ]) {
    must(buildRoad(s, tile(0, 0), tile(x, y)).error);
  }
  must(buildRoad(s, tile(-2, 0), tile(-2, -2)).error);
  must(buildRoad(s, tile(-3, -2), tile(-3, -3)).error);
  must(build(s, tile(landmarks[0].x, landmarks[0].y), "farm"));
  must(build(s, tile(landmarks[1].x, landmarks[1].y), "lumber"));
  for (const [x, y] of [
    [-2, -4],
    [-4, -4],
    [-2, -3],
  ])
    must(build(s, tile(x, y), "forest"));
  must(build(s, tile(2, 1), "house"));
  must(build(s, tile(2, -1), "road"));
  must(build(s, tile(2, -2), "mine"));
  return s;
}
