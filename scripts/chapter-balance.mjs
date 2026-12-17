// Free-play repeatability check. Run with the release cap and workshop rules,
// independently of whether the developer is also running a Vite server.
import { runnerImport } from "vite";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
const config = {
  configFile: false,
  define: { "import.meta.env.PROD": "true" },
};
const { module: rules } = await runnerImport("./src/game.ts", config);
const {
  module: { playCampaign },
} = await runnerImport("./tests/campaign.ts", config);
assert.equal(rules.LEVEL_CAP, 11);
assert.equal(rules.WORKSHOP_UPGRADES, false);
const rows = [];
for (const [income, count] of [
  ["tap", 64],
  ["wait", 128],
]) {
  const times = new Map();
  for (let seed = 0; seed < count; seed++) {
    const { state, report } = playCampaign(seed, income);
    assert.equal(state.level, 11);
    // The route spends no gems. It can earn five on chests 26, 126, …
    const awards = Math.floor((state.finds.opened + 74) / 100);
    assert.equal(state.gems.balance, 10 + awards * 5);
    assert.equal(state.gems.rank, 0);
    assert(!state.tiles.some((t) => t.tier > 1));
    assert.equal(report.length, 10);
    for (const row of report) {
      rows.push({ strategy: income, seed, ...row });
      if (!times.has(row.level)) times.set(row.level, []);
      times.get(row.level).push(row.seconds);
    }
  }
  const report = [...times].map(([level, seconds]) => {
    seconds.sort((a, b) => a - b);
    const mid = seconds.length / 2;
    const median = (seconds[mid] + seconds[mid - 1]) / 2;
    return {
      level,
      runs: seconds.length,
      min: seconds[0],
      median: +median.toFixed(3),
      max: seconds.at(-1),
    };
  });
  console.log(
    income === "tap" ? "Сбор золота нажатиями, сек" : "Ожидание дохода, сек",
  );
  console.table(report);
}
if (process.env.REPORT)
  await writeFile(process.env.REPORT, JSON.stringify(rows) + "\n");
