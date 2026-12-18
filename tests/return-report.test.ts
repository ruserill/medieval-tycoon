import { describe, expect, it } from "vitest";
import { advance, newGame } from "../src/game.ts";
import { homecoming } from "../src/homecoming.ts";
import { finishReward, mergeReturns, returnBonus, rewardQuote } from "../src/rewards.ts";
import { settleOffline } from "../src/save.ts";
import { returnChange } from "../src/return-report.ts";

const now = Date.UTC(2026, 11, 12, 12);

describe("непрочитанные отчёты о возвращении", () => {
  it("складывает показанные награды без онлайн-дохода, не трогая баланс", () => {
    const s = newGame(now, 17);
    const first = settleOffline(s, 60).receipt;
    first.before.gold = 247962;
    first.after.gold = 248462;
    advance(s, 90);
    const next = settleOffline(s, 90).receipt;
    next.before.gold = 257469;
    next.after.gold = 257928;
    const stock = { ...s.resources };
    const total = mergeReturns(first, next);
    expect(total).toMatchObject({ periods: 2, away: 150, seconds: 150 });
    expect(returnChange(total, "gold").gain).toBe(959);
    expect(homecoming(total)).toContain("+959");
    expect(homecoming(total)).not.toContain("→");
    expect(s.resources).toEqual(stock);
  });

  it("учитывает убывшую еду, урожаи, склады и ограничение времени каждого ухода", () => {
    const s = newGame(now, 17);
    const first = settleOffline(s, 7200).receipt;
    const next = settleOffline(s, 3600).receipt;
    const combined = mergeReturns({
      ...first, level: 13, harvests: 40,
      before: { gold: 100, wood: 1999, food: 900 },
      after: { gold: 600, wood: 2000, food: 700 },
      stone: { before: 1999, after: 2000 },
    }, {
      ...next, level: 13, harvests: 40,
      before: { gold: 10, wood: 500, food: 400 },
      after: { gold: 40, wood: 550, food: 450 },
      stone: { before: 100, after: 200 },
    });
    expect(combined).toMatchObject({
      away: 10800, seconds: 7200, harvests: 80,
      gains: { gold: 530, wood: 51, food: -150, stone: 101 },
    });
    expect(homecoming(combined)).toContain('class="loss">0<');
    expect(returnBonus(s, combined)).toEqual({ gold: 265, wood: 26, food: 25, stone: 51 });
  });

  it("не даёт рекламный бонус за серию коротких выходов", () => {
    const s = newGame(now, 17);
    const report = mergeReturns(settleOffline(s, 900).receipt, settleOffline(s, 900).receipt);
    expect(returnBonus(s, report)).toBeUndefined();
  });

  it("заменяет старое предложение, выдаёт надбавку один раз и сохраняет пропуск при повторе", () => {
    const s = newGame(now, 17);
    s.gems.skips = 2;
    const first = settleOffline(s, 3600).receipt;
    const stale = rewardQuote(s, 16, now, { receipt: first });
    const combined = mergeReturns(first, settleOffline(s, 90).receipt);
    const receipt = mergeReturns(combined, settleOffline(s, 3600).receipt);
    const gold = s.resources.gold;
    expect(finishReward(s, stale, now, true)).toBeUndefined();
    expect(returnBonus(s, combined)).toBeUndefined();
    expect(s.gems.skips).toBe(2);
    const current = rewardQuote(s, 16, now, { receipt });
    expect(current.bonus?.gold).toBe(5200);
    expect(finishReward(s, current, now, true)).toBeDefined();
    expect(finishReward(s, current, now, true)).toBeUndefined();
    expect(returnBonus(s, receipt)).toBeUndefined();
    expect(s.resources.gold).toBe(gold + 5200);
    expect(s.gems.skips).toBe(1);
  });
});
