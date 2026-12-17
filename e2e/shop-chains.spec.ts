import { expect, test } from "@playwright/test";
import { PACKS, PACK_IDS, isBasic, type PackId } from "../src/store-catalog";
import { SAVE_KEY } from "../src/save";

// Make every offer reachable by playing the UI, keeping the same spend
// history for each branch. In particular, step 3 must still follow step 1+.
const branches = {
  standard: ["first", "firstPlus"],
  tier1: ["founder", "founderPlus"],
  handful: ["handful", "handfulPlus"],
  pouch: ["pouch", "pouchPlus", "chest", "vault"],
  chapter: ["level10", "level10Plus"],
  equipment: [
    "starter1",
    "starter1Plus",
    "starter2",
    "starter3",
    "starter3Plus",
    "starter4",
    "starter5",
    "starter6",
    "starter7",
    "starter8",
    "starter9",
  ],
} satisfies Record<string, PackId[]>;
const covered = new Set<PackId>(Object.values(branches).flat());
for (const id of PACK_IDS)
  if (!covered.has(id)) throw Error("No store path for " + id);

test.use({
  viewport: { width: 375, height: 730 },
  hasTouch: true,
  isMobile: true,
});
for (const [branch, items] of Object.entries(branches)) {
  test(
    "every pack can be claimed in the shop flow for " + branch,
    async ({ page }) => {
      await page.clock.setFixedTime(Date.UTC(2026, 11, 8, 7));
      // Day three opens all equipment within the first chapter, without
      // the multiplier on basic gems. The example starts with 10 charges.
      await page.goto(
        "/?demo=shop&level=11&day=3" +
          (branch === "tier1" ? "&group=tier1" : ""),
      );
      let gems = 1000,
        charges = 10;
      for (const id of items) {
        const tab = isBasic(id) ? "shop" : "bundles";
        await page.locator("[data-treasury=" + tab + "]").tap();
        const entry = page.locator("[data-pack=" + id + "]");
        const pack = PACKS[id];
        await expect(entry.locator(".pack-name")).toHaveText(pack.title);
        await expect(entry.locator(".pack-price")).toHaveText(
          (pack.price / 100).toFixed(2).replace(".", ",") + " €",
        );
        await entry.tap();
        await expect(page.locator(".checkout")).toContainText(pack.title);
        await page.locator("#confirm-pack").tap();
        await expect(page.locator("#award-title")).toHaveText("Спасибо!");
        await expect(page.locator(".shop-thanks")).toContainText(pack.title);
        const balance = page.locator(".award-purse [data-to]");
        const delta = await balance.evaluate(
          (el) =>
            Number(el.getAttribute("data-to")) -
            Number(el.getAttribute("data-from")),
        );
        if (pack.gems) expect(delta).toBe(pack.gems);
        else expect(delta).toBeGreaterThan(0);
        gems += pack.gems;
        charges += pack.charges;
        await page.locator("#award-continue").tap();
        await expect
          .poll(async () =>
            Number(
              (await page.locator("#gem-balance").innerText()).replace(
                /\D/g,
                "",
              ),
            ),
          )
          .toBe(gems);
        if (!isBasic(id)) await expect(entry).toHaveCount(0);
      }
      await page.locator("#modal-close").tap();
      await expect(page.locator("#charge-action")).toContainText(
        new Intl.NumberFormat("ru-RU").format(charges),
      );
      expect(
        await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY),
      ).toBeNull();
    },
  );
}
