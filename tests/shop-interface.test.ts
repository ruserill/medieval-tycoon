import { describe, expect, it } from "vitest";
import { newGame } from "../src/game.ts";
import { abbreviated } from "../src/goods-ui.ts";
import { offerFor, purchase } from "../src/market.ts";
import { treasuryPanel } from "../src/treasury-ui.ts";
import { gemStudyOffer, improvementsMenu, studyConfirmation } from "../src/ui.ts";

const now = Date.UTC(2026, 11, 12, 12);

describe("магазин и исследования", () => {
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
