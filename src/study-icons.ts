import type { ChapterStudy } from "./chapter-studies";
import type { Improvement } from "./game";

export type StudyIcon = Improvement | "gemStrength";

// Reuse approved artwork by subject. The original uniformTax already has
// its own pair of scales in the first chapter's council set.
export const APPROVED_STUDY_ICONS = {
  stoneStorage: "/icons/stone.svg",
  stoneTools: "/icons/studies/strength.png",
  spoilGold: "/icons/food.svg",
  ultraClicks: "/icons/shop/charge.png",
  timberStorage: "/icons/studies/racks.png",
  autoTap: "/icons/strength.svg",
  fishingNets: "/icons/studies/cartography.png",
  chestLimit: "/icons/supplies.svg",
  shipSlots: "/icons/tools/build.svg",
  chestGold: "/icons/studies/gift.png",
  townSupplies: "/icons/studies/townDiscount.png",
  adGems: "/icons/shop/handful.png",
  doubleStrength: "/icons/studies/masterStrength.png",
  riftFill: "/icons/studies/grading.png",
  offlineHours: "/icons/studies/lodging.png",
  fieldYield: "/icons/studies/harvest.png",
  premiumStrength: "/icons/studies/gemStrength.png",
  expertStrength: "/icons/studies/scouts.png",
  founding: "/icons/studies/collector.png",
  gardening: "/icons/resources/fertile.png",
} as const satisfies Record<
  Exclude<ChapterStudy, "uniformTax">,
  `/icons/${string}.${"png" | "svg"}`
>;

export function studyIconSource(id: StudyIcon) {
  return Object.hasOwn(APPROVED_STUDY_ICONS, id)
    ? APPROVED_STUDY_ICONS[id as keyof typeof APPROVED_STUDY_ICONS]
    : `/icons/studies/${id}.png`;
}

/** The adjacent localized title supplies the accessible name. */
export function studyIcon(id: StudyIcon) {
  return `<img class="study-icon" data-study-icon="${id}" src="${studyIconSource(id)}" width="28" height="28" alt="" draggable="false">`;
}
