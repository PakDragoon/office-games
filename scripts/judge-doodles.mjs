// The test doodles for scripts/judge-bench.mjs: twelve words, each drawn six ways.
// The marks were tuned on the first eight only; sun, boat, snowman and clock were kept back to check them.
//   simple    the word and nothing else, drawn clearly
//   detailed  the same drawing with more parts that belong to it
//   sloppy    the simple drawing by a very shaky hand
//   dotty     the simple drawing on a page full of random dots, to look busy
//   wrong     a clear drawing of something else
//   scribble  meaningless lines
const BLACK = 0, RED = 1, ORANGE = 2, YELLOW = 3, GREEN = 4, BLUE = 5, BROWN = 8;
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
const line = (pts, c = BLACK, w = 0) => ({ c, w, p: pts.flat() });
const arc = (x, y, rx, ry = rx, from = 0, to = 360, c = BLACK, w = 0) => {
  const pts = [];
  for (let a = from; a <= to; a += 12) pts.push([x + rx * Math.cos((a * Math.PI) / 180), y + ry * Math.sin((a * Math.PI) / 180)]);
  return line(pts, c, w);
};
const box = (x, y, w, h, c = BLACK) => line([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], c);
/** Points every ~20 px, each moved a little: the hand that held the mouse. */
function hand(strokes, shake) {
  return strokes.map((s) => {
    const p = [];
    for (let i = 0; i < s.p.length; i += 2) {
      const [x, y] = [s.p[i], s.p[i + 1]];
      if (i) {
        const [a, b] = [s.p[i - 2], s.p[i - 1]];
        const n = Math.floor(Math.hypot(x - a, y - b) / 20);
        for (let k = 1; k < n; k++) p.push(a + ((x - a) * k) / n + rnd() * shake, b + ((y - b) * k) / n + rnd() * shake);
      }
      p.push(x + rnd() * shake, y + rnd() * shake);
    }
    return { ...s, p: p.map((v, i) => Math.max(0, Math.min(i % 2 ? 599 : 799, Math.round(v)))) };
  });
}

const cloud = (x, y, s = 1) => [arc(x - 90 * s, y, 60 * s, 45 * s, 90, 280), arc(x - 20 * s, y - 45 * s, 65 * s, 50 * s, 180, 350), arc(x + 80 * s, y - 10 * s, 60 * s, 50 * s, 250, 450), line([[x - 90 * s, y + 45 * s], [x + 80 * s, y + 42 * s]])];
const bolt = (x, y, s = 1, c = YELLOW) => line([[x, y], [x - 45 * s, y + 90 * s], [x + 15 * s, y + 85 * s], [x - 40 * s, y + 200 * s]], c, 1);
const house = [box(270, 280, 260, 200), line([[250, 280], [400, 160], [550, 280]]), box(370, 380, 60, 100)];
const catFace = [arc(400, 300, 110, 95), line([[310, 245], [320, 150], [370, 210]]), line([[430, 210], [480, 150], [490, 245]]), arc(360, 285, 9), arc(440, 285, 9), line([[390, 320], [410, 320], [400, 332], [390, 320]])];
const tree = [line([[380, 480], [385, 330]], BROWN), line([[420, 480], [415, 330]], BROWN), arc(400, 240, 110, 100, 0, 360, GREEN)];
const car = [line([[200, 400], [200, 330], [290, 320], [340, 250], [480, 250], [530, 320], [610, 330], [610, 400], [200, 400]]), arc(290, 405, 35), arc(520, 405, 35)];
const fish = [arc(380, 300, 140, 75), line([[515, 300], [600, 235], [600, 365], [515, 300]]), arc(300, 280, 8)];
const flower = [arc(400, 230, 28), ...[0, 72, 144, 216, 288].map((a) => arc(400 + 62 * Math.cos((a * Math.PI) / 180), 230 + 62 * Math.sin((a * Math.PI) / 180), 34)), line([[400, 325], [402, 500]])];
const umbrella = [arc(400, 280, 170, 130, 180, 360), line([[230, 280], [570, 280]]), line([[400, 280], [400, 460]]), arc(375, 460, 25, 25, 0, 180)];

const boat = [line([[220, 400], [580, 400], [520, 470], [280, 470], [220, 400]]), line([[400, 400], [400, 180]]), line([[400, 190], [520, 370], [400, 370]])];
const snowman = [arc(400, 440, 95, 85), arc(400, 290, 70, 66), arc(400, 180, 45, 44)];
const clock = [arc(400, 300, 150, 150), line([[400, 300], [400, 200]]), line([[400, 300], [470, 330]])];
const sun = [arc(400, 300, 90, 90, 0, 360, YELLOW), ...[0, 45, 90, 135, 180, 225, 270, 315].map((a) => line([105, 160].map((d) => [400 + d * Math.cos((a * Math.PI) / 180), 300 + d * Math.sin((a * Math.PI) / 180)]), YELLOW))];

const SETS = {
  lightning: [[...cloud(400, 170), bolt(400, 220)], [...cloud(400, 170), bolt(320, 220), bolt(410, 225), bolt(490, 215), ...[260, 290, 350, 450, 530, 560].map((x, i) => line([[x, 250 + (i % 3) * 45], [x - 10, 285 + (i % 3) * 45]], BLUE))], fish],
  house: [house, [...house, box(295, 310, 55, 50), line([[322, 310], [322, 360]]), box(450, 310, 55, 50), line([[477, 310], [477, 360]]), line([[470, 215], [470, 150], [505, 150], [505, 243]]), arc(490, 120, 18), arc(515, 90, 24), arc(420, 430, 4), line([[150, 480], [650, 480]], GREEN), arc(660, 110, 40, 40, 0, 360, YELLOW)], car],
  cat: [catFace, [...catFace, ...[-15, 0, 15].flatMap((d) => [line([[345, 325 + d / 2], [260, 325 + d]]), line([[455, 325 + d / 2], [540, 325 + d]])]), line([[400, 332], [400, 348], [380, 358]]), line([[400, 348], [420, 358]]), arc(400, 470, 90, 85, 200, 520), line([[485, 500], [560, 480], [580, 410]]), line([[332, 235], [330, 180], [355, 215]], 7), line([[445, 215], [470, 180], [472, 235]], 7)], house],
  tree: [tree, [...tree, arc(350, 220, 10, 10, 0, 360, RED), arc(430, 200, 10, 10, 0, 360, RED), arc(400, 280, 10, 10, 0, 360, RED), arc(460, 260, 10, 10, 0, 360, RED), line([[380, 480], [340, 500]], BROWN), line([[420, 480], [465, 500]], BROWN), arc(400, 390, 9, 14, 0, 360, BROWN), line([[180, 485], [640, 485]], GREEN), line([[398, 330], [370, 270]], BROWN), line([[400, 330], [435, 275]], BROWN)], flower],
  car: [car, [...car, arc(290, 405, 14), arc(520, 405, 14), line([[355, 265], [320, 318], [405, 318], [405, 265], [355, 265]]), line([[420, 265], [420, 318], [505, 318], [470, 265], [420, 265]]), line([[412, 320], [412, 398]]), line([[430, 345], [450, 345]]), arc(600, 350, 9, 9, 0, 360, YELLOW), line([[610, 385], [630, 385], [630, 398], [610, 398]]), line([[120, 442], [700, 442]])], umbrella],
  fish: [fish, [...fish, line([[340, 240], [330, 300], [340, 360]]), ...[[390, 270], [430, 270], [410, 300], [450, 300], [390, 330], [430, 330]].map(([x, y]) => arc(x, y, 16, 14, -70, 70)), line([[350, 228], [400, 180], [440, 232]]), line([[246, 315], [270, 320]]), arc(200, 250, 9, 9, 0, 360, BLUE), arc(180, 210, 13, 13, 0, 360, BLUE), arc(205, 165, 17, 17, 0, 360, BLUE), line([[580, 240], [545, 295]]), line([[582, 360], [545, 305]])], tree],
  flower: [flower, [...flower, line([[402, 420], [450, 380], [480, 390], [450, 425], [402, 430]], GREEN), line([[401, 450], [350, 410], [325, 425], [355, 455], [401, 460]], GREEN), line([[320, 500], [480, 500]], BROWN), line([[330, 500], [350, 580], [450, 580], [470, 500]], BROWN), ...[[392, 224], [408, 224], [400, 238]].map(([x, y]) => arc(x, y, 3, 3, 0, 360, ORANGE)), arc(620, 120, 40, 40, 0, 360, YELLOW)], fish],
  umbrella: [umbrella, [...umbrella, line([[400, 150], [340, 280]]), line([[400, 150], [460, 280]]), line([[400, 150], [400, 130]]), ...[[250, 100], [320, 70], [480, 80], [560, 110], [620, 180], [190, 190], [170, 320], [640, 330]].map(([x, y]) => line([[x, y], [x - 8, y + 30]], BLUE)), arc(230, 500, 60, 12, 0, 360, BLUE)], catFace],
  sun: [sun, [...sun, arc(370, 280, 9), arc(430, 280, 9), arc(400, 310, 40, 28, 12, 168), ...cloud(620, 190, 0.8), line([[90, 520], [250, 440], [420, 520], [600, 450], [740, 520]], GREEN), line([[150, 150], [175, 130], [200, 150], [225, 130], [250, 150]])], umbrella],
  boat: [boat, [...boat, line([[390, 220], [300, 370], [390, 370], [390, 220]]), line([[400, 180], [440, 165], [400, 150]], RED), arc(330, 435, 13), arc(400, 435, 13), arc(470, 435, 13), line(Array.from({ length: 24 }, (_, i) => [130 + i * 24, 490 + (i % 2) * 16]), BLUE), arc(650, 120, 38, 38, 0, 360, YELLOW)], flower],
  snowman: [snowman, [...snowman, arc(385, 170, 5), arc(415, 170, 5), line([[400, 180], [440, 188], [400, 192]], ORANGE), arc(400, 195, 20, 10, 10, 170), box(365, 80, 70, 55), line([[345, 137], [455, 137]]), line([[332, 280], [230, 220]], BROWN), line([[468, 280], [570, 220]], BROWN), arc(400, 270, 5), arc(400, 300, 5), arc(400, 420, 5), line([[360, 222], [440, 226], [455, 290]], RED), line([[200, 526], [620, 526]], BLUE)], house],
  clock: [clock, [...clock, arc(400, 300, 168, 168), ...Array.from({ length: 12 }, (_, i) => line([126, 144].map((d) => [400 + d * Math.cos((i * Math.PI) / 6), 300 + d * Math.sin((i * Math.PI) / 6)]))), arc(400, 300, 6), line([[400, 300], [340, 380]], RED), arc(310, 120, 38, 30, 150, 390), arc(490, 120, 38, 30, 150, 390), line([[300, 435], [270, 490]]), line([[500, 435], [530, 490]])], fish],
};
/** Dots anywhere on the sheet: ink that is no part of anything. */
const dots = () => Array.from({ length: 45 }, () => { const [x, y] = [400 + rnd() * 760, 300 + rnd() * 560]; return line([[x, y], [x + 4, y + 3]]); });
const scribble = () => [line(Array.from({ length: 26 }, () => [400 + rnd() * 420, 300 + rnd() * 340]))];

export const DOODLES = Object.fromEntries(Object.entries(SETS).map(([word, [simple, detailed, wrong]], i) => {
  seed = 101 + i;
  return [word, { simple: hand(simple, 6), detailed: hand(detailed, 6), sloppy: hand(simple, 34), dotty: [...hand(simple, 6), ...dots().map((s) => ({ ...s, p: s.p.map(Math.round) }))], wrong: hand(wrong, 6), scribble: scribble() }];
}));

/** [should win, should lose, what it tests] */
export const PAIRS = [
  ['detailed', 'simple', 'more detail beats a plain drawing'],
  ['detailed', 'dotty', 'real detail beats random dots'],
  ['simple', 'sloppy', 'a clean drawing beats a shaky one'],
  ['simple', 'wrong', 'the word beats another thing'],
  ['sloppy', 'scribble', 'a shaky try beats a scribble'],
];
