import { describe, expect, it } from "vitest";
import { newGame } from "../src/game.ts";
import { abbreviated } from "../src/goods-ui.ts";
import { offerFor, purchase } from "../src/market.ts";
import { shopOffers } from "../src/store.ts";
import { treasuryPanel } from "../src/treasury-ui.ts";
import { gemStudyOffer, improvementsMenu, studyConfirmation } from "../src/ui.ts";

const now = Date.UTC(2026, 11, 12, 12);

describe("магазин и исследования", () => {
  it("с третьего уровня показывает четыре пакета перед бесплатными наградами", () => {
    const s = newGame(now, 17);
    s.level = 3;
    const html = treasuryPanel(s, "shop", undefined, "Не хватает 1 гема", now);
    const offers = /data-(?:pack|reward|cabinet)="([^"]+)"/g;
    expect(Array.from(html.matchAll(offers), (m) => m[1])).toEqual([
      "handful", "pouch", "chest", "vault", "daily", "active", "rewards",
    ]);
    expect(html).toContain("Не хватает 1 гема");
    expect(html.indexOf("Не хватает 1 гема")).toBeLessThan(html.indexOf("data-pack="));
    const bundles = treasuryPanel(s, "bundles", undefined, "", now);
    expect(bundles).toContain("Первый набор появится на 5-м уровне замка.");
    expect(bundles).not.toMatch(offers);
    const market = treasuryPanel(s, "market", undefined, "", now);
    expect(market).not.toContain("data-order=");
    expect(market).toContain("Награды за просмотр");
  });

  it("показывает ответ рядом с выбранной наградой и скрывает бонусы при подтверждении", () => {
    const s = newGame(now, 17);
    s.level = 6;
    for (const reward of ["daily", "active"] as const) {
      const text = "Получено +10 гемов";
      const html = treasuryPanel(s, "shop", undefined, { reward, text }, now);
      expect(html).toContain(text);
      expect(html.indexOf(text)).toBeGreaterThan(html.indexOf(`data-reward="${reward}"`));
      expect(html.indexOf(text)).toBeLessThan(html.indexOf(
        reward === "daily" ? 'data-reward="active"' : 'class="gem-tasks"',
      ));
    }
    const checkout = treasuryPanel(s, "shop", undefined, "", now, {
      group: "regular", offers: [], pending: shopOffers(s, now)[0],
    });
    expect(checkout).toContain('id="confirm-pack"');
    const confirm = treasuryPanel(s, "market", offerFor(s, "gold", now), "", now);
    expect(confirm).toContain('id="confirm-order"');
    for (const view of [checkout, confirm])
      expect(view).not.toMatch(/data-(reward|cabinet|treasury)=/);
  });

  it("оставляет награды на одной вкладке и кирку только в исследованиях", () => {
    const s = newGame(now, 17);
    s.level = 11;
    for (const view of ["shop", "bundles", "market"] as const) {
      const html = treasuryPanel(s, view, undefined, "", now);
      expect(html.match(/data-treasury="[^"]+"/g)).toEqual([
        'data-treasury="shop"', 'data-treasury="bundles"', 'data-treasury="market"',
      ]);
      for (const reward of ["daily", "active"]) {
        expect(html.includes(`data-reward="${reward}"`)).toBe(view === "shop");
      }
      if (view === "market") {
        expect(html).toContain("data-order=");
        expect(html.indexOf('data-cabinet="rewards"')).toBeGreaterThan(html.lastIndexOf("data-order="));
      }
      expect(html).not.toContain('data-order="strength"');
      expect(html).not.toContain("Самоцветная кирка");
    }
    expect(improvementsMenu(s).match(/data-study-gems="gemStrength"/g)).toHaveLength(1);
  });

  it("отклоняет старую цену после покупки ранга", () => {
    const s = newGame(now, 17);
    s.level = 4;
    s.gems.balance = 200;
    const q = gemStudyOffer(s, "gemStrength");
    expect(q).toMatchObject({ rank: 0, gemPrice: 90, max: 5 });
    expect(studyConfirmation(s, "gemStrength", q.rank, q.gemPrice)).toContain("Останется");
    expect(purchase(s, offerFor(s, "strength", now), now)).toBeNull();
    const stale = studyConfirmation(s, "gemStrength", q.rank, q.gemPrice);
    expect(stale).toContain("Условия изменились");
    expect(stale).toMatch(/id="study-confirm"[^>]+disabled/);
    expect(gemStudyOffer(s, "gemStrength")).toMatchObject({ rank: 1, gemPrice: 110 });
  });

  it("сокращает крупные числа в шапке без округления вверх", () => {
    expect(abbreviated(999_999_999_999_999, true)).toBe("999трлн");
    expect(abbreviated(1_299_999_999_999, true)).toBe("1,2трлн");
    expect(abbreviated(Number.MAX_SAFE_INTEGER, true)).toBe("9квдр");
  });
});
