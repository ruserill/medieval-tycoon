import {
  type State,
  type Tile,
  type Resource,
  type Resources,
  type Specialty,
  type Landmark,
  area,
  hasRoad,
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
import { FARM_RADIUS, TEST_BALANCE as tuning } from "./balance.ts";

export type Producer = "farm" | "lumber";
export const SPECIALTIES: Record<Specialty, { name: string; detail: string }> =
  {
    food: {
      name: "Хлебопашцы",
      detail: "+25% к урожаю ферм в двух клетках от деревни.",
    },
    wood: {
      name: "Лесники",
      detail: "+25% к выработке лесопилок в двух клетках от деревни.",
    },
    gold: { name: "Торговцы", detail: "+25% к золотому доходу этой деревни." },
  };
export const RESTORATION: Record<
  Landmark,
  { gold: number; wood: number; income: Resources }
> = {
  chapel: { gold: 1200, wood: 18, income: { gold: 24, food: 0, wood: 0 } },
  orchard: { gold: 950, wood: 12, income: { gold: 0, food: 2, wood: 0 } },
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
export function productionTiles(s: State, center: Tile, building: Producer) {
  const terrain = building === "farm" ? "grass" : "forest";
  return area(s, center, FARM_RADIUS).filter(
    (t) =>
      t !== center &&
      t.revealed &&
      !t.building &&
      !t.fallow &&
      t.terrain === terrain,
  );
}

export function nearbySpecialist(
  s: State,
  t: Tile,
  b: Producer,
  roads = network(s),
) {
  const role = workshopResource[b];
  const neighbour = area(s, t, 2).find(
    (n) =>
      n.building === "village" &&
      townCentre(s, n).specialty === role &&
      isConnected(s, n, roads),
  );
  return neighbour && townCentre(s, neighbour);
}

type PlotYield = {
  producer: Tile;
  base: number;
  rich: number;
  tier: number;
  bonus: number;
  total: number;
};
function yields(s: State, t: Tile, b: Producer, roads: Set<string>) {
  const rate = (t.tier ?? 1) - 1;
  const boosted = nearbySpecialist(s, t, b, roads);
  const rates = productivity(s.level);
  return productionTiles(s, t, b).map((plot) => {
    const base =
      b === "farm" ? rates.field : rates.timber * forestKind(plot).wood;
    const rich = b === "farm" && fertile(s, plot) ? rates.field : 0;
    const tier = (base + rich) * rate * 0.5;
    const bonus = boosted ? (base + rich) * 0.25 : 0;
    const output: PlotYield = {
      producer: t,
      base,
      rich,
      tier,
      bonus,
      total: base + rich + tier + bonus,
    };
    return { plot, output };
  });
}

// The best connected producer wins each shared plot. Bonuses survive a
// disconnection if another eligible producer can still serve that plot.
export function economy(s: State) {
  const roads = network(s);
  const fields = new Set<Tile>(),
    timber = new Set<Tile>();
  const plots = new Map<Tile, PlotYield>();
  const empty = (): Resources => ({ gold: 0, wood: 0, food: 0 });
  const materialBase = emptyStock(),
    rates = productivity(s.level);
  const sources = {
    manor: { gold: townGold(s.level, true), wood: tuning.baseWood, food: 0 },
    villages: empty(),
    houses: empty(),
    woodland: empty(),
    mines: empty(),
    fields: empty(),
    fertile: empty(),
    forests: empty(),
    chapel: empty(),
    orchard: empty(),
    windmill: empty(),
    upgrades: empty(),
    specialties: empty(),
    ledger: empty(),
  };
  const manorPopulation = residents(s.level);
  let population = manorPopulation,
    villagePopulation = 0,
    villages = 0,
    forests = 0,
    villages4 = 0,
    villages5 = 0;
  for (const t of s.tiles) {
    if (!t.revealed || t.partOf !== undefined) continue;
    if (t.terrain === "forest" && !t.building) {
      forests++;
      sources.woodland.gold += forestKind(t).income;
    }
    if (!t.building || !isConnected(s, t, roads)) continue;
    if (isCraft(t.building)) {
      const material = CRAFTS[t.building].material;
      materialBase[material] += rates.goods[material];
      continue;
    }
    if (isLandmark(t)) {
      const payout = RESTORATION[t.building].income;
      for (const r of ["wood", "gold", "food"] as const)
        sources[t.building][r] += payout[r];
      continue;
    }
    switch (t.building) {
      case "village": {
        const rank = t.rank ?? 1;
        villages++;
        if (rank >= 4) villages4++;
        if (rank >= 5) villages5++;
        villagePopulation += residents(rank);
        population += residents(rank);
        const gold = townGold(rank);
        sources.villages.gold += gold;
        if (t.specialty === "gold") sources.specialties.gold += gold * 0.25;
        break;
      }
      case "house":
        population += 8;
        sources.houses.gold += 9;
        break;
      case "mine":
        sources.mines.gold += rates.mine;
        sources.upgrades.gold += rates.mine * ((t.tier ?? 1) - 1) * 0.5;
        break;
      case "lumber":
      case "farm": {
        for (const { plot, output } of yields(s, t, t.building, roads)) {
          if ((plots.get(plot)?.total ?? 0) < output.total)
            plots.set(plot, output);
        }
        break;
      }
    }
  }
  for (const [plot, output] of plots) {
    const wheat = output.producer.building === "farm";
    const r: Resource = wheat ? "food" : "wood";
    (wheat ? fields : timber).add(plot);
    (wheat ? sources.fields : sources.forests)[r] += output.base;
    sources.fertile.food += output.rich;
    sources.upgrades[r] += output.tier;
    sources.specialties[r] += output.bonus;
  }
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
    fields,
    timber,
    plots,
    sources,
    baseIncome,
    materialBase,
    manorPopulation,
    villagePopulation,
    population,
    villages,
    forests,
    villages4,
    villages5,
  };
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
  for (const n of area(s, t, 2 * FARM_RADIUS)) {
    if (n === t || n.building !== b || !hasRoad(s, n, info.roads)) continue;
    for (const { plot, output } of yields(s, n, b, info.roads))
      overlap.set(plot, Math.max(overlap.get(plot) ?? 0, output.total));
  }
  const options = yields(s, t, b, info.roads);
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
    connected: hasRoad(s, t, info.roads),
    food:
      (b === "farm" ? gain : 0) -
      (info.fields.has(t) ? info.plots.get(t)!.total : 0),
    wood: b === "lumber" ? gain : 0,
    fertile: options.filter((v) => v.output.rich).length,
    specialist: nearbySpecialist(s, t, b, info.roads),
  };
}
