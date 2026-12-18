import { climateCounts, climateReport, townHeat, townSmoke } from "./climate.ts";
import { soilAt } from "./soil.ts";
import { fleet } from "./harbor/fishing.ts";
import {
  type State,
  type GoldMine,
  type Tile,
  type Resource,
  type Resources,
  type Specialty,
  type Landmark,
  area,
  hasRoad,
  hasCrane,
  isConnected,
  network,
  fertile,
  townCentre,
  isLandmark,
} from "./world.ts";
import {
  CRAFTS,
  emptyStock,
  forestKind,
  isCraft,
  productivity,
  residents,
  townGold,
} from "./levels.ts";
import {
  FARM_RADIUS,
  QUARRY_CRANE,
  PAVING,
  STONE_WORKSHOP_LEVEL,
  WINDMILL_RADIUS,
  ROYAL_MINE_INCOME,
  HOUSE,
  FOOD_LEVEL,
  WOOD_LEVEL,
  GROVE_RADIUS,
  specialtyRadius,
} from "./balance.ts";

export type Producer = "farm" | "lumber";
import { MONUMENT_GOLD } from "./find-data.ts";
export const SPECIALTY_BONUS = 0.25;
export const isForestPlot = (t: Tile) =>
  t.revealed && t.terrain === "forest" && !t.building && t.partOf === undefined;

/** Local income, before any kingdom-wide modifiers. */
export function townPayout(
  rank: number,
  capital: boolean,
  specialty?: Specialty,
) {
  const base = townGold(rank, capital);
  const bonus =
    !capital && specialtyRadius(rank) && specialty === "gold"
      ? base * SPECIALTY_BONUS
      : 0;
  return { base, bonus, total: base + bonus };
}
export const SPECIALTIES: Record<Specialty, { name: string; detail: string }> =
  {
    food: {
      name: "Хлебопашцы",
      detail: "+25% к урожаю ферм в зоне деревни.",
    },
    wood: {
      name: "Лесники",
      detail: "+25% к выработке лесопилок в зоне деревни.",
    },
    gold: {
      name: "Торговцы",
      detail:
        "+25% к золоту этой деревни за 9 секунд. За клик столько же, сколько раньше.",
    },
  };
export const RESTORATION: Record<
  Landmark,
  { gold: number; wood: number; income: Resources }
> = {
  chapel: { gold: 1200, wood: 18, income: { gold: 24, food: 0, wood: 0 } },
  windmill: { gold: 1800, wood: 28, income: { gold: 16, food: 2, wood: 0 } },
};
export function isWorkshop(
  t: Tile,
): t is Tile & { building: Producer | "mine" } {
  return (
    t.building === "farm" || t.building === "lumber" || t.building === "mine"
  );
}
export const workshopResource = {
  mine: "gold",
  farm: "food",
  lumber: "wood",
} as const;
export const productionRadius = (s: State, b: Producer) =>
  b === "farm"
    ? FARM_RADIUS + s.improvements.farmRadius
    : 1 + s.improvements.logging;
export const fieldYield = (s: State) =>
  (productivity(s.level).field + s.improvements.fieldYield) * (1 + s.improvements.harvest);
export const timberYield = (s: State) =>
  productivity(s.level).timber * (1 + s.improvements.saw);
export const goldMineBase = (s: State, b: GoldMine) =>
  b === "royalMine" ? ROYAL_MINE_INCOME : productivity(s.level).mine;
export const goldMineYield = (s: State, b: GoldMine = "mine", tier = 1) =>
  (goldMineBase(s, b) *
    (100 + 5 * s.improvements.mining) *
    (b === "mine" ? 1 + (tier - 1) * 0.5 : 1)) /
  100;
export function productionTiles(s: State, center: Tile, building: Producer) {
  const terrain = building === "farm" ? "grass" : "forest";
  return area(s, center, productionRadius(s, building)).filter(
    (t) =>
      t !== center &&
      t.revealed &&
      !t.building &&
      !t.find &&
      !t.fallow &&
      t.terrain === terrain && !soilAt(t),
  );
}

export function nearbySpecialist(
  s: State,
  t: Tile,
  b: Producer,
  roads = network(s),
) {
  const role = workshopResource[b];
  // Check each quarter in reach. A distant village may have a larger radius
  // than the nearest one, but only one specialist can boost a producer.
  for (const n of area(s, t, GROVE_RADIUS)) {
    if (n.building !== "village" || !n.revealed) continue;
    const v = townCentre(s, n);
    if (v.specialty !== role) continue;
    const radius = specialtyRadius(v.rank);
    if (
      radius &&
      Math.max(Math.abs(n.x - t.x), Math.abs(n.y - t.y)) <= radius &&
      isConnected(s, v, roads)
    )
      return v;
  }
}

type PlotYield = {
  producer: Tile;
  base: number;
  rich: number;
  tier: number;
  bonus: number;
  milling: number;
  total: number;
};
function yields(
  s: State,
  t: Tile,
  b: Producer,
  roads: Set<string>,
  mills: ReadonlyMap<Tile, number>,
) {
  const rate = (t.tier ?? 1) - 1;
  const boosted = nearbySpecialist(s, t, b, roads);
  const base = b === "farm" ? fieldYield(s) : timberYield(s);
  return productionTiles(s, t, b).map((plot) => {
    const rich = b === "farm" && fertile(s, plot) ? base : 0;
    const bonus = boosted ? (base + rich) * SPECIALTY_BONUS : 0;
    // In the stone chapter, II also scales village work. Preserve the
    // old chapter and retired tier III saves' additive calculations.
    const stone = t.tier === 2 && s.level >= STONE_WORKSHOP_LEVEL;
    const tier = (base + rich + (stone ? bonus : 0)) * rate * 0.5;
    const crop = base + rich + tier + bonus;
    const milling = b === "farm" && mills.has(plot) ? crop : 0;
    const output: PlotYield = {
      producer: t,
      base,
      rich,
      tier,
      bonus,
      milling,
      total: crop + milling,
    };
    return { plot, output };
  });
}

// A connected chain shares access, never the crane's multiplier.
export const quarryFactor = (s: State, t: Tile) =>
  hasCrane(s, t) ? QUARRY_CRANE.factor : 1;

// The best connected producer wins each shared plot. Bonuses survive a
// disconnection if another eligible producer can still serve that plot.
export function economy(s: State) {
  const sea = new Set<Tile>();
  const roads = network(s, undefined, sea);
  const ships = fleet(s, roads, sea);
  const fields = new Set<Tile>(),
    timber = new Set<Tile>();
  // A cut road suspends production. These sets keep the physical crops
  // and buildings on the map independently of this tick's output.
  const isolated = new Set<Tile>();
  const groups = new Map<Tile, boolean>();
  const dormantFields = new Set<Tile>();
  const plots = new Map<Tile, PlotYield>();
  const workplaces = new Set<Tile>();
  const mills = new Map<Tile, number>();
  const producers: { tile: Tile; building: Producer }[] = [];
  const occupied = new Set<Tile>();
  let built = 0,
    sawmills = 0,
    woodStores = 0,
    quarries = 0,
    cranes = 0,
    roadsBuilt = 0,
    paved = 0,
    waters = 0;
  const air = climateCounts();
  const empty = (): Resources => ({ gold: 0, wood: 0, food: 0 });
  const materialBase = emptyStock(),
    rates = productivity(s.level);
  const sources = {
    manor: { gold: townGold(s.level, true), wood: 0, food: 0 },
    villages: empty(),
    houses: empty(),
    woodland: empty(),
    monuments: empty(),
    mines: empty(),
    royalMines: empty(),
    fishing: { ...empty(), food: ships.harvest },
    paving: empty(),
    fields: empty(),
    fertile: empty(),
    forests: empty(),
    chapel: empty(),
    windmill: empty(),
    milling: empty(),
    upgrades: empty(),
    specialties: empty(),
    ledger: empty(),
  };
  const manorPopulation = residents(s.level);
  let population = manorPopulation,
    villagePopulation = 0,
    villages = 0,
    forests = 0;
  const towns: Tile[] = [];
  for (const t of s.tiles) {
    if (!t.revealed || t.partOf !== undefined) continue;
    // A disconnected or legacy home keeps its place. Only *new*
    // construction is limited by the number of connected town centres.
    if (t.building === "manor" || t.building === "village") towns.push(t);
    if (t.building === "house") built++;
    if (t.terrain === "water") waters++;
    if (t.building === "road" || t.building === "bridge") {
      roadsBuilt++;
      if (t.paved) {
        paved++;
        sources.paving.gold += PAVING.income;
      }
    }
    if (t.building === "quarry") air.quarries++;
    if (t.building === "shipyard") air.ports++;
    if (t.building === "charcoalYard") air.yards++;
    if (t.building === "lilies") air.lilies++;
    if (t.building === "manor" || t.building === "village") {
      const level = t.building === "manor" ? s.level : t.rank ?? 1;
      air.townSmoke += townSmoke(level);
      air.demand += townHeat(level);
    }
    if (t.find === "monument") sources.monuments.gold += MONUMENT_GOLD;
    if (isForestPlot(t)) {
      forests++;
      air.forestCover += t.forestLevel ?? 1;
      sources.woodland.gold += forestKind(t).income;
    }
    if (!t.building) continue;
    if (!isConnected(s, t, roads, groups)) {
      if (
        !t.ruined && t.building !== "road" && t.building !== "bridge" &&
        !(t.building === "tower" && s.improvements.scouts)
      ) isolated.add(t);
      if (t.building === "farm" && !t.ruined)
        for (const plot of productionTiles(s, t, "farm")) dormantFields.add(plot);
      continue;
    }
    if (t.building === "lumber") sawmills++;
    if (t.building === "charcoalYard") air.activeYards++;
    if (t.building === "quarryCrane") cranes++;
    if (isCraft(t.building)) {
      if (t.building === "quarry") quarries++;
      const material = CRAFTS[t.building].material;
      const factor = t.building === "quarry" ? quarryFactor(s, t) : 1;
      const base = rates.goods[material] + (t.building === "quarry" ? s.improvements.stoneTools : 0);
      materialBase[material] += base * factor;
      continue;
    }
    if (isLandmark(t)) {
      const payout = RESTORATION[t.building].income;
      if (payout.food && s.level < FOOD_LEVEL) continue;
      if (t.building === "windmill") {
        for (const cell of area(s, t, WINDMILL_RADIUS))
          if (cell.revealed && cell.terrain === "grass" && !soilAt(cell))
            mills.set(cell, (mills.get(cell) ?? 0) + 1);
      }
      for (const r of ["wood", "gold", "food"] as const)
        sources[t.building][r] += payout[r];
      continue;
    }
    switch (t.building) {
      case "village": {
        const rank = t.rank ?? 1;
        villages++;
        villagePopulation += residents(rank);
        population += residents(rank);
        const { base, bonus } = townPayout(rank, false, t.specialty);
        sources.villages.gold += base;
        sources.specialties.gold += bonus;
        break;
      }
      case "house":
        occupied.add(t);
        population += HOUSE.residents;
        break;
      case "mine":
      case "royalMine": {
        workplaces.add(t);
        const base = goldMineYield(s, t.building);
        const source =
          t.building === "mine" ? sources.mines : sources.royalMines;
        source.gold += base;
        sources.upgrades.gold += goldMineYield(s, t.building, t.tier) - base;
        break;
      }
      case "woodStore":
        woodStores++;
        break;
      case "lumber":
      case "farm": {
        if (s.level < (t.building === "farm" ? FOOD_LEVEL : WOOD_LEVEL))
          continue;
        producers.push({ tile: t, building: t.building });
        break;
      }
    }
  }
  // Resolve the entire mill coverage before comparing shared plots. Map
  // generation order must not affect harvests or stack a second multiplier.
  for (const { tile, building } of producers)
    for (const { plot, output } of yields(s, tile, building, roads, mills))
      if ((plots.get(plot)?.total ?? 0) < output.total) plots.set(plot, output);
  for (const [plot, output] of plots) {
    workplaces.add(output.producer);
    const wheat = output.producer.building === "farm";
    const r: Resource = wheat ? "food" : "wood";
    (wheat ? fields : timber).add(plot);
    if (wheat) dormantFields.delete(plot);
    (wheat ? sources.fields : sources.forests)[r] += output.base;
    sources.fertile.food += output.rich;
    sources.milling.food += output.milling;
    sources.upgrades[r] += output.tier;
    sources.specialties[r] += output.bonus;
  }
  // Resolve jobs after shared plots. An idle workshop cannot employ a
  // family and a second workplace never pays the same household twice.
  const employed = new Set<Tile>();
  for (const house of occupied)
    if (area(s, house, HOUSE.radius).some((n) => workplaces.has(n)))
      employed.add(house);
  sources.houses.gold =
    occupied.size * HOUSE.gold + employed.size * HOUSE.jobBonus;
  const limit = 1 + villages;
  const housing = {
    built,
    limit,
    free: Math.max(0, limit - built),
    occupied,
    employed,
    workplaces,
  };
  const taxes =
    sources.manor.gold + sources.villages.gold + sources.specialties.gold;
  sources.ledger.gold = Math.round(taxes * 0.03 * s.improvements.ledger);
  const baseIncome = empty();
  for (const line of Object.values(sources)) {
    baseIncome.gold += line.gold;
    baseIncome.food += line.food;
    baseIncome.wood += line.wood;
  }
  return {
    roads,
    ships,
    fields,
    isolated,
    dormantFields,
    plantedFields: dormantFields.size ? new Set([...fields, ...dormantFields]) : fields,
    timber,
    plots,
    mills,
    sources,
    housing,
    sawmills,
    woodStores,
    quarries,
    cranes,
    roadsBuilt,
    paved,
    waters,
    climate: climateReport(s.level, air),
    baseIncome,
    materialBase,
    manorPopulation,
    villagePopulation,
    population,
    villages,
    forests,
    towns,
  };
}

// Count only the extra harvest that would disappear without this mill.
// Inactive mills show the potential gain on currently uncovered fields.
export function millReport(
  s: State,
  mill: Tile,
  info: ReturnType<typeof economy>,
) {
  const active = s.level >= FOOD_LEVEL && isConnected(s, mill, info.roads);
  const fields = area(s, mill, WINDMILL_RADIUS).filter((t) =>
    info.fields.has(t),
  );
  let shared = 0,
    bonus = 0;
  for (const field of fields) {
    if ((info.mills.get(field) ?? 0) > Number(active)) shared++;
    else {
      const plot = info.plots.get(field)!;
      bonus += plot.total - plot.milling;
    }
  }
  return { active, fields, shared, bonus };
}

// Marginal yield of the plot, compared with using all other producers.
// Do not count the field being consumed by the proposed building.
export function marginal(
  s: State,
  t: Tile,
  b: Producer,
  info: ReturnType<typeof economy>,
) {
  const overlap = new Map<Tile, number>();
  for (const n of area(s, t, 2 * productionRadius(s, b))) {
    if (n === t || n.building !== b || !isConnected(s, n, info.roads)) continue;
    for (const { plot, output } of yields(s, n, b, info.roads, info.mills))
      overlap.set(plot, Math.max(overlap.get(plot) ?? 0, output.total));
  }
  const options = yields(s, t, b, info.roads, info.mills);
  const sources = options.map((o) => o.plot),
    fresh = sources.filter((f) => !overlap.has(f));
  const gain = options.reduce(
    (total, { output, plot }) =>
      total + Math.max(0, output.total - (overlap.get(plot) ?? 0)),
    0,
  );
  return {
    sources,
    fresh,
    connected: !!s.improvements.homesteads || hasRoad(s, t, info.roads),
    food:
      (b === "farm" ? gain : 0) -
      (info.fields.has(t) ? info.plots.get(t)!.total : 0),
    wood: b === "lumber" ? gain : 0,
    fertile: options.filter((v) => v.output.rich).length,
    milled: options.filter((v) => v.output.milling).length,
    specialist: nearbySpecialist(s, t, b, info.roads),
  };
}
