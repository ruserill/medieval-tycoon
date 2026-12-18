import type { economy } from "./economy.ts";
import { area, isTownCentre, type Tile, type State } from "./world.ts";
import { CHAPTER_RADIUS, isNaturePlot, nearbyTask } from "./town-scope.ts";
import { unlockAt } from "./levels.ts";
import { improvementIds, type Improvement } from "./balance.ts";
import type { Goal } from "./game.ts";

// Older maps have no rifts. Daily skips are an external entitlement.
export function studyVisible(s: State, id: Improvement) {
  return id !== "dailySkips" && (id !== "riftFill" || (s.geography ?? 1) >= 4);
}

export function studyRanks(s: State) {
  return improvementIds.reduce(
    (sum, id) => sum + (studyVisible(s, id) ? s.improvements[id] : 0), s.gems.rank,
  );
}

// Ordinary world, CHAPTER_2_REQUIREMENTS.md. Local checks and parity
// always use the original settlement hub, including for subdivided lots.
export function chapterGoal(
  s: State,
  info: ReturnType<typeof economy>,
  hub: Tile,
  rank: number,
): Goal | undefined {
  const capital = hub.building === "manor";
  const odd = Math.abs(hub.x) % 2 !== 0;
  const level = (t: Tile) => t.building === "manor" ? s.level : t.rank ?? 1;
  const goal = (title: string, description: string, label: string,
    current: number, target: number): Goal => ({
      title, description, label, current, target, unlock: unlockAt(rank + 1),
    });
  const lands = (title: string, target: number) => goal(title,
    `Откройте ${target} клеток королевства.`, "Открыто клеток", s.explored, target);
  const settlements = (need: number) => goal("Рост поселений",
    `Доведите десять поселений до ${need}-го уровня. Столица тоже считается.`,
    `Поселения ур. ${need}+`,
    s.tiles.reduce((n, t) => n + Number(isTownCentre(t) && level(t) >= need), 0), 10);

  switch (rank) {
    case 11:
      return lands("Новые рубежи", 130);
    case 12:
      return settlements(6);
    // 13 → 14 needs supplies alone.
    case 14: {
      const remaining = Math.max(0, Math.ceil(info.roadsBuilt * 15 / 100) - info.paved);
      const note = info.roadsBuilt ? `Осталось замостить клеток: ${remaining}.`
        : "Проложите первую каменную дорогу.";
      return goal("Каменный тракт",
        `Замостите 15% дорог и мостов. ${note}`, "Мощение, %",
        info.roadsBuilt ? Math.floor(100 * info.paved / info.roadsBuilt) : 0, 15);
    }
    case 15:
      return odd ? settlements(8) : goal("Связанные земли",
        "Соедините 12 поселений, включая столицу.", "Связано поселений", info.villages + 1, 12);
    case 16: {
      const square = area(s, hub, CHAPTER_RADIUS);
      return goal("Вся округа", `Откройте все клетки в радиусе ${CHAPTER_RADIUS} от этого поселения, включая диагонали.`,
        "Земли в округе", square.filter(t => t.revealed).length, square.length);
    }
    case 17:
      return capital ? lands("За горизонтом", 350) : goal("Учёный совет",
        "Изучите суммарно 25 уровней улучшений.", "Уровни улучшений", studyRanks(s), 25);
    case 18:
      return odd ? goal("Водные пути", "Откройте 100 клеток воды. Реки и вода под мостами тоже входят в счёт.",
        "Клетки воды", info.waters, 100)
        : goal("Большой лес", "Откройте или посадите 250 клеток леса. Густота леса роли не играет.",
          "Клетки леса", info.forests, 250);
    case 19:
      return goal("Богатые владения", "Доведите сумму уровней всех открытых поселений до 150.",
        "Сумма уровней", info.towns.reduce((sum, t) => sum + level(t), 0), 150);
    case 20: {
      const points = 550 - 5 * s.improvements.guild;
      return {
        ...lands("Вклад жителей", 550),
        description: `Откройте 550 клеток и наберите ${points} очков, собирая золото именно в этом поселении.`,
        both: true, alternate: { label: "Очки поселения", current: hub.taps ?? 0, target: points },
      };
    }
    case 21: {
      const target = nearbyTask(rank, hub);
      const task = lands("Сады и реки", 800);
      if (!target) return task;
      return {
        ...task, both: true,
        description: `Откройте 800 клеток. В радиусе ${target.radius} от поселения нужно 45 открытых клеток леса или воды.`,
        alternate: { label: "Лес и вода рядом", current: area(s, hub, target.radius).filter(isNaturePlot).length, target: 45 },
      };
    }
    case 22:
      return goal("Многолюдное королевство", "Откройте 24 поселения, включая столицу. Дороги можно достроить позже.",
        "Открыто поселений", info.towns.length, 24);
  }
}
