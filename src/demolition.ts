import {
  type State,
  MATERIALS,
  emptyStock,
  SHIPYARD,
  CHARCOAL,
  LILIES,
  stoneCapacity,
  recheckFleet,
  type Tile,
  canDemolish,
  capacity,
  directions,
  getTile,
  isRoute,
  isGoldSite,
  isLandmark,
  routeLink,
  stats,
  tileSlot,
} from "./game.ts";

export function demolitionPrice(t: Tile) {
  switch (t.building) {
    case "shipyard": return SHIPYARD.remove;
    case "charcoalYard": return CHARCOAL.remove;
    case "lilies": return LILIES.remove;
    case "woodStore": return 1500;
    case "quarry": return 2500;
    default: return 0;
  }
}

// A bridge can end at a bare bank. Removing its approach still removes it.
// Remove only continuous spans resting on the selected approach. Adjacent
// parallel bridges and the road on the opposite bank remain untouched.
function targets(s: State, t: Tile) {
  if (getTile(s, t.x, t.y) !== t || !t.revealed) return;
  if (!t.building && stats(s).plantedFields.has(t)) return [t];
  if (!canDemolish(t)) return;
  const sites = [t];
  if (isRoute(t)) {
    for (const [dx, dy] of directions) {
      let last = t;
      for (;;) {
        const next = getTile(s, last.x + dx, last.y + dy);
        if (next?.building !== "bridge" || !routeLink(last, next)) break;
        sites.push(next);
        last = next;
      }
    }
  }
  return sites;
}

function remove(t: Tile) {
  if (!t.building) {
    t.fallow = true;
    return;
  }
  delete t.building;
  delete t.tier;
  delete t.ruined;
  delete t.bridgeAxis;
  delete t.bridgeEnd;
  delete t.paved;
}

// Calculate the actual effects of losing a connection, an alternate path,
// a shared field or a house. Copy only the
// changed tiles so that previewing or cancelling cannot touch the save.
export function demolitionPlan(s: State, t: Tile) {
  const sites = targets(s, t);
  if (!sites) return;
  const tiles = s.tiles.slice();
  for (const site of sites) {
    const copy = { ...site };
    remove(copy);
    tiles[tileSlot(s, site.x, site.y)] = copy;
  }
  const before = stats(s);
  const after = stats({ ...s, tiles });
  const price = demolitionPrice(t);
  // A cut road must not trap an empty dock. Count deployed boats even
  // outside the supply network and check the actual remaining ports.
  const error = t.building === "shipyard" && before.ships.boats > after.ships.slots
    ? "Сначала верните лодки. На остальных верфях не хватит мест."
    : price > s.resources.gold ? "Не хватает золота на снос." : null;
  const materials = emptyStock();
  for (const key of MATERIALS)
    materials[key] = after.materialIncome[key] - before.materialIncome[key];
  return {
    price,
    error,
    materials,
    bridges: sites.filter((site) => site.building === "bridge").length,
    field: after.fields.has(tiles[tileSlot(s, t.x, t.y)]),
    disconnected: before.villages - after.villages,
    population: after.population - before.population,
    previousPopulation: before.population,
    previousStoneCapacity: stoneCapacity(s, before),
    stoneCapacity: stoneCapacity(s, after),
    heatChange: after.climate.free - before.climate.free,
    smokeChange: after.climate.smoke - before.climate.smoke,
    previousWoodCapacity: capacity(s, "wood", before),
    woodCapacity: capacity(s, "wood", after),
    income: {
      gold: after.income.gold - before.income.gold,
      wood: after.income.wood - before.income.wood,
      food: after.income.food - before.income.food,
    },
  };
}

export function demolish(s: State, t: Tile): string | null {
  if (t.revealed && isGoldSite(t))
    return "Золотые жилы и шахты защищены от сноса.";
  if (t.revealed && isLandmark(t))
    return "Старинные постройки защищены от сноса.";
  const sites = targets(s, t);
  if (!sites) return "Здесь нечего сносить. Поселения защищены.";
  if (demolitionPrice(t)) {
    const plan = demolitionPlan(s, t)!;
    if (plan.error) return plan.error;
    s.resources.gold -= plan.price;
  }
  if (t.building === "quarryCrane") s.storedCranes = (s.storedCranes ?? 0) + 1;
  recheckFleet(s);
  for (const site of sites) remove(site);
  return null;
}

export function resumeFarming(s: State, t: Tile): string | null {
  if (
    getTile(s, t.x, t.y) !== t ||
    !t.revealed ||
    !t.fallow ||
    t.building ||
    t.terrain !== "grass"
  )
    return "Выберите свободный луг с приостановленным посевом.";
  delete t.fallow;
  return null;
}
