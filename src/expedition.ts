import {
  type State,
  type Tile,
  canReveal,
  directions,
  townCells,
  tileSlot,
  reveal,
  exploration,
  distance,
  tileIndex,
  tileById,
  getTile,
  OFFLINE_CAP,
  DISCOVERY_GOLD,
} from "./game.ts";
export const SCOUT_SECONDS = 30;
export const EXPEDITION_LEVEL = 3;

export function commission(s: State, budget: number, target?: Tile) {
  if (s.level < EXPEDITION_LEVEL)
    return "Разведчики доступны с третьего уровня.";
  if (!Number.isSafeInteger(budget) || budget < 1 || budget > s.resources.gold)
    return "Укажите целую сумму в пределах казны.";
  if (target && (target.revealed || getTile(s, target.x, target.y) !== target))
    return "Выберите закрытую клетку.";
  const next = nextPlot(s, target);
  if (!next) return "Вся долина исследована.";
  if (exploration(s, next).cost.gold > budget)
    return "Лимита не хватит на первый шаг.";
  s.expedition = target
    ? { budget, target: tileIndex(target.x, target.y) }
    : { budget };
  return null;
}

// Rank reachable plots, never claiming one on the far side of the fog.
// Prefer an open approach to the target, then unfinished work and cheaper land.
export function nextPlot(s: State, target?: Tile, border?: Iterable<Tile>) {
  let best: Tile | undefined,
    score = Infinity;
  for (const t of border ?? s.tiles) {
    if (!canReveal(s, t)) continue;
    const d = target
      ? Math.abs(t.x - target.x) + Math.abs(t.y - target.y)
      : distance(t);
    const p = exploration(s, t);
    const rank = d * 1e7 + (p.done ? 0 : 1e6) + p.cost.gold;
    if (
      rank < score ||
      (rank === score &&
        best &&
        tileSlot(s, t.x, t.y) < tileSlot(s, best.x, best.y))
    ) {
      score = rank;
      best = t;
    }
  }
  return best;
}
export function runExpedition(s: State, seconds: number) {
  const report = {
    steps: 0,
    cells: 0,
    spent: 0,
    reward: 0,
    left: 0,
    status: "",
  };
  if (!s.expedition || !Number.isFinite(seconds) || seconds < SCOUT_SECONDS)
    return report;
  const order = s.expedition;
  const target =
    order.target !== undefined ? tileById(s, order.target) : undefined;
  const steps = Math.floor(Math.min(OFFLINE_CAP, seconds) / SCOUT_SECONDS);
  const before = s.explored;
  // A single offline order can last 120 steps. Only a completed plot
  // (or a whole village) changes which neighbours the scouts can reach.
  const border = new Set(s.tiles.filter((t) => canReveal(s, t)));
  function stop(message: string) {
    report.status = message;
    delete s.expedition;
  }
  for (let i = 0; i < steps; i++) {
    if (target?.revealed) {
      stop("Цель достигнута.");
      break;
    }
    const n = nextPlot(s, target, border);
    if (!n) {
      stop("Долина исследована.");
      break;
    }
    const price = exploration(s, n).cost.gold;
    if (order.budget < price) {
      stop("Остатка лимита не хватит на следующий шаг.");
      break;
    }
    const error = reveal(s, n);
    if (error) {
      stop("В казне не хватает золота.");
      break;
    }
    if (n.revealed) {
      for (const cell of townCells(s, n)) {
        border.delete(cell);
        for (const [dx, dy] of directions) {
          const other = getTile(s, cell.x + dx, cell.y + dy);
          if (other && !other.revealed) border.add(other);
        }
      }
    }
    report.steps++;
    report.spent += price;
    order.budget -= price;
    if (n.revealed && n.building === "village") report.reward += DISCOVERY_GOLD;
    if (target?.revealed) {
      stop("Цель достигнута.");
      break;
    }
    if (!order.budget) {
      stop("Лимит исчерпан.");
      break;
    }
  }
  report.cells = s.explored - before;
  report.left = order.budget;
  return report;
}
