// Maps and deer behaviour for Pattern the buck.
// A map is 600 x 600 yards: x runs east, y runs north. Heights are in feet. Everything is worked out on a 5-yard grid.
const Woods = (() => {
  const SIZE = 600, STEP = 5, N = SIZE / STEP + 1, CELLS = N * N;
  const { min, max, abs, hypot, sqrt, exp, sin, cos, PI, floor, round } = Math;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
  const id = (i, j) => j * N + i, at = (x, y) => id(clamp(round(x / STEP), 0, N - 1), clamp(round(y / STEP), 0, N - 1));
  const X = k => (k % N) * STEP, Y = k => floor(k / N) * STEP;
  const hash = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); };
  const noise = (x, y) => { const i = floor(x), j = floor(y); let u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1; };

  // cover: thick = how well it hides a bedded deer, cost = effort and risk of walking it by day, food = pull by season
  const COVER = {
    hard: { n: 'Open hardwoods', thick: .32, cost: 1.5, food: [.15, .25, .2, .15] },
    oak: { n: 'White oaks', thick: .34, cost: 1.4, food: [.7, 1, .7, .35] },
    pine: { n: 'Open pines', thick: .34, cost: 1.45, food: [.05, .05, .05, .05] },
    thick: { n: 'Thicket', thick: 1, cost: 1.15, food: [.3, .3, .3, .5] },
    cedar: { n: 'Cedars', thick: .88, cost: 1.2, food: [.03, .03, .03, .12] },
    brush: { n: 'Mesquite brush', thick: .6, cost: 1.25, food: [.3, .3, .3, .4] },
    grass: { n: 'Tall grass', thick: .62, cost: 1.6, food: [.05, .05, .05, .05] },
    swamp: { n: 'Flooded swamp', thick: .3, cost: 2.9, food: [.05, .05, .05, .05], wet: 1 },
    water: { n: 'Water', thick: 0, cost: 45, food: [0, 0, 0, 0], wet: 1, open: 1 },
    ford: { n: 'Shallow crossing', thick: .2, cost: 1.6, food: [0, 0, 0, 0], wet: 1 },
    garden: { n: 'Yard plantings', thick: .32, cost: 2.4, food: [.55, .55, .5, .95] },
    hay: { n: 'Hay field', thick: 0, cost: 4.2, food: [.3, .2, .15, .1], open: 1 },
    corn: { n: 'Standing corn', thick: .5, cost: 1.5, food: [.35, .75, .6, 1] },
    cut: { n: 'Picked corn', thick: 0, cost: 4.6, food: [.5, .8, .6, .6], open: 1 },
    beans: { n: 'Soybeans', thick: .05, cost: 4.2, food: [1, .5, .4, .85], open: 1 },
    green: { n: 'Green food plot', thick: .02, cost: 4.4, food: [.7, .75, .65, .95], open: 1 },
    lane: { n: 'Cleared lane', thick: 0, cost: 3.4, food: [.12, .12, .12, .15], open: 1 },
    road: { n: 'Road', thick: 0, cost: 4.5, food: [0, 0, 0, 0], open: 1, man: 1 },
    yard: { n: 'House and yard', thick: 0, cost: 9, food: [.1, .1, .1, .1], open: 1, man: 1 }
  };
  const SEASON = ['Early season', 'Pre-rut', 'Rut', 'Late season'], MONTH = ['September', 'late October', 'mid November', 'January'];
  const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], WORD = { N: 'north', NE: 'northeast', E: 'east', SE: 'southeast', S: 'south', SW: 'southwest', W: 'west', NW: 'northwest' };
  const blowTo = d => { const a = DIRS.indexOf(d) * PI / 4; return [-sin(a), -cos(a)]; };

  // ---- shapes for drawing maps ----
  const seg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return [hypot(x - a[0] - dx * t, y - a[1] - dy * t), t]; };
  const line = (pts, w) => (x, y) => { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = min(d, seg(x, y, pts[i], pts[i + 1])[0]); return d - w; };
  const oval = (cx, cy, rx, ry, rot = 0) => { const s = sin(rot * PI / 180), c = cos(rot * PI / 180); return (x, y) => { const u = (x - cx) * c + (y - cy) * s, v = -(x - cx) * s + (y - cy) * c; return (hypot(u / rx, v / ry) - 1) * min(rx, ry); }; };
  const poly = pts => (x, y) => { let d = 1e9, w = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; d = min(d, seg(x, y, a, b)[0]); if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) w = !w; } return w ? -d : d; };
  const ridge = (pts, wide) => (x, y) => { let h = 0; for (let i = 0; i < pts.length - 1; i++) { const [d, t] = seg(x, y, pts[i], pts[i + 1]), top = mix(pts[i][2], pts[i + 1][2], t * t * (3 - 2 * t)); h = max(h, top * exp(-(d / wide) * (d / wide))); } return h; };
  const top = (...f) => (x, y) => { let a = 0; for (const g of f) { const b = g(x, y), k = 14, h = max(k - abs(a - b), 0) / k; a = max(a, b) + h * h * k * .25; } return a; };
  const bench = (h, lo, hi) => h < lo ? h : h < hi ? lo + (h - lo) * .22 : h - (hi - lo) * .78;      // flatten a band of hillside

  const MAPS = [
    { name: 'Laurel ridge', place: 'New England hardwoods', season: 1, time: 'pm', wind: 'NW', mph: 8, truck: [585, 60], winds: ['NW', 'N', 'S', 'SE', 'W'], seasons: [0, 1, 3],
      tip: 'One long ridge. Laurel grows on both sides of it, so the wind decides which side he uses.',
      h: (x, y) => 20 + ridge([[-40, 330, 95], [150, 365, 125], [330, 385, 118], [480, 360, 135], [640, 350, 90]], 118)(x, y) + 6 * noise(x / 70, y / 70), base: 'hard',
      paint: [['oak', oval(300, 150, 105, 42, 6)], ['thick', oval(395, 312, 78, 26, 8)], ['thick', oval(250, 462, 88, 26, -4)], ['thick', oval(90, 285, 40, 22, 10)], ['road', line([[0, 14], [600, 26]], 7)], ['yard', oval(60, 50, 34, 26)]] },
    { name: 'The saddle', place: 'Ridge country', season: 2, time: 'am', wind: 'W', mph: 9, truck: [300, 10], winds: ['W', 'NW', 'E', 'SW'], seasons: [2, 1],
      tip: 'It is the rut. He cares about does, not dinner. Find where he beds, then where he would go to check for them.',
      h: (x, y) => 25 + ridge([[285, -40, 80], [300, 130, 150], [310, 215, 130], [312, 300, 52], [305, 385, 135], [290, 470, 160], [280, 640, 110]], 92)(x, y) + 5 * noise(x / 60, y / 60), base: 'hard',
      paint: [['green', poly([[30, 60], [150, 60], [165, 200], [40, 215]])], ['thick', oval(120, 285, 70, 40, 15)], ['thick', oval(372, 455, 34, 66, 8)], ['oak', oval(480, 180, 60, 60)], ['pine', oval(520, 420, 60, 110)], ['road', line([[0, 14], [600, 14]], 7)]] },
    { name: 'Creek farm', place: 'Farm country', season: 0, time: 'pm', wind: 'SW', mph: 7, truck: [590, 300], winds: ['SW', 'W', 'NW', 'S'], seasons: [0, 1, 3],
      tip: 'Nearly flat, so the hills will not help you. Read the cover: he wants to stay out of sight the whole way to supper.',
      h: (x, y) => 18 + 8 * noise(x / 130, y / 130) - 11 * exp(-((line([[150, 600], [190, 480], [120, 380], [210, 280], [330, 230], [360, 110], [470, 0]], 0)(x, y) / 26) ** 2)) + 6 * ss(300, 600, y), base: 'cut',
      paint: [['beans', poly([[380, 250], [560, 250], [560, 470], [380, 470]])], ['corn', poly([[20, 40], [250, 40], [250, 170], [20, 190]])], ['hard', line([[150, 600], [190, 480], [120, 380], [210, 280], [330, 230], [360, 110], [470, 0]], 34)], ['hard', poly([[0, 330], [120, 320], [190, 380], [200, 600], [0, 600]])], ['thick', oval(72, 470, 58, 62, 10)], ['hard', line([[205, 300], [300, 345], [385, 360]], 13)], ['hard', line([[385, 480], [590, 480]], 10)], ['grass', oval(60, 262, 56, 34)], ['water', line([[150, 600], [190, 480], [120, 380], [210, 280], [330, 230], [360, 110], [470, 0]], 8)], ['ford', oval(166, 330, 17, 17)], ['ford', oval(343, 176, 16, 16)], ['road', line([[592, 0], [592, 600]], 6)], ['yard', oval(545, 90, 40, 34)]] },
    { name: 'Cedar swamp', place: 'Coastal flats', season: 3, time: 'pm', wind: 'NW', mph: 11, truck: [585, 585], winds: ['NW', 'N', 'W', 'NE'], seasons: [3, 1],
      tip: 'January. He has been hunted for months. Look for a dry spot nobody wants to wade to, close to the last good food.',
      h: (x, y) => 14 + 5 * noise(x / 90, y / 90) - 7 * ss(20, -20, oval(240, 300, 190, 150, 12)(x, y)) + 9 * exp(-(hypot((x - 285) / 38, (y - 330) / 26) ** 2)) + 8 * exp(-(hypot((x - 150) / 28, (y - 240) / 28) ** 2)), base: 'pine',
      paint: [['oak', oval(480, 110, 80, 60)], ['swamp', oval(240, 300, 190, 150, 12)], ['cedar', oval(285, 330, 46, 30, 10)], ['cedar', oval(150, 240, 32, 30)], ['cedar', oval(395, 330, 30, 50, -10)], ['green', poly([[420, 400], [570, 410], [570, 545], [400, 530]])], ['thick', oval(90, 520, 70, 36, 10)], ['road', line([[0, 588], [600, 588]], 7)], ['yard', oval(545, 250, 36, 36)]] },
    { name: 'Brush country', place: 'South Texas', season: 3, time: 'pm', wind: 'SE', mph: 10, truck: [10, 300], winds: ['SE', 'S', 'N', 'E'], seasons: [3, 2],
      tip: 'Brush is everywhere, so cover alone will not find him. Look along the draw, and count how many open lanes he has to cross.',
      h: (x, y) => 40 + 13 * noise(x / 150 + 3, y / 150) + 5 * noise(x / 60, y / 60) - 24 * exp(-((line([[600, 470], [470, 430], [380, 330], [250, 300], [140, 190], [90, 0]], 0)(x, y) / 48) ** 2)), base: 'brush',
      paint: [['thick', line([[600, 470], [470, 430], [380, 330], [250, 300], [140, 190], [90, 0]], 24)], ['thick', oval(505, 210, 48, 34, 30)], ['green', poly([[240, 450], [370, 470], [350, 570], [225, 560]])], ['lane', line([[0, 385], [600, 385]], 8)], ['lane', line([[300, 0], [300, 600]], 8)], ['lane', line([[0, 100], [600, 100]], 7)], ['thick', oval(300, 303, 22, 17)], ['grass', oval(80, 520, 60, 50)], ['road', line([[8, 0], [8, 600]], 6)]] },
    { name: 'Three fingers', place: 'Big woods', season: 1, time: 'am', wind: 'W', mph: 6, truck: [30, 590], winds: ['W', 'E', 'NW', 'S'], seasons: [0, 1, 3],
      tip: 'Three points run down off the main ridge. It is morning, so he is walking back to bed and the air is starting to rise.',
      h: (x, y) => { const r = top(ridge([[-40, 520, 190], [300, 535, 205], [640, 515, 185]], 85), ridge([[120, 520, 185], [115, 380, 150], [105, 250, 85]], 48), ridge([[305, 530, 190], [310, 380, 160], [322, 215, 95]], 50), ridge([[490, 520, 180], [500, 390, 140], [520, 270, 75]], 48))(x, y); return 15 + bench(r, 62, 100) + 4 * noise(x / 60, y / 60); }, base: 'hard',
      paint: [['oak', oval(210, 120, 100, 44, -5)], ['oak', oval(470, 130, 50, 40)], ['thick', oval(352, 330, 26, 66, 5)], ['thick', oval(158, 370, 24, 50, 4)], ['thick', oval(62, 350, 24, 46)], ['thick', oval(545, 370, 26, 52, 6)], ['pine', oval(400, 580, 120, 22)], ['road', line([[0, 592], [600, 592]], 6)], ['water', line([[0, 40], [180, 30], [380, 48], [600, 30]], 5)]] },
    { name: 'Backyards', place: 'Suburban woodlots', season: 3, time: 'pm', wind: 'N', mph: 7, truck: [300, 592], winds: ['N', 'NW', 'W', 'S'], seasons: [3, 1],
      tip: 'Small woods, lots of people. He knows where every dog lives. Two ponds squeeze the woods down to one gap.',
      h: (x, y) => 30 + 14 * noise(x / 110, y / 110 + 5) + 30 * exp(-(hypot((x - 130) / 90, (y - 250) / 80) ** 2)) + 22 * exp(-(hypot((x - 480) / 80, (y - 330) / 70) ** 2)), base: 'hard',
      paint: [['thick', oval(125, 215, 62, 34, -8)], ['thick', oval(300, 440, 44, 24)], ['oak', oval(455, 300, 62, 48)], ['green', oval(490, 205, 58, 28, 10)], ['water', oval(290, 355, 50, 42, 20)], ['water', oval(300, 180, 52, 58, -10)], ['yard', oval(60, 420, 46, 40)], ['yard', oval(170, 480, 40, 40)], ['yard', oval(450, 490, 60, 44)], ['yard', oval(560, 420, 40, 36)], ['yard', oval(80, 60, 50, 38)], ['yard', oval(230, 60, 46, 34)], ['yard', oval(420, 60, 50, 36)], ['yard', oval(560, 90, 40, 40)], ['road', line([[0, 8], [600, 8]], 8)], ['road', line([[0, 590], [600, 590]], 8)]] },
    { name: 'The clearcut', place: 'Steep timber', season: 1, time: 'pm', wind: 'SW', mph: 4, truck: [590, 40], winds: ['SW', 'W', 'NE', 'NW'], seasons: [1, 0, 3],
      tip: 'Barely any wind on a steep hill. When the sun drops, cold air slides downhill and takes your scent with it.',
      h: (x, y) => { const r = top(ridge([[-40, 420, 200], [220, 470, 225], [460, 600, 200]], 150), ridge([[230, 450, 200], [330, 330, 130], [400, 240, 70]], 62))(x, y); return 15 + bench(r, 78, 118) + 5 * noise(x / 65, y / 65); }, base: 'hard',
      paint: [['thick', poly([[250, 480], [455, 500], [470, 330], [385, 318], [372, 395], [262, 405]])], ['thick', oval(110, 300, 50, 26, 15)], ['oak', oval(410, 135, 95, 40, 4)], ['green', oval(130, 110, 62, 40, 10)], ['water', line([[0, 30], [200, 50], [420, 60], [600, 20]], 5)], ['ford', oval(300, 54, 14, 12)], ['road', line([[592, 0], [592, 130]], 6)]] },
    // ---- small places: own = the ground you may hunt [west, south, east, north]; houses are checked for safety zones, yours first
    { name: 'Two-acre lot', place: 'Suburbs', acres: 2, own: [308, 92, 372, 243], season: 1, time: 'pm', wind: 'N', mph: 6, truck: [352, 98], winds: ['N', 'NW', 'S'], seasons: [1, 0, 3],
      houses: [[340, 124], [60, 118], [150, 122], [245, 118], [435, 120], [535, 116], [90, 455], [200, 460], [310, 452], [420, 458], [530, 455]],
      tip: 'Your land is inside the white line. He does not live on it. He sleeps on one neighbor and eats on another, so find where he cuts through.',
      h: (x, y) => 34 + 6 * noise(x / 80, y / 80) - 16 * exp(-((line([[0, 290], [180, 268], [340, 262], [600, 246]], 0)(x, y) / 38) ** 2)), base: 'hard',
      paint: [['thick', oval(108, 212, 62, 27, -4)], ['oak', oval(492, 200, 62, 30, 4)], ['garden', oval(520, 160, 50, 11)], ['yard', oval(340, 124, 33, 27)], ['yard', oval(60, 112, 40, 34)], ['yard', oval(150, 114, 38, 34)], ['yard', oval(245, 112, 40, 36)], ['yard', oval(435, 114, 42, 34)], ['yard', oval(535, 110, 42, 32)], ['yard', oval(90, 458, 46, 40)], ['yard', oval(200, 462, 44, 38)], ['yard', oval(310, 455, 44, 42)], ['yard', oval(420, 460, 44, 38)], ['yard', oval(530, 458, 46, 40)], ['yard', oval(100, 20, 60, 24)], ['yard', oval(260, 18, 60, 22)], ['yard', oval(430, 20, 64, 24)], ['yard', oval(150, 575, 60, 24)], ['yard', oval(330, 578, 60, 22)], ['yard', oval(500, 576, 60, 24)], ['water', line([[0, 290], [180, 268], [340, 262], [600, 246]], 7)], ['road', line([[0, 66], [600, 66]], 7)], ['road', line([[0, 520], [600, 520]], 7)]] },
    { name: 'Twenty-acre farm', place: 'Small farm', acres: 20, own: [180, 100, 422, 500], season: 1, time: 'pm', wind: 'NW', mph: 8, truck: [402, 104], winds: ['NW', 'SW', 'N'], seasons: [1, 0, 3],
      houses: [[388, 128], [545, 118], [70, 110]],
      tip: 'Twenty acres is mostly open field, with timber on both neighbors. Which part of your ground would he dare walk across in daylight?',
      h: (x, y) => 24 + 9 * noise(x / 140, y / 140) + 10 * ss(200, 0, x), base: 'hay',
      paint: [['hard', poly([[0, 82], [150, 90], [158, 600], [0, 600]])], ['hard', poly([[0, 540], [600, 552], [600, 600], [0, 600]])], ['thick', oval(74, 392, 46, 72, 5)], ['hard', line([[140, 338], [300, 322], [450, 334]], 12)], ['oak', oval(502, 330, 58, 74)], ['grass', poly([[235, 392], [408, 392], [408, 490], [235, 490]])], ['hard', line([[192, 120], [190, 338]], 9)], ['green', poly([[222, 178], [330, 178], [330, 250], [222, 250]])], ['hard', oval(385, 222, 32, 30)], ['yard', oval(388, 128, 30, 23)], ['yard', oval(545, 118, 40, 30)], ['yard', oval(70, 112, 34, 26)], ['road', line([[0, 72], [600, 72]], 7)]] },
    { name: 'Five-acre woodlot', place: 'Edge of town', acres: 5, own: [245, 190, 355, 410], season: 2, time: 'am', wind: 'N', mph: 7, truck: [300, 186], winds: ['N', 'NW', 'S', 'W'], seasons: [2, 1],
      houses: [[565, 420], [565, 525], [470, 548], [60, 130]],
      tip: 'Five acres between a pond and a field, and it is the rut. Bucks are cruising. They have to go around the water somehow.',
      h: (x, y) => 30 + 12 * noise(x / 120 + 2, y / 120) - 8 * exp(-(hypot((x - 300) / 90, (y - 490) / 60) ** 2)), base: 'hard',
      paint: [['cut', poly([[110, 60], [430, 60], [430, 178], [110, 178]])], ['thick', oval(92, 335, 56, 52)], ['thick', oval(455, 338, 36, 44)], ['oak', oval(478, 262, 44, 34)], ['green', poly([[470, 180], [575, 185], [575, 250], [480, 246]])], ['water', oval(300, 478, 80, 50, 4)], ['yard', oval(565, 420, 34, 38)], ['yard', oval(565, 525, 36, 40)], ['yard', oval(470, 550, 40, 34)], ['yard', oval(60, 130, 40, 40)], ['road', line([[0, 30], [600, 30]], 7)]] },
    BIG()
  ];

  // ---- a thousand acres: 2,200 yards on a side. The puzzle starts on the whole block, then moves to one 75-acre piece of it.
  function BIG() {
    const s = 2200 / SIZE, H0 = top(ridge([[-100, 1500, 330], [600, 1660, 380], [1200, 1460, 290], [1700, 1660, 360], [2300, 1500, 320]], 250), ridge([[610, 1640, 365], [560, 1220, 260], [470, 820, 110]], 125), ridge([[1230, 1460, 285], [1350, 1080, 235], [1500, 720, 100]], 135), ridge([[1740, 1640, 355], [1850, 1260, 235], [1960, 880, 90]], 125), ridge([[150, 330, 90], [700, 240, 140], [1060, 330, 70]], 160));
    const H = (x, y) => 50 + H0(x, y) + 9 * noise(x / 90, y / 90) + 14 * noise(x / 300, y / 300);
    const P = [['pine', oval(260, 1130, 210, 230)], ['pine', oval(2000, 480, 180, 160)], ['oak', oval(860, 860, 200, 80, -6)], ['oak', oval(1690, 640, 170, 80, 10)], ['oak', oval(300, 760, 130, 60)], ['oak', oval(1100, 1960, 260, 80)], ['thick', poly([[1390, 1230], [1590, 1240], [1610, 930], [1430, 900]])], ['thick', oval(640, 1190, 62, 125, 6)], ['thick', oval(1945, 1160, 60, 140, 8)], ['thick', oval(450, 560, 100, 48, -8)], ['thick', oval(1150, 1330, 60, 70)], ['swamp', oval(1060, 590, 180, 110, 5)], ['cedar', oval(1080, 610, 50, 32)], ['cedar', oval(950, 560, 34, 28)], ['green', oval(1230, 800, 52, 38, 10)], ['green', oval(700, 420, 46, 34)], ['green', oval(1800, 860, 46, 34, -8)], ['lane', line([[0, 1420], [900, 1040], [2200, 760]], 16)], ['lane', line([[1100, 80], [1290, 420], [1300, 760]], 6)], ['water', line([[0, 690], [430, 660], [880, 500], [1240, 520], [1650, 300], [2200, 240]], 7)], ['ford', oval(640, 588, 22, 22)], ['ford', oval(1450, 405, 22, 22)], ['road', line([[0, 60], [2200, 60]], 9)]];
    return { name: 'Big timber', place: 'Big woods', acres: 1000, season: 1, time: 'pm', wind: 'W', mph: 8, truck: [300, 18], winds: ['W', 'NW', 'SW', 'E'], seasons: [1, 0, 3], base: 'hard', up: 1.7 / s, every: 40,
      tip: 'You cannot hunt it all. Pick the 75 acres with the best mix of thick cover, food and shape, far enough in that other hunters do not bother.',
      h: (x, y) => H(x * s, y * s), paint: P.map(([k, f]) => [k, (x, y) => f(x * s, y * s)]), big: { s, H, P, gates: [[1100, 66], [230, 66], [1960, 66]] } };
  }
  const extra = []; const mapOf = m => m < 100 ? MAPS[m] : extra[m - 100];
  // cut a 600-yard piece out of the big block, corner at (ox, oy) in real yards
  function piece(m, ox, oy) {
    ox = clamp(round(ox / 20) * 20, 0, 1600); oy = clamp(round(oy / 20) * 20, 0, 1600); const i = extra.findIndex(e => e.sub.ox === ox && e.sub.oy === oy); if (i >= 0) return 100 + i;
    const M = MAPS[m], b = M.big, g = b.gates.map(q => [clamp(q[0] - ox, 6, 594), clamp(q[1] - oy, 6, 594), hypot(q[0] - ox - 300, q[1] - oy - 300)]).sort((a, c) => a[2] - c[2])[0]; let low = 1e9; for (let y = 0; y <= 600; y += 40) for (let x = 0; x <= 600; x += 40) low = min(low, b.H(x + ox, y + oy)); low = floor(low / 10) * 10 - 20;
    extra.push({ name: M.name, place: M.place, season: M.season, time: M.time, wind: M.wind, mph: M.mph, winds: M.winds, seasons: M.seasons, truck: [g[0], g[1]], base: M.base, tip: 'This is the piece you walked in to. Now find where he lies down.', walk: true, sub: { of: m, ox, oy }, h: (x, y) => b.H(x + ox, y + oy) - low, paint: b.P.map(([k, f]) => [k, (x, y) => f(x + ox, y + oy)]) });
    return 99 + extra.length;
  }
  // how good is the 75 acres centred on (x, y) of the overview?
  function areaParts(L, season, x, y) {
    const { s, gates } = L.M.big, half = 300 / s; x = clamp(x, half, SIZE - half); y = clamp(y, half, SIZE - half); let n = 0, th = 0, fo = 0, lo = 1e9, hi = -1e9, wet = 0;
    for (let b = -half; b <= half; b += STEP) for (let a = -half; a <= half; a += STEP) { const k = at(x + a, y + b), c = COVER[L.c[k]]; n++; if (c.thick > .8) th++; if (c.food[season] >= .7) fo++; if (L.c[k] === 'swamp') wet++; lo = min(lo, L.h[k]); hi = max(hi, L.h[k]); }
    const walk = min(...gates.map(g => hypot(g[0] / s - x, g[1] / s - y))) * s; return { x, y, thick: th / n, food: fo / n, relief: hi - lo, wet: wet / n, walk };
  }
  const areaScore = p => .32 * ss(.01, .07, p.thick) + .27 * ss(.01, .1, p.food) + .13 * ss(20, 110, p.relief) + .28 * ss(350, 950, p.walk) - .15 * ss(1500, 2000, p.walk);
  function areaMap(L, season) { if (L['area' + season]) return L['area' + season]; const o = new Float32Array(CELLS); let top = null; for (let j = 0; j < N; j += 4) for (let i = 0; i < N; i += 4) { const p = areaParts(L, season, i * STEP, j * STEP), v = areaScore(p); if (!top || v > top.v) top = { v, x: p.x, y: p.y }; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) if (i + a < N && j + b < N) o[id(i + a, j + b)] = v; } return L['area' + season] = { f: L.avg(o, 14), top }; }
  function gradeArea(L, season, x, y) { const v = areaScore(areaParts(L, season, x, y)) / areaMap(L, season).top.v; return v > .88 ? 3 : v > .7 ? 2 : v > .5 ? 1 : 0; }
  function whyArea(L, season, x, y) { const p = areaParts(L, season, x, y), m = round(p.walk / 50) * 50; return [p.thick > .05 ? ['good', 'Thick bedding cover', 'Somewhere for him to spend the day.'] : p.thick > .015 ? ['ok', 'A little thick cover', 'He may bed here, but there is not much to choose from.'] : ['bad', 'No thick cover', 'Open woods all the way through. Deer pass by, but they do not live here.'], p.food > .06 ? ['good', 'Food close by', season === 3 ? 'Something left to eat in winter.' : 'Acorns or a food plot within a short walk.'] : p.food > .015 ? ['ok', 'A little food', 'Not enough to hold him all season.'] : ['bad', 'No food to speak of', 'He would walk through here to get somewhere better.'], p.relief > 70 ? ['good', 'Shape to the land', 'Ridges and points give him shelter from the wind and give you funnels to hunt.'] : p.wet > .08 ? ['good', 'Wet ground', 'A swamp keeps most hunters out.'] : ['ok', 'Fairly plain ground', 'Fewer terrain features steer his travel.'], p.walk > 1600 ? ['ok', `${m} yards from a gate`, 'Quiet, but think about dragging a deer out.'] : p.walk > 800 ? ['good', `${m} yards from a gate`, 'Far enough that most hunters stop short.'] : p.walk > 500 ? ['ok', `${m} yards from a gate`, 'Other hunters will reach this too.'] : ['bad', `Only ${m} yards from a gate`, 'Everybody hunts here first, and he knows it.']]; }
  const inside = (o, x, y) => !o || x >= o[0] && x <= o[2] && y >= o[1] && y <= o[3];

  // ---- turn a map into grids ----
  const cache = {};
  function land(m) {
    if (cache[m]) return cache[m]; const M = mapOf(m), h = new Float32Array(CELLS), c = new Array(CELLS);
    const cover = (x, y) => { let t = M.base; const w = 7 * noise(x / 26 + m, y / 26) + 3 * noise(x / 9, y / 9 + m); for (const [k, f] of M.paint) { const straight = k === 'road' || k === 'water' || k === 'ford' || k === 'lane'; if (f(x, y) + (straight ? 0 : COVER[k].open || k === 'corn' ? w * .3 : w) < 0) t = k; } return t; };
    for (let k = 0; k < CELLS; k++) { h[k] = M.h(X(k), Y(k)); c[k] = cover(X(k), Y(k)); }
    const gx = new Float32Array(CELLS), gy = new Float32Array(CELLS), slope = new Float32Array(CELLS);
    const H = (i, j) => h[id(clamp(i, 0, N - 1), clamp(j, 0, N - 1))];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = id(i, j); gx[k] = (H(i + 2, j) - H(i - 2, j)) / (4 * STEP * 3); gy[k] = (H(i, j + 2) - H(i, j - 2)) / (4 * STEP * 3); slope[k] = hypot(gx[k], gy[k]); }
    const avg = (src, r) => { const o = new Float32Array(CELLS), R = round(r / STEP); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0, n = 0; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) if (a * a + b * b <= R * R && i + a >= 0 && j + b >= 0 && i + a < N && j + b < N) { s += src[id(i + a, j + b)]; n++; } o[id(i, j)] = s / n; } return o; };
    const rel = new Float32Array(CELLS), relief = new Float32Array(CELLS);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let lo = 1e9, hi = -1e9; for (let b = -24; b <= 24; b += 3) for (let a = -24; a <= 24; a += 3) if (a * a + b * b <= 576) { const v = H(i + a, j + b); lo = min(lo, v); hi = max(hi, v); } const k = id(i, j); relief[k] = hi - lo; rel[k] = (h[k] - lo) / max(hi - lo, 1); }
    const thick = avg(c.map(t => COVER[t].thick), 14), wet = avg(c.map(t => t === 'swamp' ? 1 : 0), 55);
    // straight-line distance to the nearest cell of some kind
    const dist = test => { const d = new Float32Array(CELLS).fill(1e6); for (let k = 0; k < CELLS; k++) if (test(c[k])) d[k] = 0; for (let p = 0; p < 2; p++) for (let q = 0; q < CELLS; q++) { const k = p ? CELLS - 1 - q : q, i = k % N, j = floor(k / N), s = p ? 1 : -1; const t = (a, b, w) => { if (i + a >= 0 && i + a < N && j + b >= 0 && j + b < N) d[k] = min(d[k], d[id(i + a, j + b)] + w); }; t(s, 0, 5); t(0, s, 5); t(s, s, 7.07); t(-s, s, 7.07); } return d; };
    const dMan = dist(t => COVER[t].man), dOpen = dist(t => COVER[t].open && t !== 'water'), dHide = dist(t => COVER[t].thick >= .3), dThick = dist(t => COVER[t].thick >= .58), dWater = dist(t => t === 'water'), dTree = dist(t => t === 'hard' || t === 'oak' || t === 'pine' || t === 'cedar');
    for (let k = 0; k < CELLS; k++) dMan[k] = min(dMan[k], hypot(X(k) - M.truck[0], Y(k) - M.truck[1]));
    return cache[m] = { M, m, h, c, gx, gy, slope, rel, relief, thick, wet, dMan, dOpen, dHide, dThick, dWater, dTree, cover, avg };
  }
  const heightAt = (L, x, y) => { const u = clamp(x / STEP, 0, N - 1.001), v = clamp(y / STEP, 0, N - 1.001), i = floor(u), j = floor(v), a = u - i, b = v - j; return mix(mix(L.h[id(i, j)], L.h[id(i + 1, j)], a), mix(L.h[id(i, j + 1)], L.h[id(i + 1, j + 1)], a), b); };

  // ---- where he beds ----
  function bedParts(L, k, day) {
    const [wx, wy] = blowTo(day.wind), x = X(k), y = Y(k), s = L.slope[k], g = COVER[L.c[k]];
    const down = s > 1e-4 ? (-L.gx[k] * wx - L.gy[k] * wy) / s : 0, hilly = ss(.05, .16, s);
    const back = L.thick[at(x - wx * 22, y - wy * 22)], front = L.thick[at(x + wx * 38, y + wy * 38)], edge = back * (1 - front * .85);
    const wind = mix(.35 + .65 * edge, .5 + .5 * down, hilly);
    const rough = ss(14, 34, L.relief[k]), high = mix(.55, clamp(1 - abs(L.rel[k] - .68) / .62, 0, 1), rough);
    const nx = s > 1e-4 ? -L.gy[k] / s : 0, ny = s > 1e-4 ? L.gx[k] / s : 0, side = (L.h[at(x + nx * 45, y + ny * 45)] + L.h[at(x - nx * 45, y - ny * 45)]) / 2, point = clamp((L.h[k] - side) / 14, 0, 1) * rough;
    const quiet = ss(50, 210, L.dMan[k]), south = s > 1e-4 ? L.gy[k] / s * hilly : 0, sun = day.season === 3 ? .5 + .5 * south : day.season === 0 ? .5 - .5 * south : .5;
    return { thick: L.thick[k], wind, high, point, quiet, sun, moat: ss(.25, .6, L.wet[k]), wet: g.wet || 0, down, hilly, rough, edge, south };
  }
  function bedMap(L, day) {
    const o = new Float32Array(CELLS);
    for (let k = 0; k < CELLS; k++) { const i = k % N, j = floor(k / N), p = bedParts(L, k, day); if (p.wet || L.c[k] === 'corn' && day.season > 1 || i < 5 || j < 5 || i > N - 6 || j > N - 6) continue; const q = .32 * p.thick + .26 * p.wind + .19 * p.high + .07 * p.point + .15 * p.quiet + .04 * p.sun + .12 * p.moat; o[k] = q * (.2 + .8 * ss(.3, .8, p.thick)) * (.45 + .55 * p.quiet); }
    return L.avg(o, 8);
  }
  // ---- where he feeds, or in the rut, where he goes to check does ----
  function foodMap(L, day, bed) {
    const o = new Float32Array(CELLS), bx = X(bed), by = Y(bed);
    if (day.season === 2) {
      const f = L.avg(L.c.map(t => COVER[t].food[2]), 110), [wx, wy] = blowTo(day.wind); let bestK = 0, bv = 0; const doe = new Float32Array(CELLS);
      for (let k = 0; k < CELLS; k++) { const d = hypot(X(k) - bx, Y(k) - by); if (COVER[L.c[k]].wet) continue; doe[k] = ss(.5, .85, L.thick[k]) * (.3 + f[k]) * (.4 + .6 * ss(40, 140, L.dMan[k])) * ss(130, 210, d); if (doe[k] > bv) { bv = doe[k]; bestK = k; } }
      const inside = new Uint8Array(CELLS), st = [bestK]; inside[bestK] = 1; while (st.length) { const k = st.pop(), i = k % N, j = floor(k / N); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = id(i + a, j + b); if (i + a >= 0 && j + b >= 0 && i + a < N && j + b < N && !inside[q] && L.thick[q] > .62 && doe[q] > .02) { inside[q] = 1; st.push(q); } } }
      for (let k = 0; k < CELLS; k++) { if (inside[k] || COVER[L.c[k]].wet) continue; let hit = 0; for (let r = 10; r <= 60; r += 5) if (inside[at(X(k) - wx * r, Y(k) - wy * r)]) { hit = 1 - max(0, r - 30) / 60; break; } o[k] = hit * (COVER[L.c[k]].open ? .55 : 1); }
      L.doe = inside; return L.avg(o, 9);
    }
    L.doe = null;
    for (let k = 0; k < CELLS; k++) { const d = hypot(X(k) - bx, Y(k) - by), f = COVER[L.c[k]].food[day.season]; o[k] = f * (.5 + .5 * (1 - ss(12, 62, L.dHide[k]))) * (.35 + .65 * ss(30, 130, L.dMan[k])) * (.35 + .65 * ss(50, 130, d)) * (1 - .22 * ss(110, 330, d) - .3 * ss(330, 560, d)); }
    return L.avg(o, 12);
  }
  // ---- how he walks between them ----
  function walkCost(L, day) {
    const o = new Float32Array(CELLS), [wx, wy] = blowTo(day.wind);
    for (let k = 0; k < CELLS; k++) {
      const t = COVER[L.c[k]]; let v = t.cost; const i = k % N, j = floor(k / N);
      if (!t.open && !t.wet) { if (L.dThick[k] < 14 && t.thick < .58 || L.dOpen[k] < 22 && L.dOpen[k] > 6) v *= .84; if (L.dOpen[k] <= 6) v *= 1.15; }
      if (L.dWater[k] <= 8 && !t.wet) v += 1.6; v += ss(110, 25, L.dMan[k]) * 3; v += L.slope[k] * 2.6;
      if (L.relief[k] > 45) { if (L.rel[k] > .93) v += .7; const s = L.slope[k], lee = s > .05 ? (-L.gx[k] * wx - L.gy[k] * wy) / s : 0; if (lee > .4 && L.rel[k] > .5 && L.rel[k] < .9) v *= .9; }
      if (i < 3 || j < 3 || i > N - 4 || j > N - 4) v += 3; o[k] = v;
    }
    return o;
  }
  const HOP = []; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if ((a || b) && !(abs(a) % 2 === 0 && abs(b) % 2 === 0)) HOP.push([a, b, hypot(a, b)]);
  function route(L, cost, from, to, climb = 1) {
    const D = new Float32Array(CELLS).fill(1e9), P = new Int32Array(CELLS).fill(-1), heap = [[0, from]]; D[from] = 0;
    const push = e => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (; ;) { let l = 2 * i + 1; if (l >= heap.length) break; if (l + 1 < heap.length && heap[l + 1][0] < heap[l][0]) l++; if (heap[i][0] <= heap[l][0]) break; [heap[l], heap[i]] = [heap[i], heap[l]]; i = l; } } return t; };
    while (heap.length) { const [d, k] = pop(); if (d > D[k]) continue; if (k === to) break; const i = k % N, j = floor(k / N); for (const [a, b, w] of HOP) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= N || y >= N) continue; const q = id(x, y), g = abs(L.h[q] - L.h[k]) / (w * STEP * 3), mid = w > 1.5 ? max(cost[id(i + Math.sign(a), j + Math.sign(b))], (cost[k] + cost[q]) / 2) : (cost[k] + cost[q]) / 2, e = d + w * mid * (1 + climb * 5 * g * g / .04 * .25); if (e < D[q]) { D[q] = e; P[q] = k; push([e, q]); } } }
    const out = []; for (let k = to; k >= 0; k = P[k]) out.push([X(k), Y(k)]); out.reverse(); return { pts: soften(out), cost: D[to] };
  }
  function soften(p) { for (let r = 0; r < 3; r++) p = p.map((q, i) => i && i < p.length - 1 ? [(p[i - 1][0] + 2 * q[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * q[1] + p[i + 1][1]) / 4] : q); return p; }
  function spaced(pts, gap = 5) { const o = [pts[0].slice()]; let left = gap; for (let i = 1; i < pts.length; i++) { let [ax, ay] = pts[i - 1]; const [bx, by] = pts[i]; let d = hypot(bx - ax, by - ay); while (d >= left && d > 0) { const t = left / d; ax += (bx - ax) * t; ay += (by - ay) * t; o.push([ax, ay]); d = hypot(bx - ax, by - ay); left = gap; } left -= d; } const e = pts[pts.length - 1]; if (hypot(e[0] - o[o.length - 1][0], e[1] - o[o.length - 1][1]) > 1) o.push(e.slice()); return o; }
  function pathCost(L, cost, pts) {                                      // water counts for less here, so a line that clips a bend is not a disaster
    const p = spaced(pts); let s = 0; for (let i = 1; i < p.length; i++) { const d = hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) / STEP, g = abs(heightAt(L, ...p[i]) - heightAt(L, ...p[i - 1])) / max(d * STEP * 3, 1); s += d * min(7, cost[at((p[i][0] + p[i - 1][0]) / 2, (p[i][1] + p[i - 1][1]) / 2)]) * (1 + 5 * g * g / .04 * .25); } return s; }

  // ---- scent ----
  function airAt(L, day, x, y) {                                          // yards per second, wind plus the air sliding up or down the hill
    const k = at(x, y), [wx, wy] = blowTo(day.wind), u = day.mph * .49 * (COVER[L.c[k]].open ? 1 : .6), s = L.slope[k], v = s > .02 ? min(1.35, s * 4.6) * (day.time === 'pm' ? -1 : 1) / s : 0;
    return [wx * u + L.gx[k] * v, wy * u + L.gy[k] * v];
  }
  function scent(L, day, x, y, n = 260) {
    const o = new Float32Array(CELLS); let seed = 11; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647, g = () => (r() + r() + r() - 1.5) * 1.15;
    for (let q = 0; q < n; q++) { let a = x + g() * 2, b = y + g() * 2, drift = g() * .17, last = -1, t = 0; for (; t < 260; t++) { const [u, v] = airAt(L, day, a, b), s = hypot(u, v) || .1, dt = 4 / max(s, .5); drift = drift * .93 + g() * .075; a += (u - v * drift) * dt; b += (v + u * drift) * dt; if (a < 0 || b < 0 || a > SIZE || b > SIZE || hypot(a - x, b - y) > 290) break; const k = at(a, b); if (k !== last) o[k] += 1; last = k; } }
    for (let k = 0; k < CELLS; k++) o[k] /= n; return L.avg(o, 7);
  }
  const SMELL = .02, BOW = 25;
  const smellAt = blind => blind ? SMELL * .65 : SMELL;                     // on the ground your scent stays at nose height, so he picks it up sooner

  const look = (m, day) => ({ L: land(m), day });
  // ---- one full puzzle ----
  function solve(m, day) {
    const L = land(m), M = L.M; day = day || { season: M.season, time: M.time, wind: M.wind, mph: M.mph };
    const best = f => { let k = 0; for (let i = 1; i < CELLS; i++) if (f[i] > f[k]) k = i; return k; };
    const beds = bedMap(L, day), bed = best(beds), foods = foodMap(L, day, bed), food = best(foods), cost = walkCost(L, day);
    const r = route(L, cost, bed, food); r.pts = spaced(r.pts, 4); if (day.time === 'am') r.pts.reverse();
    return { L, day, beds, bed: [X(bed), Y(bed)], foods, food: [X(food), Y(food)], cost, path: r.pts, pathCost: pathCost(L, cost, r.pts), sorted: Float32Array.from(beds).sort() };
  }
  function walkIn(S, x, y) {
    if (!S.human) { const { L } = S, c = new Float32Array(CELLS); for (let k = 0; k < CELLS; k++) { const t = COVER[L.c[k]]; c[k] = (t.wet && L.c[k] !== 'ford' ? 9 : t.thick > .58 ? 3 : t.open ? 1 : 1.3) + 14 * ss(130, 50, hypot(X(k) - S.bed[0], Y(k) - S.bed[1])); } for (const [px, py] of S.path) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) c[at(px + a * 5, py + b * 5)] += .9; S.human = c; }
    const p = spaced(route(S.L, S.human, at(...S.L.M.truck), at(x, y), .6).pts, 5); let cross = false;
    for (const [a, b] of p) { if (hypot(a - x, b - y) < 30) break; for (const [c, d] of S.path) if (hypot(a - c, b - d) < 5) cross = true; }
    return { pts: p, cross };
  }
  function sit(S, x, y, quick, blind = false) {                            // blind: ground blind; otherwise a tree stand or saddle
    const { L, path } = S, k = at(x, y), t = COVER[L.c[k]], air = scent(L, S.day, x, y, quick ? 110 : 320), out = { x, y, air, blind }, smell = smellAt(blind);
    const own = L.M.own, mine = p => inside(own, p[0], p[1]); let near = 1e9, ni = 0; path.forEach((p, i) => { const d = hypot(p[0] - x, p[1] - y); if (d < near) { near = d; ni = i; } });
    out.near = near; out.ni = ni; out.toBed = hypot(S.bed[0] - x, S.bed[1] - y);
    let shot = path.findIndex(p => hypot(p[0] - x, p[1] - y) <= BOW && mine(p)); if (shot >= 0) { let best = shot; for (let i = shot; i < path.length && hypot(path[i][0] - x, path[i][1] - y) <= BOW + 1; i++) if (mine(path[i]) && hypot(path[i][0] - x, path[i][1] - y) < hypot(path[best][0] - x, path[best][1] - y)) best = i; shot = best; }
    let bust = -1; for (let i = 0; i < path.length; i++) if (air[at(...path[i])] > smell && hypot(path[i][0] - x, path[i][1] - y) > 7) { bust = i; break; }
    out.shot = shot; out.bust = bust; const start = S.day.time === 'am' ? -1 : 0;
    out.cover = t.open && L.dHide[k] > 14 || t.wet && L.c[k] !== 'ford';
    if (!inside(own, x, y)) out.end = 'offland';
    else if (t.man || L.c[k] === 'water') out.end = 'nogo';
    else if (!blind && L.dTree[k] > 10) out.end = 'notree';
    else if (out.toBed < 55) out.end = 'bumped';
    else if (S.day.time === 'pm' && air[at(...S.bed)] > smell) out.end = 'bedwind';
    else if (out.cover && near < 90) out.end = 'seen';
    else if (bust >= 0 && (shot < 0 || bust < shot)) out.end = 'winded';
    else if (shot >= 0) out.end = 'shot'; else out.end = near <= BOW ? 'across' : 'far';
    out.bustAfter = out.end === 'shot' && bust > shot;
    if (!quick) { const w = walkIn(S, x, y); out.walk = w.pts; out.cross = w.cross; }
    out.pts = out.end === 'shot' ? (out.cross ? 2 : 3) : out.end === 'far' ? 1 : 0;
    return out;
  }
  function bestSit(S, blind = false) {
    const key = blind ? 'bestBlind' : 'best'; if (S[key] !== undefined) return S[key]; const all = []; const n = S.path.length;
    for (let i = floor(n * .22); i < n - 3; i += S.L.M.own ? 3 : 5) for (let a = 0; a < 10; a++) { const x = S.path[i][0] + 18 * cos(a * PI / 5), y = S.path[i][1] + 18 * sin(a * PI / 5); if (x < 8 || y < 8 || x > 592 || y > 592 || !inside(S.L.M.own, x, y)) continue; const c = COVER[S.L.c[at(x, y)]]; if (c.open || c.wet) continue; const r = sit(S, x, y, true, blind); if (r.end !== 'shot') continue; const v = (r.bust < 0 ? 40 : 0) + min(r.toBed, 170) * .3 - abs(r.near - 17) + S.L.thick[at(x, y)] * 6 + min(S.L.dMan[at(x, y)], 90) * .1 - 18 * ss(.8, 1, i / n); all.push({ v, x, y }); }
    all.sort((a, b) => b.v - a.v); let hold = null; for (const c of all.slice(0, 14)) { const f = sit(S, c.x, c.y, false, blind); if (f.pts === 3) return S[key] = f; if (f.pts === 2) hold = hold || f; } return S[key] = hold;
  }

  // ---- grading and reasons ----
  const near = (f, x, y, r = 12) => { let v = 0; for (let a = -r; a <= r; a += 4) for (let b = -r; b <= r; b += 4) if (a * a + b * b <= r * r) v = max(v, f[at(x + a, y + b)]); return v; };
  function gradeBed(S, x, y) { const v = near(S.beds, x, y), d = hypot(x - S.bed[0], y - S.bed[1]), over = S.sorted.length - lower(S.sorted, v), p = over / CELLS; return d < 38 || p < .008 ? 3 : p < .03 ? 2 : p < .09 ? 1 : 0; }
  const lower = (a, v) => { let l = 0, h = a.length; while (l < h) { const m = (l + h) >> 1; a[m] < v ? l = m + 1 : h = m; } return l; };
  function gradeFood(S, x, y) { const v = near(S.foods, x, y) / S.foods[at(...S.food)], d = hypot(x - S.food[0], y - S.food[1]); return d < 35 || v > .86 ? 3 : v > .66 ? 2 : v > .42 ? 1 : 0; }
  function gradePath(S, pts) { const q = pathCost(S.L, S.cost, pts) / S.pathCost; return { q, pts: q < 1.22 ? 3 : q < 1.55 ? 2 : q < 2.1 ? 1 : 0 }; }
  function whyBed(S, x, y) {
    const { L, day } = S, k = at(x, y), p = bedParts(L, k, day), c = COVER[L.c[k]], W = WORD[day.wind], r = [];
    if (c.wet) return [['bad', 'Wet ground', 'Deer cross water but do not lie in it.']];
    r.push(p.thick > .72 ? ['good', 'Thick cover', `${c.n}. Nothing can walk up without being heard or seen.`] : p.thick > .45 ? ['ok', 'Some cover', `${c.n} hides part of him. He would rather have thicker.`] : ['bad', 'Too open', `${c.n} leaves him in plain view all day.`]);
    if (p.hilly > .45) r.push(p.down > .35 ? ['good', 'Sheltered from the wind', `The ${W} wind comes over the hill behind him. He smells what is behind and watches what is below.`] : p.down < -.35 ? ['bad', 'Wind in his face', `This side faces the ${W} wind. He would not smell anything coming from behind.`] : ['ok', 'Wind across the slope', 'He gets part of the hill covered by smell, not all of it.']);
    else r.push(p.edge > .5 ? ['good', 'Wind at his back', 'Thick stuff upwind for his nose, open ground downwind for his eyes.'] : p.edge > .25 ? ['ok', 'Partly using the wind', 'He would shift toward the downwind edge of the cover to see more.'] : ['ok', 'No wind edge here', 'On flat ground he likes the downwind edge of thick cover, looking out.']);
    if (p.rough > .5) { const h = L.rel[k]; r.push(h > .92 ? ['ok', 'On the skyline', 'Right on top he stands out. He drops down a little.'] : h > .45 ? ['good', 'Upper part of the hill', 'High enough to see and hear below, with a quick way over the top.'] : [h > .2 ? 'ok' : 'bad', 'On the low side', 'Danger can come from above, and he cannot see far. Higher is better if the cover allows.']); if (p.point > .45 && h > .4 && h < .95) r.push(['good', 'On a point', 'The ground falls away on three sides, so he has three ways out.']); }
    if (p.moat > .5) r.push(['good', 'Water all around', 'Anything coming has to splash. That is an alarm.']);
    r.push(p.quiet > .8 ? ['good', 'Away from people', 'Far from roads, houses and where you park.'] : p.quiet > .4 ? ['ok', 'People fairly close', 'He may use it on quiet days.'] : ['bad', 'Too close to people', 'Too near a road, house or parking spot.']);
    if (day.season === 3 && abs(p.south) > .35) r.push(p.south > 0 ? ['good', 'South-facing', 'Winter sun warms this side.'] : ['ok', 'North-facing', 'Cold shade in January.']);
    if (day.season === 0 && abs(p.south) > .35) r.push(p.south < 0 ? ['good', 'North-facing shade', 'Cooler in September heat.'] : ['ok', 'South-facing', 'Hot in September.']);
    return r;
  }
  function whyFood(S, x, y) {
    const { L, day } = S, k = at(x, y), t = L.c[k], c = COVER[t], f = c.food[day.season], r = [], d = hypot(x - S.bed[0], y - S.bed[1]);
    if (day.season === 2) { const v = near(S.foods, x, y) / S.foods[at(...S.food)]; if (L.doe && L.doe[k]) r.push(['ok', 'Inside the doe bedding', 'Right thicket. He would rather smell it from the edge than walk through it.']); else if (v > .5) r.push(['good', 'Downwind edge of doe bedding', `The ${WORD[day.wind]} wind blows through the thicket to him. One pass and he knows if a doe is ready.`]); else r.push(['bad', f > .5 ? 'Food, but no does bedded' : 'No does here', 'In the rut he looks for does first. They bed in thick cover close to food.']); }
    else {
      const NOTE = { garden: ['Hostas and shrubs get nibbled.', 'Shrubs and garden plants, watered and easy to reach.', '', 'Evergreen shrubs by the houses are a winter salad bar.'], oak: ['White oak acorns are falling, but the green fields are still easy.', 'White oak acorns are down. Sweet, high in energy and eaten first.', '', 'Most acorns are gone by January.'], beans: ['Green soybean leaves are the best thing on the farm in September.', 'The leaves have dried up. Pods get eaten later.', '', 'Leftover pods are high in energy when it is cold.'], corn: ['Corn is still green and milky. Not the main draw yet.', 'Ripe corn, and he can eat without leaving cover.', '', 'Standing corn in January is food and cover in one.'], green: ['Tender young growth.', 'Tender and green while the woods turn brown.', '', 'Nearly the last green food left in winter.'], cut: ['Some waste grain on the ground.', 'Spilled grain on the ground.', '', 'Mostly picked over by now.'], thick: ['Some twigs and leaves to nibble.', 'Some browse, more of a snack.', '', 'Twigs and buds keep him going in winter.'], brush: ['Browse, always there.', 'Browse, always there.', '', 'Browse, always there.'] };
      r.push([f > .65 ? 'good' : f > .3 ? 'ok' : 'bad', c.n, (NOTE[t] && NOTE[t][day.season]) || (f > .3 ? 'Some food here.' : `Little to eat here in ${MONTH[day.season]}.`)]);
      r.push(L.dHide[k] < 30 ? ['good', 'Close to cover', 'He can step back out of sight in a few jumps.'] : ['ok', 'Far from cover', 'Big bucks feed the middle after dark. In daylight they hug the edge.']);
      r.push(d < 60 ? ['ok', 'On top of his bed', 'He gets up and walks before he eats for real.'] : d < 380 ? ['good', 'Short walk from bed', 'Close enough to reach before dark.'] : ['ok', 'Long walk from bed', 'He would likely get here after dark.']);
    }
    r.push(L.dMan[k] > 110 ? ['good', 'Away from people', 'No house or road close by.'] : L.dMan[k] > 55 ? ['ok', 'People fairly close', 'He waits for dark here.'] : ['bad', 'Too close to people', 'Too much traffic for daylight feeding.']);
    return r;
  }
  function whyPath(S, pts) {
    const { L } = S, p = spaced(pts), len = {}, n = p.length; let steep = 0, man = 0, sky = 0, edge = 0;
    for (const q of p) { const k = at(...q), t = L.c[k]; len[t] = (len[t] || 0) + 5; if (L.slope[k] > .33) steep += 5; if (L.dMan[k] < 60) man += 5; if (L.relief[k] > 45 && L.rel[k] > .93) sky += 5; if (!COVER[t].open && !COVER[t].wet && (L.dOpen[k] < 25 || L.dThick[k] < 14 && COVER[t].thick < .58)) edge += 5; }
    const r = [], open = Object.keys(len).filter(t => COVER[t].open && t !== 'water').reduce((s, t) => s + len[t], 0), total = n * 5, water = len.water || 0, swamp = len.swamp || 0, end = L.dHide[at(...S.food)];
    r.push(open > end + 45 ? ['bad', `${round(open / 5) * 5} yards in the open`, 'He avoids crossing open ground in daylight.'] : open > 25 ? ['ok', 'A short open stretch', 'He crosses where the gap is smallest, or right at the end.'] : ['good', 'Stays in cover', 'Hidden nearly the whole way.']);
    if (water > 8) r.push(['bad', 'Swims the deep part', 'Deer cross where it is shallow and the banks are low.']); else if (len.ford) r.push(['good', 'Uses the crossing', 'Shallow water and low banks.']); if (swamp > 60) r.push(['ok', `${swamp} yards of wading`, 'He will do it, but he takes the shortest wet stretch.']);
    if (edge / total > .4) r.push(['good', 'Follows an edge', 'Walks where two kinds of cover meet, just inside the thicker side.']);
    if (steep > 60) r.push(['ok', 'Steep going', 'He likes to angle, or use benches and saddles, not climb straight up.']);
    const mid = p.slice(floor(n * .15), floor(n * .85)); let hi = 0; for (const q of mid) { const k = at(...q); if (L.relief[k] > 60) { const s = saddle(L, k); hi = max(hi, s); } } if (hi > 9) r.push(['good', 'Crosses at the saddle', 'The low spot in the ridge is the easy way over, and he is not on the skyline for long.']);
    if (sky > 45) r.push(['bad', 'Walks the skyline', 'On top of the ridge he shows up from both sides.']); if (man > 25) r.push(['bad', 'Too close to people', 'Passes close to a road or house.']);
    return r;
  }
  function saddle(L, k) { const x = X(k), y = Y(k); let v = 0; for (let a = 0; a < 4; a++) { const c = cos(a * PI / 4) * 70, s = sin(a * PI / 4) * 70, h = L.h[k], up = min(L.h[at(x + c, y + s)], L.h[at(x - c, y - s)]) - h, dn = h - max(L.h[at(x - s, y + c)], L.h[at(x + s, y - c)]); v = max(v, min(up, dn)); } return v; }
  // tracks, rubs and scrapes along his real route
  function sign(S) { const o = [], n = S.path.length; for (const [f, t] of [[.72, 'Rub'], [.45, 'Tracks'], [.2, 'Rub'], [.88, 'Scrape'], [.58, 'Droppings']]) o.push({ t, at: S.path[clamp(round(n * (S.day.time === 'am' ? 1 - f : f)), 2, n - 3)] }); return o; }

  return { map: mapOf, piece, look, areaMap, areaParts, gradeArea, whyArea, inside, SIZE, STEP, N, CELLS, MAPS, COVER, SEASON, MONTH, DIRS, WORD, SMELL, BOW, X, Y, at, clamp, ss, mix, noise, hash, blowTo, land, heightAt, solve, sit, bestSit, scent, airAt, spaced, soften, gradeBed, gradeFood, gradePath, whyBed, whyFood, whyPath, sign, pathCost };
})();
if (typeof module !== 'undefined') module.exports = Woods;
