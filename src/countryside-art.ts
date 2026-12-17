import { type Ctx, poly, ellipse, line } from "./drawing";
import { paintChapel } from "./chapel-art";
import { paintWindmill, paintSails, MILL_SAIL_SIZE } from "./windmill-art";
import { paintFarm } from "./farm-art";
import {
  paintHouse,
  paintLumber,
  paintWell,
  paintTower,
  paintLantern,
  paintGarden,
} from "./homestead-art";
import { paintSeam } from "./mine-art";
import { BANNERS, type Banner } from "./world";
import { flagTexture } from "./heraldry";
import { paintRoyalMine } from "./royal-mine-art";

export function countryTextures(
  texture: (key: string, w: number, h: number, draw: (c: Ctx) => void) => void,
) {
  // The world, inspector and build menu all use these same keyed canvases.
  const plot = (key: string, paint: (c: Ctx) => void) =>
    texture(key, 112, 119, (c) => {
      c.translate(56, 98);
      paint(c);
    });
  plot("house", paintHouse);
  for (const banner of Object.keys(BANNERS) as Banner[]) {
    plot(flagTexture("tower", banner), (c) => paintTower(c, false, banner));
    plot(flagTexture("tower-scout", banner), (c) =>
      paintTower(c, true, banner),
    );
    plot(flagTexture("royalMine", banner), (c) => paintRoyalMine(c, banner));
  }
  plot("lantern", paintLantern);
  plot("garden", paintGarden);
  plot("farm", paintFarm);
  plot("lumber", paintLumber);
  plot("well", paintWell);
  plot("vein", (c) => paintSeam(c, "vein"));
  plot("mine", (c) => paintSeam(c, "mine"));
  plot("abandoned", (c) => paintSeam(c, "abandoned"));
  for (const ruined of [false, true]) {
    const prefix = ruined ? "ruined-" : "";
    plot(prefix + "chapel", (c) => paintChapel(c, ruined));
    plot(prefix + "windmill", (c) => paintWindmill(c, ruined));
  }
  plot("mill-base", (c) => paintWindmill(c, false, false));
  texture("mill-sails", MILL_SAIL_SIZE, MILL_SAIL_SIZE, (c) => {
    c.translate(MILL_SAIL_SIZE / 2, MILL_SAIL_SIZE / 2);
    paintSails(c);
  });
  texture("rich", 100, 58, (c) => {
    poly(
      c,
      [
        [50, 4],
        [94, 26],
        [50, 48],
        [6, 26],
      ],
      "#49883b52",
    );
    for (const [x, y] of [
      [22, 25],
      [31, 22],
      [59, 34],
      [67, 31],
      [72, 27],
    ]) {
      c.fillStyle = "#5c922e";
      c.fillRect(x - 2, y - 2, 3, 3);
      c.fillRect(x + 2, y - 4, 2, 4);
      c.fillStyle = "#a5d643";
      c.fillRect(x - 2, y - 3, 1, 3);
      c.fillRect(x + 1, y - 2, 2, 2);
      c.fillStyle = "#fff6d5";
      c.fillRect(x, y - 5, 3, 3);
      c.fillRect(x - 1, y - 4, 5, 1);
      c.fillStyle = "#ffab27";
      c.fillRect(x + 1, y - 4, 1, 1);
    }
  });
  for (const [region, fill] of [
    ["pines", "#277c6248"],
    ["highlands", "#db984448"],
  ]) {
    texture("region-" + region, 100, 58, (c) => {
      poly(
        c,
        [
          [50, 3],
          [96, 26],
          [50, 49],
          [4, 26],
        ],
        fill,
      );
    });
  }
  texture("interest", 34, 38, (c) => {
    ellipse(c, 17, 33, 7, 3, "#47322a73");
    line(
      c,
      [
        [16, 24],
        [17, 32],
      ],
      "#654027",
      2,
    );
    poly(
      c,
      [
        [4, 14],
        [16, 1],
        [30, 14],
        [17, 30],
      ],
      "#ffda7e",
      "#53351f",
    );
    poly(
      c,
      [
        [7, 14],
        [16, 4],
        [27, 14],
        [17, 26],
      ],
      "#426450",
    );
    poly(
      c,
      [
        [17, 6],
        [19, 12],
        [25, 14],
        [19, 16],
        [17, 23],
        [15, 16],
        [9, 14],
        [15, 12],
      ],
      "#ffe295",
    );
  });
}
