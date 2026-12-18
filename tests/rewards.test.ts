import { describe, expect, it } from "vitest";
import { demoTowns, demoFor, demoGrowth } from "../src/demo";
import {
  newGame,
  advance,
  getTile,
  tapSettlement,
  stats,
  settlementTapGold,
  landStrength,
  villageProgress,
  reveal,
} from "../src/game";
import {
  returnBonus,
  rewardQuote,
  finishReward,
  buyIncome,
  incomeOffer,
  buySkips,
  declineMerchant,
  refreshMerchant,
  sideCooldown,
  goldForAd,
} from "../src/rewards";
import { newBook, boostedIncome, readBook } from "../src/reward-data";
import { incomeBoostView } from "../src/resource-header";
import { DAY_MS, startGemDay } from "../src/gems";
import { newJournal } from "../src/find-data";
import { pendingChests } from "../src/finds";
import { parseSave, serialize, settleOffline } from "../src/save";

const realm = () => {
  const s = demoTowns();
  s.level = 11;
  s.finds = newJournal();
  const now = s.gems.day * DAY_MS + 1000;
  return { s, now };
};
describe("добровольные просмотры", () => {
  it.each([[19, 1.5], [20, 3], [23, 3]])("учитывает ранг особого ларца на уровне %i", (level, multiplier) => {
    const {s, now} = realm();
    s.level = level;
    const q = rewardQuote(s, 17, now);
    const gold = Math.round(goldForAd(stats(s).baseIncome.gold) * multiplier);
    expect(q.loot).toEqual({ gold, gems: 10, charges: 30 });
    expect(finishReward(s, q, now)?.loot).toEqual(q.loot);
  });
  it("проверяет уровень, не выдаёт ничего при отмене или повторном подтверждении", () => {
    const now = 1000,
      s = newGame(now, 7);
    expect(finishReward(s, rewardQuote(s, 14, now), now)).toBeUndefined();
    s.level = 4;
    const before = serialize(s);
    rewardQuote(s, 17, now);
    expect(serialize(s)).toEqual(before);
    const q = rewardQuote(s, 17, now);
    const token2 = rewardQuote(s, 17, now);
    const balance = s.resources.gold;
    const g = s.gems.balance;
    expect(finishReward(s, q, now)!.loot).toEqual({
      gold: Math.round(goldForAd(stats(s).income.gold) * 1.5),
      charges: 30,
      gems: 10,
    });
    expect(finishReward(s, q, now)).toBeUndefined();
    expect(finishReward(s, token2, now)).toBeUndefined();
    expect(s.resources.gold).toBe(balance + q.loot.gold!);
    expect(s.gems.balance).toBe(g + 10);
    expect(s.finds!.opened).toBe(0);
    expect(parseSave(serialize(s))?.rewards).toEqual(s.rewards);
  });
  it("разделяет дневные лимиты сейфа, ларца и магазина, защищает от вчерашней кнопки", () => {
    const { s, now } = realm();
    for (const [id, n] of [
      [17, 3],
      [14, 4],
      [23, 3],
    ] as const) {
      for (let j = 0; j < n; j++) {
        const q = rewardQuote(s, id, now);
        expect(q.error).toBeUndefined();
        if (id === 23)
          expect(q.loot.gold).toBe(Math.round(stats(s).income.gold * 135));
        expect(finishReward(s, q, now)).toBeTruthy();
      }
      expect(rewardQuote(s, id, now).error).toBeTruthy();
    }
    startGemDay(s, now + DAY_MS);
    const expired = rewardQuote(s, 17, now + DAY_MS);
    expect(finishReward(s, expired, now + DAY_MS * 2)).toBeUndefined();
    expect(s.rewards!.counters[17]).toBe(0);
    expect(s.rewards!.merchant).toBe(0);
  });
  it("пропуск стоит один просмотр, при устаревшей цене или нехватке не расходуется", () => {
    const { s, now } = realm();
    s.gems.balance = 500;
    s.level = 7;
    expect(buySkips(s, 0)).toBe(false);
    s.level = 8;
    expect(buySkips(s, 1)).toBe(false);
    expect(buySkips(s, 0)).toBe(true);
    expect(s.gems.balance).toBe(0);
    expect(s.gems.skips).toBe(20);
    const q = rewardQuote(s, 14, now);
    expect(finishReward(s, q, now, true)).toBeTruthy();
    expect(s.gems.skips).toBe(19);
    expect(finishReward(s, q, now, true)).toBeUndefined();
    const stale = rewardQuote(s, 23, now);
    s.level = 10;
    expect(finishReward(s, stale, now, true)).toBeUndefined();
    expect(s.gems.skips).toBe(19);
  });
  it("ремонтирует только найденный объект и один раз", () => {
    const s = demoFor("finds")!.state,
      now = s.gems.day * DAY_MS + 1;
    const tile = getTile(s, -3, 3)!;
    const before = s.resources.gold;
    const q = rewardQuote(s, 31, now, { tile });
    expect(q.error).toBeUndefined();
    expect(finishReward(s, q, now)).toBeDefined();
    expect(tile.find).toBeUndefined();
    expect(tile.building).toBe("mine");
    expect(s.resources.gold).toBe(before);
    expect(rewardQuote(s, 31, now, { tile }).error).toBeTruthy();
  });
  it("даёт ещё три сундука сверх обычных двух без замены занятой земли", () => {
    const s = demoFor("finds")!.state,
      now = s.gems.day * DAY_MS + 1;
    const book = newBook(s);
    book.offer = { id: 7, until: now + 2000 };
    const before = pendingChests(s);
    expect(before).toHaveLength(2);
    const result = finishReward(s, rewardQuote(s, 7, now), now);
    expect(result?.sites).toHaveLength(3);
    expect(pendingChests(s)).toHaveLength(5);
    for (const t of before) expect(pendingChests(s)).toContain(t);
    expect(s.finds!.opened).toBe(0);
    expect(s.rewards?.merchant).toBe(1);
    expect(refreshMerchant(s, now + 89999, 2)).toBeUndefined();
    expect(refreshMerchant(s, now + 90000, 2)).toBeDefined();
  });
  it("ждёт три поселения и не принимает просроченные или отклонённые предложения", () => {
    const { s, now } = realm();
    expect(refreshMerchant(s, now, 1)).toBeUndefined();
    expect(refreshMerchant(s, now, 2)).toEqual({ id: 3, until: now + 300000 });
    const old = rewardQuote(s, 3, now);
    expect(declineMerchant(s, now)).toBe(true);
    expect(finishReward(s, old, now)).toBeUndefined();
    const offer = refreshMerchant(s, now + 2000, 2, true)!;
    expect(offer.id).toBe(6);
    expect(
      finishReward(s, rewardQuote(s, 6, now + 2000), offer.until),
    ).toBeUndefined();
    expect([0, 8, 16].map(sideCooldown)).toEqual([90000, 270000, 540000]);
    newBook(s).merchant = 30;
    expect(refreshMerchant(s, offer.until + 1, 2)).toBeUndefined();
  });
  it("не тратит усиление на пустые поселения и не складывает его с супернажатием", () => {
    const { s, now } = realm();
    const r = newBook(s);
    const t = getTile(s, 0, 0)!;
    const rate = settlementTapGold(s, t),
      power = landStrength(s, t);
    r.offer = { id: 1, until: now + 1000 };
    expect(finishReward(s, rewardQuote(s, 1, now), now)).toBeDefined();
    expect(landStrength(s, t)).toBe(power * 3);
    expect(settlementTapGold(s, t)).toBe(3 * rate);
    t.goldClicks = 0;
    tapSettlement(s, t);
    expect(r.clicks).toBe(100);
    t.goldClicks = 20;
    s.gems.charges = 1;
    s.chargeMode = true;
    const balance = s.resources.gold;
    tapSettlement(s, t);
    expect(t.goldClicks).toBe(15);
    expect(r.clicks).toBe(100);
    tapSettlement(s, t);
    expect(t.goldClicks).toBe(12);
    expect(r.clicks).toBe(99);
    expect(s.resources.gold - balance).toBe(8 * rate);
    const v = getTile(s, -4, 3)!;
    v.rank = 8;
    v.taps = 5;
    expect(villageProgress(s, v).left).toBe(65);
    expect(reveal(s, getTile(s, 0, -10)!)).toBeNull();
    expect(r.clicks).toBe(98);
  });
  it("включает неполный первый цикл в 34 начисления и не утраивает офлайн", () => {
    const now = 1000,
      s = newGame(now, 7);
    s.level = 4;
    s.tickMs = 6000;
    const base = stats(s).income.gold;
    expect(finishReward(s, rewardQuote(s, 15, now), now)).toBeTruthy();
    expect(boostedIncome(s, base)).toBe(base * 3);
    const copy = parseSave(serialize(s))!;
    expect(advance(s, 354).gold).toBe((34 * 3 + 6) * base);
    expect(s.rewards?.incomeMs).toBe(0);
    expect(rewardQuote(s, 15, now + 1199999).error).toBeTruthy();
    expect(rewardQuote(s, 15, now + 1200000).error).toBeFalsy();
    const split = advance(copy, 60).gold + advance(copy, 294).gold;
    expect(split).toBe((34 * 3 + 6) * base);
    const saved = newGame(now, 7);
    saved.level = 4;
    newBook(saved).incomeMs = 300000;
    expect(advance(saved, 360, true).gold).toBe(base * 4);
    expect(saved.rewards?.incomeMs).toBe(0);
  });
  it("показывает действующий ×3 до конца четвёртого просмотра и сохраняет перерыв через полночь", () => {
    const now = Date.UTC(2026, 11, 12, 23, 53);
    const s = newGame(now, 7);
    s.level = 3;
    expect(incomeBoostView(s, now, now)).toBeUndefined();
    s.level = 4;
    expect(incomeBoostView(s, now - DAY_MS, now)?.phase).toBe("blocked");
    const book = newBook(s);
    book.counters[15] = 3;
    expect(incomeBoostView(s, now, now)?.note).toBe("34 начисления · 1/4");
    expect(finishReward(s, rewardQuote(s, 15, now), now)).toBeDefined();
    const view = (elapsed: number) => incomeBoostView(s, now + elapsed, now);
    expect(view(305999)?.note).toBe("Действует · 0:01");
    expect(view(306000)).toMatchObject({ phase: "paid", factor: 5 });
    expect(startGemDay(s, now + 420000)).toBe(true);
    expect(view(420000)?.note).toBe("Перерыв · 13:00");
    expect(view(1199999)?.note).toBe("Перерыв · 0:01");
    expect(view(1200000)?.note).toBe("34 начисления · 4/4");
    expect(book.incomeMs).toBe(306000);
    expect(book.serial).toBe(1);
  });
  it("считает один бонус за конкретное возвращение, только по положительным изменениям", () => {
    const { s, now } = realm();
    s.resources.food = 800;
    const report = settleOffline(s, 1200).receipt;
    expect(returnBonus(s, { ...report, away: 1199 })).toBeUndefined();
    const q = rewardQuote(s, 16, now, { receipt: report });
    expect(q.bonus?.food).toBeUndefined();
    const gold = s.resources.gold,
      food = s.resources.food;
    expect(finishReward(s, q, now)).toBeDefined();
    expect(s.resources.gold - gold).toBeCloseTo(
      Math.round(1.5 * (report.after.gold - report.before.gold)) -
        (report.after.gold - report.before.gold),
    );
    expect(s.resources.food).toBe(food);
    expect(rewardQuote(s, 16, now, { receipt: report }).error).toBeTruthy();
  });
});

describe("платное продолжение дохода", () => {
  const now = Date.UTC(2026, 11, 12, 12);
  function afterViews(balance = 3000) {
    const s = newGame(now, 7);
    s.level = 4;
    s.gems.balance = balance;
    s.gems.skips = 1;
    const r = newBook(s);
    r.counters[15] = 4;
    r.nextIncome = now + 894000;
    return s;
  }
  function quote(s: ReturnType<typeof newGame>, at = now) {
    const offer = incomeOffer(s, at);
    if (offer?.phase !== "paid") throw new Error("Нет предложения ×5");
    return offer;
  }

  it.each([0, 1, 2999, 6000, 8999])("учитывает остаток цикла %i мс до последнего из 34 и 40 начислений", (offset) => {
    for (const [factor, count] of [[3, 34], [5, 40]] as const) {
      const s = afterViews();
      s.tickMs = offset;
      if (factor === 3) {
        s.rewards!.counters[15] = 3;
        s.rewards!.nextIncome = 0;
        expect(finishReward(s, rewardQuote(s, 15, now), now)).toBeDefined();
      } else {
        expect(buyIncome(s, quote(s), now)).toBe(true);
      }
      const ms = count * 9000 - offset;
      const base = stats(s).income.gold;
      expect(s.rewards!.incomeMs).toBe(ms);
      const copy = parseSave(serialize(s))!;
      expect(advance(s, (ms - 1) / 1000).gold).toBe((count - 1) * base * factor);
      expect(s.rewards!.incomeMs).toBe(1);
      expect(advance(s, 0.001).gold).toBe(base * factor);
      expect(incomeOffer(s, now + ms)?.phase).toBe("paid");
      expect(advance(s, 9).gold).toBe(base);
      expect(advance(copy, ms / 1000 + 9).gold).toBe(base * (count * factor + 1));
    }
  });

  it("делит десять запусков на четыре просмотра и шесть покупок без паузы между покупками", () => {
    const s = afterViews(3500);
    for (let i = 0; i < 6; i++) {
      const at = now + i * 360000;
      const offer = quote(s, at);
      expect(offer.left).toBe(6 - i);
      expect(finishReward(s, rewardQuote(s, 15, at), at, true)).toBeUndefined();
      expect(buyIncome(s, offer, at)).toBe(true);
      expect(buyIncome(s, offer, at)).toBe(false);
      expect(s.gems.balance).toBe(3500 - (i + 1) * 500);
      expect(s.gems.skips).toBe(1);
      expect(incomeOffer(s, at)).toMatchObject({ phase: "active", factor: 5 });
      advance(s, 360);
      expect(buyIncome(s, offer, at + 360000)).toBe(false);
    }
    const copy = parseSave(serialize(s))!;
    expect(copy.gems.balance).toBe(500);
    expect(copy.rewards!.paidIncome).toBe(6);
    expect(incomeOffer(copy, now + 2160000)?.phase).toBe("spent");
    expect(startGemDay(copy, now + DAY_MS)).toBe(true);
    expect(copy.rewards!.paidIncome).toBe(0);
    expect(incomeOffer(copy, now + DAY_MS)).toMatchObject({ phase: "ready", left: 4 });
  });

  it("проверяет стоимость, день и исчерпание просмотров в момент списания", () => {
    const s = afterViews(500);
    const offer = quote(s);
    s.gems.balance = 499;
    expect(buyIncome(s, offer, now)).toBe(false);
    expect(s.gems.balance).toBe(499);
    s.gems.balance = 500;
    s.rewards!.counters[15] = 3;
    expect(buyIncome(s, offer, now)).toBe(false);
    s.rewards!.counters[15] = 4;
    expect(buyIncome(s, offer, now + DAY_MS)).toBe(false);
    expect(s.gems.balance).toBe(500);
    expect(s.rewards!.paidIncome).toBe(0);
    expect(s.rewards!.incomeMs).toBe(0);
  });

  it("сохраняет активный ×5 через полночь, сбрасывая дневной лимит", () => {
    const s = afterViews(500);
    const late = now + DAY_MS / 2 - 9000;
    expect(buyIncome(s, quote(s, late), late)).toBe(true);
    advance(s, 9);
    startGemDay(s, late + 9000);
    const back = parseSave(serialize(s))!;
    expect(back.gems.balance).toBe(0);
    expect(back.rewards).toMatchObject({ paidIncome: 0, incomeMs: 351000, incomeMultiplier: 5 });
    expect(incomeOffer(back, late + 9000)).toMatchObject({ phase: "active", factor: 5 });
    const base = stats(back).income.gold;
    expect(settleOffline(back, 90).offline.gold).toBe(base);
    expect(back.rewards!.incomeMs).toBe(261000);
    expect(advance(back, 261).gold).toBe(base * 29 * 5);
    expect(advance(back, 9).gold).toBe(base);
  });

  it("усиливает выработку, сохраняя вместимость и стоимость ручного сбора", () => {
    const s = demoGrowth(15);
    const at = s.gems.day * DAY_MS + 1000;
    s.gems.balance = 500;
    newBook(s).counters[15] = 4;
    s.resources.food = s.resources.wood = s.materials.stone = 0;
    const info = stats(s);
    const manor = getTile(s, 0, 0)!;
    const tap = settlementTapGold(s, manor);
    expect(buyIncome(s, quote(s, at), at)).toBe(true);
    expect(settlementTapGold(s, manor)).toBe(tap);
    for (const rate of [info.income.wood, info.income.food, info.materialIncome.stone])
      expect(rate).toBeGreaterThan(0);
    const gain = advance(s, 9);
    expect(gain.gold).toBe(5 * info.income.gold);
    expect(gain.wood).toBe(5 * info.income.wood);
    expect(gain.food).toBe(5 * info.income.food);
    expect(s.materials.stone).toBe(5 * info.materialIncome.stone);
    s.materials.stone = 1999;
    advance(s, 9);
    expect(s.materials.stone).toBe(2000);
  });

  it("читает прежний ×3 и отклоняет повреждённые лимиты, таймеры и множители", () => {
    const r = newBook(newGame(now, 7));
    r.incomeMs = 297000;
    const old = { ...r, paidIncome: undefined, incomeMultiplier: undefined };
    expect(readBook(old)).toEqual(r);
    expect(readBook({ ...old, incomeMultiplier: 4 })).toBeNull();
    expect(readBook({ ...old, incomeMs: 306001 })).toBeNull();
    expect(readBook({ ...old, paidIncome: 1 })).toBeNull();
    const paid = afterViews().rewards!;
    expect(readBook({ ...paid, paidIncome: 7 })).toBeNull();
    expect(readBook({ ...paid, incomeMultiplier: 5, incomeMs: 360001 })).toBeNull();
  });
});
