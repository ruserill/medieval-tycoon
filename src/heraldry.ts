import { BANNERS, type Banner } from "./world.ts";

// Edge, shaded fold, main fabric, crease and sunlit fold. Gold trim stays
// on the mine independently of the dye selected for the fabric.
const dyes: Record<Banner, [string, string, string, string]> = {
  amber: ["#763618", "#cb6819", "#a14c13", "#ffe587"],
  azure: ["#213452", "#2565a4", "#184c7a", "#88e0f1"],
  berry: ["#601d36", "#99273b", "#7d2138", "#ff9470"],
  fern: ["#143d39", "#22694e", "#195544", "#89db8d"],
};
export function clothColours(banner: Banner) {
  const [edge, shade, crease, light] = dyes[banner];
  return { edge, shade, cloth: BANNERS[banner][1], crease, light };
}

export function fliesBanner(name: string) {
  return name === "tower" || name === "tower-scout" || name === "royalMine" || name === "quarryCrane";
}

export function flagTexture(name: string, banner: Banner) {
  return banner === "amber" || !fliesBanner(name) ? name : name + "-" + banner;
}
