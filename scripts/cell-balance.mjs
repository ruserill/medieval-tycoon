// Run with Node 24. This is a design experiment separate from the playable rules.
import assert from "node:assert/strict";
import {
  advance, build, claimQuest, getTile, newGame, reveal, revealCost,
  stats, upgrade, upgradeCost,
} from "../src/game.ts";

const distance = (t) => Math.abs(t.x) + Math.abs(t.y);
function payments(tile, strength) {
  const work = 1 + Math.floor((distance(tile) - 3) / 2);
  const cost = revealCost(tile).gold;
  const paid = (progress) => Math.floor(cost * progress / work);
  const steps = [];
  for (let p = 0; p < work; p += strength) {
    steps.push(paid(Math.min(work, p + strength)) - paid(p));
  }
  assert.equal(steps.reduce((a, b) => a + b, 0), cost);
  return steps;
}

const state = newGame(0);
const hidden = state.tiles.filter((t) => !t.revealed);
const rings = Object.groupBy(hidden, distance);
const levels = [1, 2, 3, 4];
console.table(Object.entries(rings).map(([d, tiles]) => ({
  distance: d, tiles: tiles.length,
  price: revealCost(tiles[0]).gold,
  taps: levels.map((level) => payments(tiles[0], level).length).join(" / "),
})));
console.log("Full map", {
  tiles: hidden.length,
  coins: hidden.reduce((sum, t) => sum + revealCost(t).gold, 0),
  tapsByLevel: levels.map((level) =>
    hidden.reduce((sum, t) => sum + payments(t, level).length, 0)),
});

// Replay the chapter with no idle ticks. Actual spending uses the game's own
// reveal function. Only the proposed number of steps is simulated.
function explore(x, y) {
  const tile = getTile(state, x, y);
  const steps = payments(tile, state.level);
  assert.equal(reveal(state, tile), null);
  return steps;
}
function place(x, y, building) {
  assert.equal(build(state, getTile(state, x, y), building), null);
}
function reward() {
  assert.ok(claimQuest(state));
}
explore(0, 4);
explore(1, 3);
explore(-1, 3);
reward();
place(-1, 0, "road");
place(-2, 0, "road");
reward();
place(1, 1, "farm");
reward();
place(-1, 1, "lumber");
reward();
assert.equal(upgrade(state), null);
reward();
place(1, 0, "house");
place(-1, 2, "house");
place(1, 2, "house");
reward();
console.log("Chapter complete", state.resources, stats(state).population);

const expedition = [-2, -3, -4].flatMap((x) => explore(x, 3));
for (const x of [0, -1, -2, -3]) place(x, 3, "road");
const { income, population, villages } = stats(state);
const goal = upgradeCost(state);
const wait = Math.ceil(Math.max(0, ...Object.keys(goal).map(
  (r) => (goal[r] - state.resources[r]) / income[r],
)));
console.log("Village connected", {
  expedition, resources: state.resources, population, villages,
  secondsUntilFortress: wait,
});
advance(state, wait);
assert.equal(upgrade(state), null);
