import { describe, expect, it } from "vitest";
import { getTile, newGame } from "../src/game";
import { isShipwreck, MAX_STOCK, SALVAGE, type Salvage } from "../src/find-data";
import { demoFor } from "../src/demo";
import { onDiscovery, salvage } from "../src/finds";
import { findGain, previewFind, salvageCard } from "../src/find-ui";
import { number } from "../src/goods-ui";

const text = (html: string) => html.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();

function example(id: Salvage, level = 11) {
  const s = newGame(100, 38181);
  const t = getTile(s, -18, 16)!;
  s.level = level;
  s.resources.gold = 2000000;
  t.terrain = isShipwreck(id) ? "water" : "grass";
  if (isShipwreck(id)) t.biome = "sea";
  t.find = id;
  return { s, t };
}

describe("find amounts on the tile and in the inspector", () => {
  it("uses a lake for both demo wrecks and shows the same level before and after discovery", () => {
    const s = demoFor("finds")!.state;
    const wrecks = s.tiles.filter((t) => isShipwreck(t.find));
    expect(wrecks).toHaveLength(2);
    for (const t of wrecks) {
      expect(t.biome).toBe("lake");
      expect(salvageCard(s, t, 1000)?.tag).toBe("Можно разобрать");
      const earlier = { ...s, level: 14 };
      expect(previewFind(earlier, { ...t, revealed: false }, 1000, 100).description).toContain("с уровня 15");
      expect(salvageCard(earlier, t, 1000)?.tag).toBe("С уровня 15");
    }
  });

  it("shows only the net change above the city and the separate follow-up cost", () => {
    const { s, t } = example("ruin-large");
    const quote = "Разбор −175 000 Награда +680 239 Итог +505 239";
    expect(text(previewFind(s, t, 1404, 600).yieldPanel)).toBe(quote);
    expect(findGain({ id: "ruin-large", loot: {} })).toBe("");
    t.revealed = true;
    expect(text(salvageCard(s, t, 1404)!.yieldPanel)).toBe(quote);
    const city = salvage(s, t, "ruin-large", 1404)!;
    expect(text(findGain(city))).toBe("+505 239");
    expect(city.next).toBe("wreck-cart");
    expect(text(salvageCard(s, t, 1404)!.yieldPanel)).toBe(
      "Разбор −500 Награда 0 Итог −500",
    );
    expect(text(findGain(salvage(s, t, "wreck-cart", 1404)!))).toBe("−500");
    expect(s.resources.gold).toBe(2504739);
  });

  it.each(Object.keys(SALVAGE) as Salvage[])(
    "quotes %s without paying, then shows the actual gold and each other resource once",
    (id) => {
      const { s, t } = example(id, 24);
      const before = s.resources.gold;
      const preview = previewFind(s, t, 1000, 100);
      t.revealed = true;
      const card = salvageCard(s, t, 1000)!;
      expect(card.yieldPanel).toBe(preview.yieldPanel);
      expect(s.resources.gold).toBe(before);
      const receipt = salvage(s, t, id, 1000)!;
      const gain = findGain(receipt);
      const diff = s.resources.gold - before;
      const signed = (diff < 0 ? "−" : diff > 0 ? "+" : "") + number(Math.abs(diff));
      expect(gain).toContain(">" + signed + "</strong>");
      expect(card.yieldPanel).toContain(">" + signed + "</strong>");
      expect(gain.match(/<strong/g)).toHaveLength(1);
      expect(gain).not.toContain("Разбор");
      for (const [k, n] of Object.entries(receipt.loot)) {
        if (k === "gold") continue;
        for (const html of [card.yieldPanel, gain]) {
          expect(html).toContain("+" + number(n));
          if (k === "fish") expect(html).toContain("рыба");
          else expect(html).toContain("/icons/" + (k === "charges" ? "strength" : k) + ".svg");
        }
      }
    },
  );

  it("does not promise resources lost to a storage limit", () => {
    const { s, t } = example("wreck-ship", 15);
    t.revealed = true;
    s.resources.gold = MAX_STOCK;
    s.gems.balance = MAX_STOCK;
    s.materials.iron = MAX_STOCK - 9;
    s.finds!.fish = MAX_STOCK;
    const card = salvageCard(s, t, 200000)!;
    const receipt = salvage(s, t, "wreck-ship", 200000)!;
    expect(receipt.loot).toEqual({ gold: 95000, iron: 9 });
    expect(text(card.yieldPanel)).toContain("Награда +95 000 Итог 0");
    expect(text(findGain(receipt))).toContain("+9");
    for (const html of [card.yieldPanel, findGain(receipt)]) {
      expect(html).not.toContain("gems.svg");
      expect(html).toContain("iron.svg");
      expect(html).toContain(">0</strong>");
    }
  });

  it("shows chest bonuses and fish even when no salvage price or icon exists", () => {
    const { s, t } = example("ruin-small");
    t.find = "chest-rich";
    t.terrain = "grass";
    const receipt = onDiscovery(s, t, 1, { gold: 70000, gems: 5 })!;
    expect("id" in receipt).toBe(true);
    if (!("id" in receipt)) return;
    expect(text(findGain(receipt))).toBe("+70 000+5");
    expect(findGain(receipt)).toContain("gems.svg");
    expect(text(findGain({ id: "wreck-boat", price: 20000, loot: { fish: 1, gold: 3000 } })))
      .toBe("−17 000+1 рыба");
  });
});
