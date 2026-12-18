/** Native pixels relative to the centre of one 96 × 48 water diamond. */
export const BOAT_OFFSET = [-16, -10] as const;
export const FISH_OFFSETS = {
  Р05: [4, 3],
  Р06: [0, 4],
  Р13: [5, 5],
  Р19: [-2, 2],
} as const;
export const FISH_START = { Р05: 0, Р06: 40, Р13: 80, Р19: 120 } as const;
export const BOAT_PIVOT = [56, 98] as const;
export const FISH_PIVOT = [48, 24] as const;
export type Stock = keyof typeof FISH_OFFSETS;
export const STOCK_ART = {
  small: "Р05", medium: "Р06", big: "Р13", huge: "Р19",
} as const satisfies Record<import("../world").Fish, Stock>;
/** A separate atlas can put the shoal around the centred vessel near a wharf. */
export const INSHORE_BOAT = [0, 0] as const;
export const INSHORE_FISH = [0, 0] as const;
export const ACTOR_ORDER = (
  a: { x: number; y: number },
  b: { x: number; y: number },
) => a.x + a.y - b.x - b.y || a.x - b.x;
/** A small fleet with unison avoided. Keep a single phase per fishing spot,
 * shared by the boat and its shoal, never used to determine occlusion. */
export const FISHING_GROUP = [
 {x:18,y:15,id:"Р19",phase:8},
 {x:18,y:16,id:"Р06",phase:18},
 {x:19,y:15,id:"Р05",phase:0},
 {x:19,y:16,id:"Р13",phase:30},
] as const;
