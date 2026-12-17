// Hand-painted panoramic illustrations. The middle 112px form the desktop
// banner and the middle 40px read as a standalone portrait on a phone.
// Run node scripts/specialty-portraits.mjs [--check].
import { mkdir, readFile } from "node:fs/promises";
import { writeIcon } from "./grid-png.mjs";

const output = new URL("../public/art/specialty/", import.meta.url);
await mkdir(output, { recursive: true });
const workshop = JSON.parse(
  await readFile(new URL("study-icons.json", import.meta.url), "utf8"),
);
const palette = {
  ...workshop.palette,
  x: "#361c23", j: "#8e3929", s: "#d96841", t: "#f79555",
  n: "#ffbc76", E: "#ffdb94", H: "#fff1bd", F: "#ed6c4d",
  U: "#123d42", T: "#19665b", C: "#2b8659", J: "#76b04f",
  q: "#4b2542", z: "#773459", v: "#a64068", f: "#db5165",
  r: "#fc8562", Z: "#d7ed88", i: "#a3d8d1", W: "#fffef7",
  M: "#b55b2a", g: "#783b29", A: "#482937", Y: "#ffde68",
};
const sky = {
  0: "#68c5e1", 1: "#8ed9eb", 2: "#bce8e7",
  3: "#fbefa8", 4: "#ffe092", 5: "#ffb471",
  6: "#aabf75", 7: "#729f55", 8: "#4b793e", 9: "#395136",
};
const margin = 60, width = 112 + margin * 2;
let art;
// Stamps are placed at native resolution. Dots leave the previous layer intact.
function place(x, y, stamp, mirror = false) {
  const rows = stamp.trim().split("\n");
  const stampWidth = Math.max(...rows.map((row) => row.length));
  for (const [dy, row] of rows.entries()) {
    for (const [dx, key] of [...row].entries()) {
      if (key === ".") continue;
      const col = margin + x + (mirror ? stampWidth - 1 - dx : dx);
      if (art[y + dy] && col >= 0 && col < width) art[y + dy][col] = key;
    }
  }
}
function bands(stops) {
  art = [];
  for (const [end, shade] of stops)
    while (art.length < end) art.push(Array(width).fill(shade));
  if (art.length !== 48) throw Error("Incomplete background");
}
const cloud = `
.........HHHHH
......HHHWWWWWHH
.....HWWWWWWWWWWHH...HHH
..HHHWWWWWWWWWWWWWHHHHHHHH
HHHHHHHHHHHHHHHHHHHHHHHHHHHHH
..HHHHHHH.....HHHHHHHH
`;
const ridge = `
.........666666
.......66666666666......66666
....66666666666777766666666666666.......66
.6666666666667777777777766666666666666666666
666666666667777777777777777766666666666666666666
77777777777777777777777777777777777777777777777777
77788888887777777777777777788888877777777777777777
88888888888888888888888888888888888888888888888888
`;
const fir = `
........U
........U
.......UCQ
.......ULQQ
......UJGCU
......ULCQQ
.....UJGCCTU
....UCJJCCQQU
.....UGCCTQU
....UJLJJTTU
....ULJCCCTQU
...UJCCCCGTQQU
..UJJJJGTTQQQQU
....UCCCCTTQU
...UJLJCCCTTQU
..UJLCGCCTTCQQU
.UJCJJGCCCCTTQQU
UCCCCCTTTTTTQQQQU
...UQTTTTTTQQU
.....UUUoUUU
.......oko
.......oko
`;
const grain = `
....d
.d.dhd.d
dydhldyd
dlyhylyd
.dyadyd
dhladyld
.dyadyad
.dhdyad
..dyd
...d
...c
`;
const spark = `
..u
..u
uuluu
..u
..u
`;
const shoulders = `
............xxxxxxxxxxxx
............xkksssssjjkx
............xbtttttttsskx
...........xxxktntttsbxxox
.........xxuuuxnnnttsxuuexx
.......xxeuueeuxnttsxueeeewxx
.....xxHHuueewwuxkkxeueewwmmxx
....xwHeuwweeewemxebwwwwmmmcccx
...xewwxcewwewmmoobmmmmmbmbbkkkx
..xewweuxbmmcbboWWokcbccbkbbkbkkx
..xewweeexoboooyYyyoookokkbkbkkkx
.xewweewmmowwmoylyyocwwokkbkbbkoox
.xewwwwewcoewwobaykomemobcbkkbkobx
xewmwewwmboeemwoooowmecokkkbkkkokox
xwmweewmmkomweemwmmmemeokbkbbkookox
`;
const face = `
.........ooooooooooo
.......ookccccmcccbbkoo
......obcmwmmmmmcbbcbkoo
.....ocmwmmmmmmmcbbckbbko
....omwmmcccmbkbbkbbkbkbko
....ommcbbkobbkkokkgkkbkko
...ocmcbotntokottotkokkkoo
...ocmbosnEEEnnntttnsokkkko
...ombkoEEEEEEnnnnnntskkkko
...occotnjjjjnnnnjjjjtoobko
...obboEjbbbjnEEtjbbbjsobko
.oobcbonEEEEnnEEnnnnntsobkoo
oskbkonnnxxEnnEEnxxnntsobksto
otnbontnuWxEnnEEnWxEnntokknto
onnskonnnxxEnnEEnxxnntsojtnso
.ostjotnnkkEnnEntkknttsojsso
..oosknttttnnsttnnntttsojoo
....xsnFFttnnntnnntFFtjsxx
....xstttttonnnnnnonttsjx
.....xstttnnoeeeeonttsjx
......xstttnnoooonttsjx
.......xkssttnttttssko
.........xkssssssskx
...........xxxxxxx
`;
function tint(s, colors) {
  return [...s].map((c) => colors[c] ?? c).join("");
}
async function finish(name, colors) {
  await writeIcon(output, name, art.map((row) => row.join("")), {
    ...palette, ...sky, ...colors,
  });
}

// A red braid and saffron hat against fields in late summer.
bands([[6, "0"], [11, "1"], [19, "2"], [24, "3"], [28, "6"],
  [31, "7"], [34, "h"], [40, "y"], [44, "a"], [48, "d"]]);
place(-48, 10, cloud, true);
place(131, 7, cloud);
place(-53, 21, ridge, true);
place(117, 21, ridge);
place(-33, 5, spark);
place(121, 13, spark);
place(3, 5, cloud);
place(79, 10, cloud, true);
place(-4, 21, ridge);
place(69, 21, ridge, true);
place(5, 15, `
....bbbb......bbb
....bwbb.....bwwb
.....bwwb...bwwb
......bwwb.bwwb
.......bwobwwb
......bboyobb
.....bbwwobwbb
....bbwwbkkbwwb
...bbwwbewwbwwbb
..bbwwbewwwwbbwb
..bbbbeewweewbbb
.....beewwwmmb
....beewkwwkmb
....beewwwwmmb
....bwwbkkbwmb
....bwwbkkbwmb
...bbbbbbbbbbbb
`);
const cottage = `
.......bbbbb
......bwmmmaa
.....bwwmymmaa
....bwwmmyyjaab
...bwwmyydjeeajb
..bmmyyydbjwwejb
..bbbbbbbbeeebbb
...beejwmbwbbwjb
...beewwmbwkkwjb
...bbbbbbbbbbbbb
`;
place(-44, 18, cottage);
place(-28, 21, cottage, true);
place(89, 19, cottage);
place(144, 18, cottage, true);
for (const [x, y] of [[-56,26],[-47,27],[-36,30],[-25,27],[-20,31],[-12,25],
  [-48,38],[-30,36],[-22,39],[-8,35],[114,26],[126,31],[136,25],[142,28],
  [154,28],[164,24],[119,37],[128,39],[143,38],[156,36],[166,36],[-2,25],[7,32],[17,28],[22,31],[27,27],[80,27],
  [89,28],[99,25],[106,30],[-1,39],[13,39],[94,39],[103,36]]) place(x, y, grain);
place(29, 6, spark);
place(82, 20, spark);
place(38, 33, tint(shoulders,{c:"R",b:"X",m:"r",k:"k",w:"e",e:"u"}));
place(42, 12, tint(face, {c:"d",m:"a",b:"b",g:"k"}));
place(65, 26, `
..ooo
.obcao
.ocmco
.obako
..oko
.omabo
.mcmkko
.ombcbo
..okkkko
..ocmabko
...ocdbko
....obkko
...oRRXo
...oRXRo
...odado
..ombabko
..omboobo
`);
place(38, 1, `
...............ooooooo
............oooyhhhhhyaoo
..........ooyhllllhyhyyyao
.........oyhlllllyhyyayyyao
........oyhllhlylyhyyyayadao
.......oyhhllhylhhyyayayyadao
.......ohhhlhhylhyyyaayyaybao
......oyyhlhhlyyyyayayayadaabo
......ohhhlhlyhyyayayyayaadabo
......oyyyyyyhyayyayayayadadbo
......oRRrrrRXXRRRRRRRRXXXkkko
.....oorrRRXXRRRRRRRXXXkkkkkkko
...ooyyRRRRRRRXXXXXXkkkkkdaayaaooo
.oollllllhyyyyyyaaaaddyyyyhyyayadao
oylhlhlhhlyhhhhylyhyhyyhyayaadyadaao
oyhyyhylyyyyayyyyaaayaadadadacccdbbo
.obbbbbddddddadadddbbbbbbbbbbbkkkko
...ooooookkkbbbbbbkkkkkkkoooooooo
.........oooooooooooooooo
`);
place(65, 11, `
....QGQ
..QGLGQ
.XXXGQo
XrrRRo
XRhRRo
.RRRXo
.QXo
`);
place(42, 35, `
.....oHHuuuo
.....oeeuuuoo
.....oowwwwmoo
.....oxooooobo
.....oXXRRRrrbo
.....oRRRRrrRRbo
.....orrrRRRXXbo
.....orRRXXXXkbo
.....oRRXXXXkkbo
.....oRRXXXkbbko
.....oRRXXkkoobko
.....oRRXXkbbbbbo
.....oRXkkkkkbbbo
`);
place(30, 21, `
........o
...o...oyo
..oho..olo...o
..olyooyho..oyo
..oyhoohho.olyo
o.oylyoyoooyhho
yo.oyhoyhoyhyo.o
lyo.oyohholyoooy
yyooyyohhoyooolo
oyo.oyoohoyoyhyo
.oyooyoyhoyhyo
..oyooyahoyyo
...ooooyhoyo
....oaaohyo
.....oaoyoo
......oayokoo
......oowokmoo
......oktttnxo
.....oknEEnnx
.....okmtnttx
......ojntttx
.......okkkko
........oaybo
........obboo
........obbo
.........oo
`);
await finish("food");

// A woodsman beneath the firs. A visible steel axe head reads even at 48px.
bands([[6, "0"], [14, "1"], [22, "2"], [27, "6"], [32, "7"],
  [36, "8"], [43, "9"], [48, "Q"]]);
place(-40, 6, cloud, true);
place(115, 3, cloud);
place(-54, 18, ridge);
place(114, 20, ridge, true);
place(25, 4, cloud);
place(70, 10, cloud, true);
place(-1, 21, ridge, true);
place(69, 21, ridge);
for (const [x, y] of [[-65,8],[-52,10],[-36,6],[-25,14],[-17,3],
  [113,5],[127,13],[137,11],[149,4],[161,9],[-56,18],[-40,22],[-30,25],
  [-20,20],[-13,26],[110,24],[122,15],[136,22],[145,19],[161,15],
  [113,28],[131,30],[153,28],[-65,28],[-55,27],[-44,31],[-5,10],[9,4],[22,9],[76,4],[86,11],[95,6],[103,10],
  [1,19],[15,17],[24,22],[74,17],[89,24],[100,19],[-6,27],[8,28],[20,29]])
  place(x, y, fir, x % 2 === 0);
place(80, 31, `
....kkkkkkkk
...kcmwmmmmcbkk
..kmmcccccccbkk
..kcbbbbbbbbkko
..okkkkkkkkkkkokkkkk
..okewwwwwweokmwwwwmk
..owmcwmmcmwmoccccbmko
..owmbmmwbmwmobmmwbbko
..ocmbwwbcmmcobbmmbbko
..obbbbbbbbbbkbbbbbbko
..ooooooooooooooooooo
`);
place(-22, 14, spark);
place(127, 13, spark);
place(17, 7, spark);
place(79, 10, spark);
place(37, 33, tint(shoulders,{w:"T",e:"C",u:"J",H:"L",m:"Q",b:"U",c:"T"}));
place(39, 4, `
................ooooo
............ooooCCCCCoo
.........oooCJJLLLLJJCCoo
.......ooCJJLLLLJLJJJJCCCo
......oCJJLLLJLLJJJJCCCTTCo
.....oCJLLLJJLJJJJCCCCCTTTCQ
....oCJJLLLJJJJCCCCTTCTTTQTQo
...oCJJLLJJJJCCCCTTTCTTQQQQQQo
...oJJJJJJJJCCCCTTTTTTQQQQQQQU
..oCJJJJJCCCCCTTTTTTQQQQQQQUUUQ
..oJJJJCCCCTTTTTTTQQQQQQQQUUQUUQ
.oCJJCCTTTTTTTTQQQQQQQQUUUUQTUUQ
.oCCCTTTTTTQQQQQQQQQUUUUUUQQTUQUo
.oCCTTTTQQQQQQQQQQUUUUUUUQQTTUQUo
.oCTTTQQQQQQQQQUUUUUUUUUQQTTQQQUUo
.oTTTQQQQQUUUUUUUUUUUUUQQTTTQQQUUo
.oTTQQQUUUUUUUUUUUUUUUUQTTTTQQQUUo
.oTTQQQUUUUUUUUUUUUUUUUQTTTTQQQUUo
.oTQQQUUUUUUUUUUUUUUUUUQQTTTQQQUUo
oCTQQQUUUUUUUUUUUUUUUUUQQTTTQQQUUo
oCTQQQUUUUUUUUUUUUUUUUUQQTTTQQQUUo
oCTQQQUUUUUUUUUUUUUUUUUQQTTTQQQUUo
oTTQQQUUUUUUUUUUUUUUUUUQQTTTQQQUUo
oTQQQUUUUUUUUUUUUUUUUUUQQTTTQQQUUo
oTQQUUUUUUUUUUUUUUUUUUUQQTTTQQQUUo
oTQQUUUUUUUUUUUUUUUUUUUQQTTTQQQUUo
oQQUUUUUUUUUUUUUUUUUUUQQTTTQUUUUo
oQQUUUUUUUUUUUUUUUUUUQQTTTQUUUUUo
oQUUUUUUUUUUUUUUUUUUQQTTTQUUUUUo
oUUUUUUUUUUUUUUUUUUQQTTTQUUUUUo
oUUUUUUUUUUUUUUUUQQTTTQUUUUUUo
.ooooooUUUUUUQQQQCTTTQUUUUUUo
.......ooooooTTTTTTTQUUUUooo
.............oooooooooooo
`);
place(41, 12, tint(face, {c:"b",m:"c",b:"k",g:"k",F:"s",t:"s",s:"j",n:"t",E:"n"}), true);
place(40, 6, `
...............CCCCC
............CCCJJJLJCCTT
..........CCJJLLJLLJJCCCT
........CJJJLLJLJJJCCCCCCT
......CJJLLJJJJJJCCCCTTTTTT
.....CJJLJJJCCCCTTTTTTTTTQQQ
....CJJJJJCCTTTTTTQQQQQQQTTQQ
...JJJCCCCTTTTQQQQTTTTTTTQQQQQ
..CJJCCCCTTTTTTTTQQQUUUUUUTTTQQ
..CJJCCCTTTQQQQQUUUUoooUUUQTTQQ
..CJCTTTQQQUUUUooooo...ooUUQTTQ
..CCTTQQQUUoooo..........oUQTTQQ
..CCTQQQooo...............oUQTTQ
..CTTQUo..................oUQTTQ
..TTQUo...................oUQTTTQ
..TQUo....................oUQTTTQ
..QQUo....................oUQTTTQ
..UQo.....................oUQTTTQ
`);
place(43, 26, `
oo...................kk
kbko................okk
kbkko..............ogko
kcbbko....sst....ogbkko
obcbbkooootntoooobbkkko
.obbcbmcccbobccccbbkko
.oobbccbbboookbbbkkooo
..okbkkkooeewookkkbko
..okcbkbbbbkkbbbbbko
...okbcbcbbbbbbkkko
...okbcmbbcbcbkbko
....okcbbbcbcbkko
.....okbkbcbbkko
......oobkbbkko
........okbkoo
.........ooo
`);
place(29, 11, `
....ooo
...omwmo
.ooowmco
oKKDSSSDo
oDSSSBSSDoo
oBSSSSSDSDDoo
oBSDDDSSDSSSSoo
ooooDDDDDSBBBBBo
...okboDDDBIBBIo
...omcooDSBIIBIo
...owcoooDBIIBIo
...omco.ooDBIBIo
...omco..ooDBBIo
...omco....ooBBo
...omco......ooo
...owco
...omco
...omco
...omco
...omco
...omco
...omco
...omco
...omco
...omco
...omcoo
..obnEtso
..onnntto
..ostttto
..otnnnso
..ojsttjo
...okkoo
...omco
...omco
...omco
...occo
...okko
`);
place(39, 17, spark);
await finish("wood", {0:"#4eaebf",1:"#72ced3",2:"#abe2d0",6:"#79b26a",7:"#57a06c",8:"#327963",9:"#195750"});

// A merchant with a coin and a feathered cap at the cloth market.
bands([[7, "0"], [15, "1"], [22, "2"], [28, "3"], [34, "4"],
  [39, "m"], [44, "c"], [48, "b"]]);
place(-40, 10, cloud, true);
place(127, 5, cloud);
place(16, 5, cloud);
place(80, 11, cloud, true);
const tower = `
.......k
.......kRRR
.......kRRRR
......kRk
.....kRrRk
.....kRrRk
....kRrRRXk
...kRrrRRRXk
..kRrrRRRXXkk
.kkkkkkkkkkkkk
..bemmmwcbbbb
..beeeeeccbbb
..bewkwecbkbb
..bewkwecbkbb
..bewwweccbbb
..beeeemccbbb
..bwmmwmccbbb
..beewwmccbbb
..bewwweccbbb
..beeeemccbbb
..bwmmwmccbbb
..beewwmccbbb
..bewwweccbbb
..beeeemccbbb
`;
place(-53, 7, tower);
place(-19, 10, tower, true);
place(124, 9, tower);
place(145, 7, tower, true);
place(24, 5, tower);
place(78, 4, tower, true);
const stall = `
...bbbbbbbbbbbbbbbbbbbbbbbbbb
...cHHHHrrrrHHHHrrrrHHHHrrrrc
..cHHHHrrrrHHHHrrrrHHHHrrrrc
..ceeeerrrreeeerrrreeeerrrrc
.ceeeeRRRReeeeRRRReeeeRRRRc
.ceeeeRRRReeeeRRRReeeeRRRRc
cHHHHRRRRHHHHRRRRHHHHRRRRc
cmmmwXXXXmmmwXXXXmmmwXXXXc
cwmmbbXXbwmmmbXXbwmmmbXXbc
.obbokkkkkkkkkkkkkkkkkkko
.oboAAAAAAAAAAAAAAAAAAoko
.oboAAAoooAAAAAAAAAAAAoko
.oboAAoyyaoAAAAAAAAAAAoko
.oboAoyyaaaoAAAAmmoAAAoko
.oboooMMMMoooAAoemmoAAoko
.omwmwmmmmmmmmmmmmmmwmwmo
.obbabbabbbbaabbabbbbbkko
.ocmmccccmmccmcmmccmcccko
.obbbbbbbbbbbbbbbbbbbbbko
.obcbbbccccbbbcbcccbcbbko
.okkkkkkkkkkkkkkkkkkkkkko
`;
const cloth = tint(stall, {r:"i", R:"C", X:"U"});
place(-61, 19, stall);
place(-31, 16, cloth);
place(118, 22, cloth, true);
place(147, 20, stall, true);
place(-1, 21, stall);
place(87, 16, stall, true);
place(15, 7, spark);
place(94, 8, spark);
place(38, 33, tint(shoulders,{w:"f",e:"v",u:"r",H:"e",m:"z",b:"q",c:"z"}));
place(42, 12, tint(face, {c:"g",m:"b",b:"A",g:"A",F:"t"}));
place(45, 28, `
.xxx.............xxx
..x...............x
..x...okko..okko..x
..oxoogbkkookkgbooox
..xkbgkkoowwoookbgkx
...oxxoooxbbxooooxo
.........xkkx
..........xx
`);
place(40, 4, `
.............xxxxxxxxxx
.........xxxxrrrrfffrfvxxx
.......xxrffrrffrrffvvvfffxx
......xrfrrfffffffvvffffvffvxx
.....xfrffrrffffvvvfffvvfvfvfvx
....xvfffrfffvvvvffffvvvfvzvffx
...xvffrfffvvvvvffvvvvvvvzzvvvvx
..xfvrfffvvvffvvvvvzzvvzzzzvvvvx
.xvffffvvvfvvvvzzzzzzzzzzzvvvzzx
.xvfffvvvzzzzzzzzQQzzzzzzzzzzzqx
.xvzzzzzzqqqqqqqqqqqqqqqqqqqqxx
.xxqqkyyyyyhhhyhhyyyyyyyyaqqxx
...xxklweeeewwhhhyyyaaaadkkx
.....xkaaaaadddaaaaaaddkkkx
......xxxxxxxxxxxxxxxxxxxx
`);
place(63, 1, `
...........xxxx
.........xxWWhx
........xWWWex
......xxWWWex
.....xWWWWex
....xWWWWex
....xWWux
...xWWux
..xWuex
..xuex
.xuex
.xex
.ex
.oyyo
oyllyo
ohyyyo
.oado
..oo
`);
place(59, 14, `
..ooo
.oyhyo
oyAIAyo
oyIDNyo
.oyaao
..ooo
`);
place(32, 27, `
....oooooo
..ooyhhhhyoo
.oyhlllyhyyao
.ohlwyaywahyo
oylhyayayayah
ohhyyaayyayayb
oyhhyoyoyoyabb
oyyhayyyyyyadb
.oyhybbbbayab
.oyyhhhyyyaaob
..obyyaaaaboo
...ookkkkkoo
...otnntxo
...oEnntxso
...otttxnso
...onnttsx
...ostttsx
....xkkkx
...xzzffvx
..xvvfrrfvx
.xzzffvvfvzx
`);
place(31, 26, spark);
place(77, 21, spark);
await finish("gold", {0:"#c4786b",1:"#fba475",2:"#ffd087",3:"#ffed9d",4:"#f8bf5f"});
