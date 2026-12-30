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
    pines: { n: 'Young pines', thick: .93, cost: 1.3, food: [.1, .1, .1, .12] },
    cattail: { n: 'Cattails', thick: .92, cost: 1.75, food: [.05, .05, .05, .08] },
    apple: { n: 'Apple trees', thick: .22, cost: 1.7, food: [.95, .9, .45, .2] },
    wheat: { n: 'Winter wheat', thick: 0, cost: 4.3, food: [.35, .6, .55, .9], open: 1 },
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

  // ---- weather and conditions ----
  // day = { season, time, wind, mph } plus gust, shift (wind he turns to later), temp, dt (degrees from normal), sky, snow (inches down), acorn 0-2, press 0-2 (how hard it is hunted), corn 'cut'
  const NORMAL = { north: [62, 48, 38, 24], mid: [70, 56, 46, 34], south: [82, 68, 58, 50], texas: [88, 76, 66, 58] };
  const normal = (M, d) => NORMAL[M.climate || 'mid'][d.season] - (d.time === 'am' ? 14 : 0);
  const wet = d => d.sky === 'rain' || d.sky === 'storm';
  const fx = d => ({ hot: ss(8, 20, d.dt || 0), cold: ss(8, 22, -(d.dt || 0)), snow: ss(3, 11, d.snow || 0), windy: ss(13, 22, d.mph), rain: d.sky === 'storm' ? 1 : d.sky === 'rain' ? .7 : 0, hard: d.press === 2 ? 1 : 0 });
  const LATE = { oak: .3, green: .6, wheat: .6, hay: .3, cut: .5, beans: .9, corn: 1.2, thick: 1.6, pines: 1.6, cedar: 3, apple: .5, garden: 1.15 };       // what deep snow does to each food
  const pull = (t, day, F) => { F = F || fx(day); let v = COVER[t].food[day.season]; if (t === 'oak') v *= [.28, 1, 1.15][day.acorn ?? 1]; if (F.snow && LATE[t]) v *= mix(1, LATE[t], F.snow); if (F.cold && (t === 'corn' || t === 'beans' || t === 'cut')) v *= 1 + .15 * F.cold; if (F.hot && (t === 'green' || t === 'beans' || t === 'apple')) v *= 1 + .1 * F.hot; return min(v, 1.1); };
  const bumpAt = d => wet(d) || d.mph >= 14 ? 42 : d.snow > 0 && d.temp <= 25 ? 72 : 55;                      // yards from the bed where he hears you

  // ---- shapes for drawing maps ----
  const seg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return [hypot(x - a[0] - dx * t, y - a[1] - dy * t), t]; };
  const line = (pts, w) => (x, y) => { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = min(d, seg(x, y, pts[i], pts[i + 1])[0]); return d - w; };
  const oval = (cx, cy, rx, ry, rot = 0) => { const s = sin(rot * PI / 180), c = cos(rot * PI / 180); return (x, y) => { const u = (x - cx) * c + (y - cy) * s, v = -(x - cx) * s + (y - cy) * c; return (hypot(u / rx, v / ry) - 1) * min(rx, ry); }; };
  const poly = pts => (x, y) => { let d = 1e9, w = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; d = min(d, seg(x, y, a, b)[0]); if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) w = !w; } return w ? -d : d; };
  const ridge = (pts, wide) => (x, y) => { let h = 0; for (let i = 0; i < pts.length - 1; i++) { const [d, t] = seg(x, y, pts[i], pts[i + 1]), top = mix(pts[i][2], pts[i + 1][2], t * t * (3 - 2 * t)); h = max(h, top * exp(-(d / wide) * (d / wide))); } return h; };
  const top = (...f) => (x, y) => { let a = 0; for (const g of f) { const b = g(x, y), k = 14, h = max(k - abs(a - b), 0) / k; a = max(a, b) + h * h * k * .25; } return a; };
  const bench = (h, lo, hi) => h < lo ? h : h < hi ? lo + (h - lo) * .22 : h - (hi - lo) * .78;      // flatten a band of hillside

  const CLIME = ['north', 'mid', 'mid', 'mid', 'texas', 'north', 'mid', 'mid', 'mid', 'mid', 'mid', 'north'];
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
  const GROUPS = ['Hills', 'Hills', 'Farms', 'Water', 'South', 'Hills', 'Suburbs', 'Hills', 'Suburbs', 'Farms', 'Suburbs', 'Hills'];
  MAPS.forEach((M, i) => { M.climate = CLIME[i]; M.group = GROUPS[i]; });

  // ---- ground built from a number. Each kind of country has a recipe; the number picks sizes, places and which way round it lies.
  const dice = seed => { let s = (seed * 48271 + 11) % 2147483647; for (let i = 0; i < 5; i++) s = s * 16807 % 2147483647; const r = () => (s = s * 16807 % 2147483647) / 2147483647, o = (a, b) => a + r() * (b - a); o.r = r; o.of = a => a[floor(r() * a.length)]; o.yes = p => r() < p; o.mix = a => { a = a.slice(); for (let i = a.length - 1; i; i--) { const j = floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }; return o; };
  const box = (x0, y0, x1, y1, q = 0) => poly([[x0 + q, y0], [x1, y0 + q], [x1 - q, y1], [x0, y1 - q]]), low = (pts, w, d) => { const f = line(pts, 0); return (x, y) => -d * exp(-((f(x, y) / w) ** 2)); }, hump = (cx, cy, r, h) => (x, y) => h * exp(-((hypot(x - cx, y - cy) / r) ** 2));
  const wander = (R, x0, x1, amp, n = 6) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [mix(x0, x1, t) + (i && i < n - 1 ? R(-amp, amp) : 0), 610 - 620 * t]; });            // a creek running top to bottom
  const along = (pts, t) => { const f = t * (pts.length - 1), i = min(floor(f), pts.length - 2); return [mix(pts[i][0], pts[i + 1][0], f - i), mix(pts[i][1], pts[i + 1][1], f - i)]; };
  const roadS = ['road', line([[-10, 14], [610, 18]], 7)];
  const KINDS = [
    { k: 'Long ridge', g: 'Hills', place: 'Hardwood hills', climate: 'north', s: [0, 1, 2, 3], n: ['Hemlock ridge', 'Stone wall ridge', 'Hogback'], tip: 'One main ridge. Work out which side is out of the wind, then find the thick spots on it.', f(R) {
      const y = R(320, 400), p = [-40, 150, 320, 480, 640].map(x => [x, y + R(-32, 32), R(80, 150)]), w = R(90, 130), side = [1, -1, R.of([1, -1]), -1], P = [['oak', oval(R(120, 480), R(90, 150), R(70, 120), R(34, 50), R(-10, 10))]];
      side.forEach((s, i) => P.push([R.yes(.25) ? 'cedar' : 'thick', oval(80 + i * 145 + R(-25, 25), y + s * R(48, 88), R(42, 84), R(22, 31), R(-12, 12))])); if (R.yes(.5)) P.push(['green', oval(R(80, 520), R(75, 130), R(40, 60), R(24, 34), R(-10, 10))]); if (R.yes(.5)) P.push(['pine', oval(R(60, 540), 560, R(70, 130), 34)]); P.push(roadS);
      return { base: 'hard', h: (a, b) => 20 + ridge(p, w)(a, b) + 6 * noise(a / 70, b / 70), paint: P, truck: [R(40, 560), 30] }; } },
    { k: 'Fingers', g: 'Hills', place: 'Big woods', climate: 'north', s: [0, 1, 2, 3], n: ['Turkey points', 'Four fingers', 'Bear hollow'], tip: 'Points of high ground run down off the main ridge. Each one gives him three ways out.', f(R) {
      const n = R.of([2, 3, 4]), rs = [ridge([[-40, 525, R(170, 200)], [300, 535, R(185, 215)], [640, 520, R(170, 200)]], 85)], P = [['oak', oval(R(140, 260), R(95, 135), R(60, 105), R(34, 46))], ['oak', oval(R(380, 500), R(95, 140), R(45, 80), R(32, 44))]];
      for (let i = 0; i < n; i++) { const x = 600 * (i + .5) / n + R(-22, 22), d = R(-26, 26), e = R(200, 290); rs.push(ridge([[x, 525, 185], [x + d * .5, 385, R(140, 165)], [x + d, e, R(75, 100)]], R(44, 56))); P.push([R.yes(.2) ? 'cedar' : 'thick', oval(x + d * .6 + R.of([-1, 1]) * R(22, 42), R(e + 45, 390), R(24, 33), R(42, 66), R(-8, 8))]); }
      P.push(['water', line([[0, 42], [200, R(28, 44)], [420, R(34, 52)], [600, 36]], 5)], ['road', line([[0, 592], [600, 592]], 6)]); const t = top(...rs), b = R(50, 80);
      return { base: 'hard', h: (x, y) => 15 + bench(t(x, y), b, b + 38) + 4 * noise(x / 60, y / 60), paint: P, truck: [R(30, 570), 590] }; } },
    { k: 'Low gap', g: 'Hills', place: 'Ridge country', climate: 'mid', s: [1, 2, 3], n: ['Windy gap', 'Church gap', 'The notch'], tip: 'A long wall of a ridge with one low spot. Anything going from one side to the other wants the easy way over.', f(R) {
      const y = R(250, 350), x = R(280, 325), p = [[x - 15, -40, R(80, 120)], [x, y - 170, R(135, 165)], [x + 6, y - 82, R(120, 145)], [x + 8, y, R(45, 60)], [x + 2, y + 84, R(125, 150)], [x - 14, y + 175, R(140, 170)], [x - 20, 640, 110]];
      return { base: 'hard', h: (a, b) => 25 + ridge(p, 92)(a, b) + 5 * noise(a / 60, b / 60), truck: [x + R(-60, 60), 26], paint: [[R.of(['green', 'wheat', 'corn', 'beans']), box(35, R(60, 110), R(135, 165), R(205, 260), 12)], ['thick', oval(R(95, 140), y + R(-20, 40), R(55, 75), R(34, 44), R(-15, 15))], ['thick', oval(x + R(58, 80), y + R(110, 160), R(30, 40), R(50, 70), 8)], ['thick', oval(R(440, 520), y + R(-60, 0), R(50, 70), R(30, 42), R(-20, 20))], ['oak', oval(R(450, 510), R(130, 200), R(50, 70), R(46, 62))], ['pine', oval(530, R(420, 480), 55, 90)], roadS] }; } },
    { k: 'Crop farm', g: 'Farms', place: 'Corn belt', climate: 'mid', s: [0, 1, 2, 3], n: ['Miller place', 'Section line farm', 'Crooked creek'], tip: 'Fields on all sides and a wooded creek through the middle. He travels in the woods and eats at the edge.', f(R) {
      const c = wander(R, R(230, 300), R(300, 380), 55), F = R.mix(['corn', 'beans', 'cut', 'hay', 'wheat', 'corn']), q = [R(.25, .4), R(.6, .78)].map(t => along(c, t)), wx = R(60, 110), up = R.yes(.5), wy = up ? 480 : 150, P = [];
      P.push([F[0], box(0, up ? 40 : 320, 215, up ? 330 : 600)], [F[1], box(400, 330, 575, 585)], [F[2], box(395, 60, 575, 300)], ['hard', line(c, R(30, 42))], ['hard', oval(wx + 25, wy, R(100, 125), R(85, 108))], ['thick', oval(wx, wy + R(-15, 15), R(52, 68), R(44, 58), R(-15, 15))], ['hard', line([[wx + 60, wy], along(c, up ? .22 : .72)], 13)], ['hard', line([along(c, .5), [R(470, 560), R(300, 325)]], 12)], ['thick', oval(...along(c, R(.42, .58)), R(26, 34), R(36, 50))], ['grass', oval(R(470, 540), R(290, 330), 42, 30)], ['oak', oval(...along(c, .9), 34, 40)], ['water', line(c, 6)], ...q.map(a => ['ford', oval(a[0], a[1], 17, 17)]), ['road', line([[594, 0], [594, 600]], 6)], ['yard', oval(552, up ? 60 : 545, 34, 30)]);
      const l = low(c, 26, 11); return { base: R.of(['cut', 'hay']), h: (x, y) => 24 + 9 * noise(x / 130, y / 130) + l(x, y), paint: P, truck: [588, R(200, 400)] }; } },
    { k: 'River bottom', g: 'Water', place: 'River bottoms', climate: 'mid', s: [0, 1, 2, 3], n: ['Cottonwood bend', 'Willow bottoms', 'Sandbar'], tip: 'Flat, wooded river bottom with old sloughs. Water makes the funnels here, not hills.', f(R) {
      const c = [[-10, R(330, 420)], [140, R(300, 440)], [300, R(320, 400)], [450, R(300, 440)], [610, R(320, 420)]], m = along(c, R(.35, .65)), P = [['hard', line(c, R(150, 185))], [R.of(['corn', 'beans']), box(R(60, 160), 34, R(400, 540), R(120, 150))], ['oak', oval(R(120, 200), R(190, 225), R(50, 80), R(26, 36))]];
      for (const t of [.1, .4, .68, .92]) { const a = along(c, t); P.push(['thick', oval(a[0] + R(-12, 12), a[1] + R.of([-1, 1, -1]) * R(62, 100), R(40, 66), R(24, 34), R(-20, 20))]); } P.push(['water', oval(R(200, 280), R(195, 235), R(46, 66), R(13, 19), R(-25, 25))], ['water', oval(R(370, 460), R(185, 225), R(44, 64), R(13, 19), R(-25, 25))], ['water', line(c, R(13, 18))], ['ford', oval(m[0], m[1], 26, 26)], roadS);
      const l = low(c, 40, 12); return { base: R.of(['grass', 'hay', 'cut']), h: (x, y) => 26 + 6 * noise(x / 90, y / 90) + l(x, y), paint: P, truck: [R(60, 540), 30] }; } },
    { k: 'Swamp', g: 'Water', place: 'Swamp country', climate: 'south', s: [0, 1, 2, 3], n: ['Black gum swamp', 'Cypress heads', 'Moccasin bay'], tip: 'Dry islands in wet ground. A hunted buck will wade to sleep where nobody bothers him.', f(R) {
      const cx = R(230, 330), cy = R(290, 350), sw = oval(cx, cy, R(170, 210), R(120, 160), R(-15, 15)), n = R.of([2, 3]), hs = [], P = [['oak', oval(R(430, 510), R(90, 140), R(60, 90), R(40, 60))], ['swamp', sw]];
      for (let i = 0; i < n; i++) { const a = R(0, 1) + i * 6.28 / n, x = cx + cos(a) * R(45, 95), y = cy + sin(a) * R(40, 70), r = R(30, 46); P.push([R.of(['cedar', 'thick']), oval(x, y, r, r * .72, R(-20, 20))]); hs.push(hump(x, y, 32, 9)); } P.push(['thick', oval(R(50, 110), R(480, 540), R(60, 80), R(30, 40), R(-15, 15))], [R.of(['green', 'wheat']), oval(R(470, 530), R(440, 500), R(54, 72), R(42, 56), R(-15, 15))], roadS);
      return { base: 'pine', h: (x, y) => { let v = 16 + 5 * noise(x / 90, y / 90) - 8 * ss(20, -20, sw(x, y)); for (const f of hs) v += f(x, y); return v; }, paint: P, truck: [R(60, 540), 30] }; } },
    { k: 'Pine plantation', g: 'South', place: 'Southern pines', climate: 'south', s: [0, 1, 2, 3], n: ['Paper company 12', 'Loblolly block', 'Red clay lease'], tip: 'Rows of pines in blocks. Young pines are bedding cover. The hardwood drain between them is the highway.', f(R) {
      const c = wander(R, R(200, 280), R(320, 400), 50, 5), lx = R(120, 160), rx = R(450, 490), ly = R(270, 330), P = [['pines', box(30, R(350, 380), R(180, 215), 570, 8)], ['pines', box(R(420, 450), R(70, 110), 575, R(230, 255), 8)]]; if (R.yes(.6)) P.push(['pines', box(R(440, 460), 420, 580, 560, 8)]);
      P.push(['lane', line([[lx, 0], [lx, ly]], 7)], ['lane', line([[0, ly], [600, ly + R(-20, 20)]], 8)], ['lane', line([[rx, ly], [rx, 600]], 7)], ['hard', line(c, R(30, 40))], ['oak', oval(...along(c, R(.6, .8)), 40, 46)], ['thick', oval(...along(c, R(.2, .35)), 30, 40)], ['green', oval(lx + R(-6, 6), R(130, 200), R(28, 38), R(36, 50))], ['green', oval(rx - 20, ly + R(60, 100), R(30, 40), R(28, 38))], ['water', line(c, 4)], ['ford', oval(...along(c, .3), 15, 15)], ['ford', oval(...along(c, .7), 15, 15)], roadS);
      const l = low(c, 48, 18); return { base: 'pine', h: (x, y) => 40 + 14 * noise(x / 150, y / 150) + l(x, y), paint: P, truck: [lx, 24] }; } },
    { k: 'Prairie', g: 'Farms', place: 'Great Plains', climate: 'north', s: [0, 1, 2, 3], n: ['Shelterbelt', 'Badger draw', 'CRP quarter'], tip: 'Hardly a tree out here. Tall grass and brushy draws are all the cover he has, and that is plenty.', f(R) {
      const c = wander(R, R(140, 220), R(360, 460), 45), a = along(c, .35), P = [['grass', box(20, R(300, 350), R(180, 240), 580, 14)], ['grass', box(R(370, 420), 60, 570, R(240, 290), 14)], [R.of(['corn', 'corn', 'beans']), box(R(330, 370), R(380, 410), 570, 570)], [R.of(['wheat', 'beans', 'hay']), box(30, 40, R(200, 250), R(190, 230))], ['grass', line(c, R(38, 50))], ['thick', line(c.slice(1, 4), R(17, 24))], ['cedar', line([[R(260, 290), R(330, 350)], [R(330, 350), 575]], 12)], ['cedar', line([[R(470, 500), 290], [575, 300]], 11)], ['thick', oval(a[0], a[1], R(34, 46), R(40, 56))], ['hard', oval(...along(c, .75), 34, 34)], ['yard', oval(540, 330, 34, 26)], roadS];
      const l = low(c, 55, 24); return { base: R.of(['cut', 'hay']), h: (x, y) => 48 + 14 * noise(x / 170, y / 170) + l(x, y), paint: P, truck: [R(60, 330), 30] }; } },
    { k: 'Brush country', g: 'South', place: 'South Texas', climate: 'texas', s: [1, 2, 3], n: ['Senderos', 'Mesquite flat', 'Prickly pear draw'], tip: 'Cover is everywhere, so look for the thickest of it. The draws are shady, green and out of sight.', f(R) {
      const c = wander(R, R(90, 200), R(380, 520), 60), l = low(c, 50, 24), y = R(330, 420), x = R(260, 350);
      return { base: 'brush', h: (a, b) => 42 + 13 * noise(a / 150 + 3, b / 150) + 5 * noise(a / 60, b / 60) + l(a, b), truck: [10, R(150, 450)], paint: [['thick', line(c, R(19, 27))], ['thick', oval(R(450, 530), R(400, 500), R(40, 58), R(30, 42), R(-30, 30))], ['thick', oval(R(70, 130), R(110, 190), R(36, 50), R(28, 38), R(-30, 30))], [R.of(['green', 'wheat']), oval(R(330, 430), R(470, 530), R(50, 68), R(36, 46), R(-15, 15))], ['green', oval(R(170, 260), R(90, 150), R(36, 48), R(28, 36))], ['lane', line([[0, y], [600, y + R(-20, 20)]], 8)], ['lane', line([[x, 0], [x, 600]], 8)], ['thick', oval(...along(c, R(.4, .6)), 28, 24)], ['grass', oval(R(480, 540), R(120, 200), 54, 44)], ['road', line([[8, 0], [8, 600]], 6)]] }; } },
    { k: 'Suburbs', g: 'Suburbs', place: 'Suburbs', climate: 'mid', s: [0, 1, 2, 3], homes: 1, n: ['Cul-de-sac', 'Greenbelt', 'Old golf course'], tip: 'Houses on every side. He uses the strip nobody mows, and he knows which yards have dogs.', f(R) {
      const c = [[-10, R(260, 340)], [160, R(240, 360)], [330, R(250, 350)], [480, R(240, 360)], [610, R(260, 340)]], Y = [], P = []; for (let x = 60; x < 580; x += R(88, 112)) { Y.push([x, R(98, 122)]); } for (let x = 80; x < 580; x += R(88, 112)) { Y.push([x, R(478, 502)]); }
      for (const t of R.mix([.08, .3, .52, .74, .94]).slice(0, 3)) { const a = along(c, t); P.push(['thick', oval(a[0], a[1] + R.of([-1, 1]) * R(30, 48), R(46, 62), R(24, 32), R(-10, 10))]); } P.push(['oak', oval(...along(c, R(.4, .6)).map((v, i) => i ? v + R(-50, 50) : v), R(48, 66), R(28, 38))]); const g = R.of(Y); P.push(['garden', oval(g[0], g[1] + (g[1] < 300 ? 44 : -44), 42, 11)]); if (R.yes(.6)) P.push([R.of(['green', 'apple']), oval(R(420, 520), R(215, 390), R(36, 50), R(22, 30))]); if (R.yes(.6)) P.push(['water', oval(R(200, 300), R(200, 400), R(34, 48), R(26, 36), R(-20, 20))]);
      for (const y of Y) P.push(['yard', oval(y[0], y[1], R(36, 44), R(28, 34))]); P.push(['water', line(c, 5)], ['road', line([[0, 56], [600, 56]], 7)], ['road', line([[0, 545], [600, 545]], 7)]);
      const l = low(c, 40, 14); return { base: 'hard', h: (x, y) => 34 + 8 * noise(x / 90, y / 90) + l(x, y), paint: P, truck: [R(60, 540), 64], houses: Y }; } },
    { k: 'Lake country', g: 'Water', place: 'Lake country', climate: 'north', s: [0, 1, 2, 3], n: ['Loon lakes', 'Beaver ponds', 'The narrows'], tip: 'Lakes push him into the strips of land between them. Find the narrow part.', f(R) {
      const a = [R(170, 230), R(330, 420), R(60, 85), R(50, 70)], b = [R(370, 440), R(230, 300), R(62, 88), R(48, 68)], P = [['pine', oval(R(60, 540), R(520, 560), R(80, 120), 40)], ['cedar', oval(R(280, 330), R(440, 520), R(40, 60), R(26, 36), R(-20, 20))], ['thick', oval(R(60, 110), R(220, 330), R(36, 48), R(46, 64), R(-10, 10))], ['thick', oval(R(490, 540), R(360, 450), R(36, 46), R(46, 60), R(-10, 10))], ['thick', oval(R(270, 330), R(110, 150), R(46, 62), R(24, 32), R(-10, 10))], ['oak', oval(R(440, 520), R(110, 160), R(46, 66), R(30, 42))], ['oak', oval(R(90, 160), R(500, 550), R(46, 66), R(28, 38))]];
      if (R.yes(.5)) P.push(['green', oval(R(110, 170), R(90, 140), R(36, 48), R(24, 32))]); P.push(['water', oval(...a, R(-30, 30))], ['water', oval(...b, R(-30, 30))]); if (R.yes(.5)) P.push(['water', oval(R(330, 400), R(410, 470), R(26, 36), R(22, 30))]); P.push(['yard', oval(R(520, 560), R(60, 80), 34, 24)], roadS);
      return { base: 'hard', h: (x, y) => 34 + 13 * noise(x / 110, y / 110 + 5) + 24 * exp(-(hypot((x - 90) / 90, (y - 270) / 90) ** 2)) + 22 * exp(-(hypot((x - 515) / 80, (y - 410) / 80) ** 2)) - 14 * exp(-((hypot(x - a[0], y - a[1]) / 85) ** 2)) - 14 * exp(-((hypot(x - b[0], y - b[1]) / 85) ** 2)), paint: P, truck: [R(60, 400), 30] }; } },
    { k: 'Orchard farm', g: 'Farms', place: 'Hill farms', climate: 'north', s: [0, 1, 2, 3], n: ['Cider hill', 'Macintosh lane', 'Hedgerow farm'], tip: 'Hayfields, an orchard and lines of trees between them. Hedgerows are how he gets around without being seen.', f(R) {
      const hx = R(250, 330), hy = R(270, 330), P = [['hard', box(0, R(400, 430), R(230, 260), 600)], ['hard', box(R(420, 450), 330, 600, 600)], ['thick', oval(R(80, 130), R(490, 530), R(56, 74), R(34, 46), R(-10, 10))], ['thick', oval(R(510, 545), R(430, 490), R(36, 48), R(52, 70), R(-8, 8))], ['hard', line([[hx, 90], [hx + R(-14, 14), 600]], 11)], ['hard', line([[0, hy], [600, hy + R(-16, 16)]], 11)], ['apple', box(hx + 28, R(90, 120), R(480, 540), hy - 24)], [R.of(['corn', 'beans', 'wheat']), box(hx + 26, hy + 30, R(400, 420), 560)], ['grass', oval(R(70, 150), R(130, 200), R(56, 76), R(34, 46))], ['oak', oval(R(190, 230), R(430, 470), 40, 34)], ['yard', oval(R(60, 90), 66, 36, 26)], roadS];
      return { base: 'hay', h: (x, y) => 34 + 34 * noise(x / 210, y / 210 + 2) + 10 * noise(x / 80, y / 80) + 20 * ss(200, 600, y), paint: P, truck: [R(300, 560), 30] }; } },
    { k: 'Mountain side', g: 'Hills', place: 'Mountains', climate: 'north', s: [0, 1, 2, 3], n: ['Balsam knob', 'High bench', 'Laurel hell'], tip: 'Steep, big country. Flat shelves on the hillside are where he can lie down and where he likes to walk.', f(R) {
      const p = [-40, 160, 340, 500, 640].map(x => [x, R(500, 560), R(220, 280)]), sx = R(200, 400), r = top(ridge(p, 150), ridge([[sx, 520, 230], [sx + R(-50, 50), 350, R(140, 170)], [sx + R(-70, 70), 210, 80]], 62)), b1 = R(66, 90), b2 = b1 + R(56, 70);
      return { base: 'hard', h: (x, y) => 15 + bench(bench(r(x, y), b2, b2 + 36), b1, b1 + 34) + 5 * noise(x / 65, y / 65), truck: [R(40, 560), 30], paint: [['thick', oval(R(90, 160), R(330, 400), R(50, 74), R(24, 34), R(-12, 12))], ['thick', oval(sx + R(40, 74), R(300, 370), R(30, 40), R(46, 64), R(-12, 12))], ['cedar', oval(R(460, 530), R(360, 430), R(44, 62), R(28, 38), R(-15, 15))], ['thick', oval(R(420, 520), R(230, 280), R(44, 60), R(22, 30), R(-10, 10))], ['oak', oval(R(130, 260), R(150, 210), R(60, 90), R(28, 38), R(-8, 8))], ['oak', oval(R(380, 480), R(120, 170), R(50, 74), R(28, 38), R(-8, 8))], ...(R.yes(.5) ? [['green', oval(R(260, 360), R(75, 105), 46, 24)]] : []), ['water', line([[0, 44], [200, R(38, 56)], [400, R(38, 56)], [600, 44]], 4)], roadS] }; } },
    { k: 'Power line', g: 'Hills', place: 'Rolling timber', climate: 'mid', s: [0, 1, 2, 3], n: ['Power line cut', 'Pipeline', 'High wires'], tip: 'A brushy strip runs through the timber. Good feed and thick edges, but he does not like standing in the middle of it.', f(R) {
      const a = [[-10, R(330, 480)], [610, R(150, 300)]], m = t => [mix(a[0][0], a[1][0], t), mix(a[0][1], a[1][1], t)], P = [['oak', oval(R(110, 200), R(150, 210), R(56, 84), R(38, 52))], ['oak', oval(R(400, 500), R(430, 510), R(56, 84), R(38, 52))], ['grass', line(a, R(20, 26))]];
      for (const t of [R(.12, .2), R(.42, .56), R(.78, .88)]) { const q = m(t), s = R.of([-1, 1]); P.push(['thick', oval(q[0], q[1] + s * R(48, 74), R(46, 66), R(26, 36), R(-25, 5))]); } const g = m(R(.3, .7)); P.push(['green', oval(g[0], g[1], R(42, 56), 17, atan(a))]); if (R.yes(.5)) P.push(['pine', oval(R(80, 520), 540, R(60, 100), 36)]); P.push(roadS);
      const p = [[-40, R(420, 520), 70], [200, R(380, 520), R(70, 110)], [420, R(330, 480), R(60, 100)], [640, R(360, 520), 80]]; return { base: 'hard', h: (x, y) => 26 + ridge(p, 100)(x, y) + 18 * noise(x / 120, y / 120), paint: P, truck: [R(60, 540), 30] }; } },
    { k: 'Marsh', g: 'Water', place: 'Upper Midwest marsh', climate: 'north', s: [0, 1, 2, 3], n: ['Cattail slough', 'Heron marsh', 'Muskrat flats'], tip: 'Cattails are taller than he is. He beds in there and comes out to the corn.', f(R) {
      const cx = R(200, 280), cy = R(330, 400), P = [['cattail', oval(cx, cy, R(130, 170), R(95, 125), R(-15, 15))], ['swamp', oval(cx + R(-30, 30), cy + R(-20, 20), R(52, 78), R(28, 42), R(-20, 20))], ['thick', oval(cx + R(-24, 24), cy + R(-14, 14), 26, 21)], ['hard', box(R(410, 440), R(330, 380), 590, 590, 10)], ['oak', oval(R(490, 530), R(440, 500), R(44, 60), R(40, 56))], ['thick', oval(R(450, 480), R(400, 440), R(28, 38), R(40, 54))], [R.of(['corn', 'corn', 'beans']), box(R(300, 340), R(60, 80), 570, R(220, 270))], [R.of(['hay', 'wheat', 'beans']), box(30, 50, R(220, 260), R(160, 190))], ['hard', line([[cx + 120, cy], [440, R(400, 450)]], 14)], ['water', oval(cx + R(-60, 60), cy + R(-30, 30), R(18, 28), R(14, 20))], ['yard', oval(R(520, 560), 300, 32, 22)], roadS];
      return { base: R.of(['cut', 'hay']), h: (x, y) => 24 + 7 * noise(x / 120, y / 120) - 7 * exp(-(hypot((x - cx) / 170, (y - cy) / 125) ** 4)) + 12 * ss(400, 600, x), paint: P, truck: [R(60, 540), 30] }; } },
    { k: 'Clearcut', g: 'Hills', place: 'Timber country', climate: 'mid', s: [0, 1, 2, 3], n: ['Ten-year cut', 'Skidder road', 'Slash pile'], tip: 'A logged block grown back thick. Look at its corners, and at what he can see from the uphill edge.', f(R) {
      const x0 = R(170, 230), x1 = R(390, 450), y0 = R(300, 340), y1 = R(470, 520), nx = R(290, 330), ny = R(385, 415), r = ridge([[-40, R(430, 500), R(130, 170)], [220, R(480, 520), R(160, 190)], [460, R(470, 540), R(140, 180)], [640, 480, 140]], R(125, 150));
      return { base: 'hard', h: (x, y) => 18 + bench(r(x, y), 58, 88) + 6 * noise(x / 65, y / 65), truck: [R(40, 560), 30], paint: [['thick', poly([[x0, ny], [nx, ny], [nx, y0], [x1, y0], [x1 - 8, y1], [x0 + 6, y1]])], ['pines', oval(R(500, 545), R(330, 400), R(36, 48), R(44, 60), R(-10, 10))], ['thick', oval(R(80, 120), R(290, 360), R(40, 56), R(24, 34), R(-15, 15))], ['oak', oval(R(380, 470), R(130, 190), R(66, 96), R(34, 46), R(-8, 8))], ['oak', oval(R(100, 170), R(150, 210), R(44, 62), R(32, 42))], ['lane', line([[nx, 20], [nx + R(-20, 20), y0]], 6)], ...(R.yes(.6) ? [['green', oval(R(200, 260), R(90, 130), R(36, 50), R(24, 32))]] : []), roadS] }; } }
  ];
  const atan = a => Math.atan2(a[1][1] - a[0][1], a[1][0] - a[0][0]) * 180 / PI;
  // one map from a recipe number and a seed; it may be mirrored or turned a quarter
  function make(kind, seed, more) {
    const K = KINDS[kind % KINDS.length], R = dice(seed * 101 + kind * 7919 + 3), g = K.f(R), t = floor(R(0, 8)), back = (x, y) => { if (t & 4) [x, y] = [y, x]; return [t & 1 ? SIZE - x : x, t & 2 ? SIZE - y : y]; }, out = ([x, y]) => { if (t & 1) x = SIZE - x; if (t & 2) y = SIZE - y; return t & 4 ? [y, x] : [x, y]; }, turn = f => (x, y) => { const p = back(x, y); return f(p[0], p[1]); };
    const M = { name: K.k, kind: kind % KINDS.length, seed, group: K.g, place: K.place, climate: K.climate, season: K.s[1], time: 'pm', wind: 'NW', mph: 8, winds: DIRS, seasons: K.s, tip: K.tip, base: g.base, h: turn(g.h), paint: g.paint.map(([k, f]) => [k, turn(f)]), truck: out(g.truck), ...(g.houses ? { homes: g.houses.map(out) } : {}), ...more };
    if (M.own) { const o = M.own; M.truck = [clamp(M.truck[0], o[0] + 4, o[2] - 4), clamp(M.truck[1], o[1] + 4, o[3] - 4)]; if (M.homes) M.houses = [[-999, -999], ...M.homes]; }
    return M;
  }
  const PICKED = [[0, 12, "Hemlock ridge"], [0, 14, "Stone wall ridge"], [0, 15, "Hogback", 20, [150, 110, 537, 360]], [1, 12, "Turkey points"], [1, 13, "Four hollows"], [1, 16, "Bear hollow"], [2, 18, "Windy gap"], [2, 12, "Church gap"], [2, 19, "The notch"], [3, 10, "Miller place"], [3, 17, "Section line farm", 40, [170, 110, 575, 588]], [3, 11, "Crooked creek", 10, [70, 190, 358, 358]], [4, 14, "Cottonwood bend"], [4, 17, "Willow bottoms"], [4, 12, "Sandbar", 40, [130, 10, 532, 491]], [5, 11, "Black gum swamp"], [5, 16, "Cypress heads"], [5, 18, "Moccasin bay"], [6, 18, "Paper company 12"], [6, 13, "Loblolly block", 40, [10, 110, 524, 487]], [6, 11, "Red clay lease"], [7, 12, "Shelterbelt"], [7, 14, "Badger draw"], [7, 10, "Prairie quarter"], [8, 13, "Senderos"], [8, 15, "Mesquite flat"], [8, 19, "Prickly pear draw"], [9, 13, "Cul-de-sac"], [9, 14, "Greenbelt", 5, [110, 230, 250, 402]], [9, 10, "Old golf course", 3, [370, 230, 500, 342]], [10, 18, "Loon lakes"], [10, 13, "Beaver ponds", 15, [270, 230, 519, 522]], [10, 11, "The narrows"], [11, 18, "Cider hill"], [11, 14, "Macintosh lane", 10, [230, 110, 473, 309]], [11, 11, "Hedgerow farm", 40, [10, 10, 386, 525]], [12, 14, "Balsam knob"], [12, 12, "High bench"], [12, 13, "Laurel hell"], [13, 16, "Power line cut"], [13, 19, "Pipeline", 20, [70, 10, 302, 427]], [13, 17, "High wires"], [14, 19, "Cattail slough"], [14, 14, "Heron marsh", 30, [30, 90, 353, 540]], [14, 17, "Muskrat flats"], [15, 12, "Ten-year cut"], [15, 11, "Skidder road"], [15, 16, "Slash pile", 40, [50, 10, 390, 570]]];
  for (const [kind, seed, name, acres, own] of PICKED) MAPS.push(make(kind, seed, { name, ...(acres ? { acres, own } : {}) }));

  // ---- a day at random: wind, sky, temperature, what is on the ground and how hard he is hunted
  function roll(m, rnd = Math.random) {
    const M = mapOf(m), of = a => a[floor(rnd() * a.length)], R = (a, b) => a + rnd() * (b - a), yes = p => rnd() < p, c = M.climate || 'mid';
    const d = { season: of(M.seasons), time: of(['am', 'pm']), wind: of(DIRS) }; const u = rnd(); d.mph = round(u < .2 ? R(2, 5) : u < .66 ? R(6, 12) : u < .88 ? R(13, 18) : R(19, 25));
    d.dt = clamp(round((rnd() + rnd() + rnd() - 1.5) * 24), -28, 28); d.temp = normal(M, d) + d.dt; const w = rnd(); d.sky = w < .34 ? 'clear' : w < .6 ? 'cloud' : w < .78 ? 'rain' : w < .84 ? 'storm' : w < .93 ? 'snow' : 'fog';
    if (d.sky === 'fog') d.mph = min(d.mph, 5); if (d.sky === 'storm') d.mph = max(d.mph, 12); if ((d.sky === 'rain' || d.sky === 'storm') && d.temp < 35) d.sky = 'snow'; else if (d.sky === 'snow' && d.temp > 34) d.sky = 'rain';
    const cold = c === 'north' ? .62 : c === 'mid' ? .34 : 0; if (d.season === 3 && yes(cold)) d.snow = round(R(2, 16)); else if (d.season === 2 && c === 'north' && yes(.22)) d.snow = round(R(1, 7)); if (d.sky === 'snow') d.snow = max(d.snow || 0, round(R(1, 4))); if (d.snow && d.temp > 36) { d.dt += 34 - d.temp; d.temp = 34; } if (d.snow && (d.sky === 'rain' || d.sky === 'storm')) d.sky = d.temp < 35 ? 'snow' : 'cloud';
    if (d.mph >= 9 && yes(.35)) d.gust = 1; if (yes(.18)) d.shift = DIRS[(DIRS.indexOf(d.wind) + of([1, 2, 7, 6])) % 8]; d.acorn = of([0, 1, 1, 1, 2]); d.press = of([0, 1, 1, 2]); if (d.season > 0 && M.paint.some(p => p[0] === 'corn') && yes(d.season === 3 ? .55 : .35)) d.corn = 'cut';
    return d;
  }
  const SKY = { clear: 'Clear', cloud: 'Overcast', rain: 'Steady rain', storm: 'Heavy rain', snow: 'Snowing', fog: 'Fog' };
  // today's conditions in words: [short label, what it does to him or to you]
  function readDay(d, M) {
    const F = fx(d), r = [], has = t => M.paint.some(p => p[0] === t) || M.base === t, t = d.dt || 0;
    if (d.temp != null) r.push([`${d.temp}°F${abs(t) >= 8 ? `, ${abs(t)} ${t > 0 ? 'above' : 'below'} normal` : ''}`, t >= 12 ? 'He is in his winter coat. Look for shade, water and a short walk.' : t <= -12 ? 'He wants sun and shelter from the wind, and food with energy in it, like corn.' : 'About normal, so it changes little.']);
    r.push([`${d.wind} wind, ${d.mph} mph${d.gust ? ', gusting' : ''}`, d.mph >= 16 ? 'Collared bucks moved more on windy days, not less. He beds lower on the sheltered side. Your scent runs in a straight line, and he cannot hear you well.' : d.mph <= 5 ? 'So light that rising and sinking air takes over. Expect your scent to slide with the hill.' : d.gust ? 'Gusts swing your scent from side to side. Leave extra room.' : 'Steady enough to plan around.']);
    if (d.shift) r.push([`Turning ${d.shift} while you sit`, `Your stand has to work on both winds, ${d.wind} and ${d.shift}.`]);
    if (d.sky && d.sky !== 'clear') r.push([SKY[d.sky], { cloud: 'Changes little by itself.', rain: 'Collared bucks covered less ground on rainy days, so think short trips. Rain covers your noise and washes away blood.', storm: 'He stays tight and does not go far. Quiet going for you, but a blood trail will not last.', snow: d.snow > 6 ? 'Piling up. Evergreens keep some of it off him.' : 'Fresh tracks are the best sign you will get.', fog: 'Hardly any wind, so rising and sinking air decides where your scent goes.' }[d.sky]]);
    if (d.snow) r.push([`${d.snow} in. of snow on the ground`, d.snow >= 6 ? 'Deep snow buries acorns and grass. He shifts toward evergreens and food that stands above it.' : d.temp <= 25 ? 'Cold and crunchy. He can hear you coming from farther off.' : 'Not enough to change much, but you can read his tracks.']);
    if (d.acorn != null && d.acorn !== 1 && has('oak') && d.season !== 2) r.push([d.acorn ? 'Heavy acorn crop' : 'Acorns failed', d.acorn ? 'Food is on the ground all through the oaks.' : 'The oaks are empty, so he has to eat somewhere else.']);
    if (d.corn === 'cut') r.push(['Corn is picked', 'That cover is gone. It is an open field now.']); else if (has('corn') && d.season > 0) r.push(['Corn still standing', 'Food and cover in one.']);
    if (d.press != null && d.press !== 1) r.push(d.press ? ['Hunted hard', 'He sticks to thick, quiet places and will not risk open ground in daylight.'] : ['Hardly hunted', 'He is relaxed, but not stupid.']);
    return r;
  }


  // ---- a thousand acres: 2,200 yards on a side. The puzzle starts on the whole block, then moves to one 75-acre piece of it.
  function BIG() {
    const s = 2200 / SIZE, H0 = top(ridge([[-100, 1500, 330], [600, 1660, 380], [1200, 1460, 290], [1700, 1660, 360], [2300, 1500, 320]], 250), ridge([[610, 1640, 365], [560, 1220, 260], [470, 820, 110]], 125), ridge([[1230, 1460, 285], [1350, 1080, 235], [1500, 720, 100]], 135), ridge([[1740, 1640, 355], [1850, 1260, 235], [1960, 880, 90]], 125), ridge([[150, 330, 90], [700, 240, 140], [1060, 330, 70]], 160));
    const H = (x, y) => 50 + H0(x, y) + 9 * noise(x / 90, y / 90) + 14 * noise(x / 300, y / 300);
    const P = [['pine', oval(260, 1130, 210, 230)], ['pine', oval(2000, 480, 180, 160)], ['oak', oval(860, 860, 200, 80, -6)], ['oak', oval(1690, 640, 170, 80, 10)], ['oak', oval(300, 760, 130, 60)], ['oak', oval(1100, 1960, 260, 80)], ['thick', poly([[1390, 1230], [1590, 1240], [1610, 930], [1430, 900]])], ['thick', oval(640, 1190, 62, 125, 6)], ['thick', oval(1945, 1160, 60, 140, 8)], ['thick', oval(450, 560, 100, 48, -8)], ['thick', oval(1150, 1330, 60, 70)], ['swamp', oval(1060, 590, 180, 110, 5)], ['cedar', oval(1080, 610, 50, 32)], ['cedar', oval(950, 560, 34, 28)], ['green', oval(1230, 800, 52, 38, 10)], ['green', oval(700, 420, 46, 34)], ['green', oval(1800, 860, 46, 34, -8)], ['lane', line([[0, 1420], [900, 1040], [2200, 760]], 16)], ['lane', line([[1100, 80], [1290, 420], [1300, 760]], 6)], ['water', line([[0, 690], [430, 660], [880, 500], [1240, 520], [1650, 300], [2200, 240]], 7)], ['ford', oval(640, 588, 22, 22)], ['ford', oval(1450, 405, 22, 22)], ['road', line([[0, 60], [2200, 60]], 9)]];
    return { name: 'Big timber', place: 'Big woods', acres: 1000, season: 1, time: 'pm', wind: 'W', mph: 8, truck: [300, 18], winds: ['W', 'NW', 'SW', 'E'], seasons: [1, 0, 3], base: 'hard', up: 1.7 / s, every: 40,
      tip: 'You cannot hunt it all. Pick the 75 acres with the best mix of thick cover, food and shape, far enough in that other hunters do not bother.',
      h: (x, y) => H(x * s, y * s), paint: P.map(([k, f]) => [k, (x, y) => f(x * s, y * s)]), big: { s, H, P, gates: [[1100, 66], [230, 66], [1960, 66]] } };
  }
  const extra = [], fresh = {}; const mapOf = m => m < 100 ? MAPS[m] : m < 1000 ? extra[m - 100] : fresh[m] || (fresh[m] = make(m % 100, floor(m / 100)));      // 1000 and up: ground made on the spot from a number
  // cut a 600-yard piece out of the big block, corner at (ox, oy) in real yards
  function piece(m, ox, oy) {
    ox = clamp(round(ox / 20) * 20, 0, 1600); oy = clamp(round(oy / 20) * 20, 0, 1600); const i = extra.findIndex(e => e.sub.ox === ox && e.sub.oy === oy); if (i >= 0) return 100 + i;
    const M = MAPS[m], b = M.big, g = b.gates.map(q => [clamp(q[0] - ox, 6, 594), clamp(q[1] - oy, 6, 594), hypot(q[0] - ox - 300, q[1] - oy - 300)]).sort((a, c) => a[2] - c[2])[0]; let low = 1e9; for (let y = 0; y <= 600; y += 40) for (let x = 0; x <= 600; x += 40) low = min(low, b.H(x + ox, y + oy)); low = floor(low / 10) * 10 - 20;
    extra.push({ name: M.name, place: M.place, season: M.season, time: M.time, wind: M.wind, mph: M.mph, winds: M.winds, seasons: M.seasons, climate: M.climate, truck: [g[0], g[1]], base: M.base, tip: 'This is the piece you walked in to. Now find where he lies down.', walk: true, sub: { of: m, ox, oy }, h: (x, y) => b.H(x + ox, y + oy) - low, paint: b.P.map(([k, f]) => [k, (x, y) => f(x + ox, y + oy)]) });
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
  function land(m, picked) {
    const key = m + (picked ? 'c' : ''); if (cache[key]) return cache[key]; const M = mapOf(m), nz = M.kind != null ? (M.seed * 13 + M.kind) % 97 : m > 99 ? m % 97 : m, h = new Float32Array(CELLS), c = new Array(CELLS);
    const cover = (x, y) => { let t = M.base; const w = 7 * noise(x / 26 + nz, y / 26) + 3 * noise(x / 9, y / 9 + nz); for (const [k, f] of M.paint) { const straight = k === 'road' || k === 'water' || k === 'ford' || k === 'lane'; if (f(x, y) + (straight ? 0 : COVER[k].open || k === 'corn' || k === 'apple' || k === 'pines' ? w * .3 : w) < 0) t = k; } return picked && t === 'corn' ? 'cut' : t; };
    for (let k = 0; k < CELLS; k++) { h[k] = M.h(X(k), Y(k)); c[k] = cover(X(k), Y(k)); }
    const gx = new Float32Array(CELLS), gy = new Float32Array(CELLS), slope = new Float32Array(CELLS);
    const H = (i, j) => h[id(clamp(i, 0, N - 1), clamp(j, 0, N - 1))];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = id(i, j); gx[k] = (H(i + 2, j) - H(i - 2, j)) / (4 * STEP * 3); gy[k] = (H(i, j + 2) - H(i, j - 2)) / (4 * STEP * 3); slope[k] = hypot(gx[k], gy[k]); }
    const avg = (src, r) => { const o = new Float32Array(CELLS), R = round(r / STEP); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0, n = 0; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) if (a * a + b * b <= R * R && i + a >= 0 && j + b >= 0 && i + a < N && j + b < N) { s += src[id(i + a, j + b)]; n++; } o[id(i, j)] = s / n; } return o; };
    const rel = new Float32Array(CELLS), relief = new Float32Array(CELLS);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let lo = 1e9, hi = -1e9; for (let b = -24; b <= 24; b += 3) for (let a = -24; a <= 24; a += 3) if (a * a + b * b <= 576) { const v = H(i + a, j + b); lo = min(lo, v); hi = max(hi, v); } const k = id(i, j); relief[k] = hi - lo; rel[k] = (h[k] - lo) / max(hi - lo, 1); }
    const thick = avg(c.map(t => COVER[t].thick), 14), con = avg(c.map(t => t === 'cedar' ? 1 : t === 'pine' ? .75 : t === 'pines' ? .9 : 0), 14), wetland = avg(c.map(t => t === 'swamp' ? 1 : 0), 55);
    // straight-line distance to the nearest cell of some kind
    const dist = test => { const d = new Float32Array(CELLS).fill(1e6); for (let k = 0; k < CELLS; k++) if (test(c[k])) d[k] = 0; for (let p = 0; p < 2; p++) for (let q = 0; q < CELLS; q++) { const k = p ? CELLS - 1 - q : q, i = k % N, j = floor(k / N), s = p ? 1 : -1; const t = (a, b, w) => { if (i + a >= 0 && i + a < N && j + b >= 0 && j + b < N) d[k] = min(d[k], d[id(i + a, j + b)] + w); }; t(s, 0, 5); t(0, s, 5); t(s, s, 7.07); t(-s, s, 7.07); } return d; };
    const dMan = dist(t => COVER[t].man), dOpen = dist(t => COVER[t].open && t !== 'water'), dHide = dist(t => COVER[t].thick >= .3), dThick = dist(t => COVER[t].thick >= .58), dWater = dist(t => t === 'water'), dTree = dist(t => t === 'hard' || t === 'oak' || t === 'pine' || t === 'cedar');
    for (let k = 0; k < CELLS; k++) dMan[k] = min(dMan[k], hypot(X(k) - M.truck[0], Y(k) - M.truck[1]));
    return cache[key] = { M, m, key, h, c, gx, gy, slope, rel, relief, thick, con, wet: wetland, dMan, dOpen, dHide, dThick, dWater, dTree, cover, avg };
  }
  const heightAt = (L, x, y) => { const u = clamp(x / STEP, 0, N - 1.001), v = clamp(y / STEP, 0, N - 1.001), i = floor(u), j = floor(v), a = u - i, b = v - j; return mix(mix(L.h[id(i, j)], L.h[id(i + 1, j)], a), mix(L.h[id(i, j + 1)], L.h[id(i + 1, j + 1)], a), b); };

  // ---- where he beds ----
  function bedParts(L, k, day) {
    const [wx, wy] = blowTo(day.wind), x = X(k), y = Y(k), s = L.slope[k], g = COVER[L.c[k]], F = day.F || (day.F = fx(day));
    const down = s > 1e-4 ? (-L.gx[k] * wx - L.gy[k] * wy) / s : 0, hilly = ss(.05, .16, s);
    const back = L.thick[at(x - wx * 22, y - wy * 22)], front = L.thick[at(x + wx * 38, y + wy * 38)], edge = back * (1 - front * .85);
    const wind = mix(.35 + .65 * edge, .5 + .5 * down, hilly);
    const rough = ss(14, 34, L.relief[k]), high = mix(.55, clamp(1 - abs(L.rel[k] - .68 + .22 * F.windy) / .62, 0, 1), rough);
    const nx = s > 1e-4 ? -L.gy[k] / s : 0, ny = s > 1e-4 ? L.gx[k] / s : 0, side = (L.h[at(x + nx * 45, y + ny * 45)] + L.h[at(x - nx * 45, y - ny * 45)]) / 2, point = clamp((L.h[k] - side) / 14, 0, 1) * rough;
    const quiet = ss(50, 210, L.dMan[k]), south = s > 1e-4 ? L.gy[k] / s * hilly : 0, want = clamp((day.season === 3 ? 1 : day.season === 0 ? -1 : 0) + F.cold - F.hot * 1.5, -1, 1), sun = .5 + .5 * want * south;
    return { F, con: L.con[k], want, thick: max(L.thick[k], F.snow * L.con[k] * .8), wind, high, point, quiet, sun, moat: ss(.25, .6, L.wet[k]), wet: g.wet || 0, down, hilly, rough, edge, south };
  }
  function bedMap(L, day) {
    const o = new Float32Array(CELLS);
    for (let k = 0; k < CELLS; k++) { const i = k % N, j = floor(k / N), p = bedParts(L, k, day); if (p.wet || L.c[k] === 'corn' && day.season > 1 || i < 5 || j < 5 || i > N - 6 || j > N - 6) continue; const F = p.F, q = .32 * p.thick + (.26 + .08 * F.windy) * p.wind + .19 * p.high + .07 * p.point + (.15 + .1 * F.hard) * p.quiet + (.04 + .12 * max(F.cold, F.hot)) * p.sun + (.12 + .06 * F.hard) * p.moat + (.2 * F.snow + .06 * F.rain) * p.con + .07 * F.hot * ss(120, 30, L.dWater[k]); o[k] = q * (.2 + .8 * ss(.3, .8, p.thick) ** (1 + F.hard * .6)) * (.45 + .55 * p.quiet ** (1 + F.hard * .7)); }
    return L.avg(o, 8);
  }
  // ---- where he feeds, or in the rut, where he goes to check does ----
  function foodMap(L, day, bed) {
    const o = new Float32Array(CELLS), bx = X(bed), by = Y(bed), F = fx(day), P = {}; for (const t in COVER) P[t] = pull(t, day, F);
    if (day.season === 2) {
      const f = L.avg(L.c.map(t => P[t]), 110), [wx, wy] = blowTo(day.wind); let bestK = 0, bv = 0; const doe = new Float32Array(CELLS);
      for (let k = 0; k < CELLS; k++) { const d = hypot(X(k) - bx, Y(k) - by); if (COVER[L.c[k]].wet) continue; doe[k] = ss(.5, .85, L.thick[k]) * (.3 + f[k]) * (.4 + .6 * ss(40, 140, L.dMan[k])) * ss(130, 210, d); if (doe[k] > bv) { bv = doe[k]; bestK = k; } }
      const inside = new Uint8Array(CELLS), st = [bestK]; inside[bestK] = 1; while (st.length) { const k = st.pop(), i = k % N, j = floor(k / N); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = id(i + a, j + b); if (i + a >= 0 && j + b >= 0 && i + a < N && j + b < N && !inside[q] && L.thick[q] > .62 && doe[q] > .02) { inside[q] = 1; st.push(q); } } }
      for (let k = 0; k < CELLS; k++) { if (inside[k] || COVER[L.c[k]].wet) continue; let hit = 0; for (let r = 10; r <= 60; r += 5) if (inside[at(X(k) - wx * r, Y(k) - wy * r)]) { hit = 1 - max(0, r - 30) / 60; break; } o[k] = hit * (COVER[L.c[k]].open ? .55 : 1); }
      L.doe = inside; return L.avg(o, 9);
    }
    L.doe = null;
    for (let k = 0; k < CELLS; k++) { const d = hypot(X(k) - bx, Y(k) - by), f = P[L.c[k]], far = 1 + .9 * F.rain + .4 * F.hot + .5 * F.hard - .5 * F.windy * (1 - F.rain); o[k] = f * (.5 + .5 * (1 - ss(12, 62, L.dHide[k]))) ** (1 + F.hard) * (.35 + .65 * ss(30, 130, L.dMan[k])) ** (1 + .5 * F.hard) * (.35 + .65 * ss(50, 130, d)) * max(.08, 1 - far * (.22 * ss(110, 330, d) + .3 * ss(330, 560, d))); }
    return L.avg(o, 12);
  }
  // ---- how he walks between them ----
  function walkCost(L, day) {
    const o = new Float32Array(CELLS), [wx, wy] = blowTo(day.wind), F = fx(day);
    for (let k = 0; k < CELLS; k++) {
      const t = COVER[L.c[k]]; let v = t.cost * (t.open && !t.wet ? 1 + .45 * F.hard : 1) * (1 - .18 * F.snow * L.con[k]); const i = k % N, j = floor(k / N);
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
    const o = new Float32Array(CELLS), wild = day.gust ? 1.75 : 1; let seed = 11; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647, g = () => (r() + r() + r() - 1.5) * 1.15;
    for (let q = 0; q < n; q++) { let a = x + g() * 2, b = y + g() * 2, drift = g() * .17 * wild, last = -1, t = 0; for (; t < 260; t++) { const [u, v] = airAt(L, day, a, b), s = hypot(u, v) || .1, dt = 4 / max(s, .5); drift = drift * .93 + g() * .075 * wild; a += (u - v * drift) * dt; b += (v + u * drift) * dt; if (a < 0 || b < 0 || a > SIZE || b > SIZE || hypot(a - x, b - y) > 290) break; const k = at(a, b); if (k !== last) o[k] += 1; last = k; } }
    for (let k = 0; k < CELLS; k++) o[k] /= n; return L.avg(o, 7);
  }
  const SMELL = .02, BOW = 25;
  const smellAt = blind => blind ? SMELL * .65 : SMELL;                     // on the ground your scent stays at nose height, so he picks it up sooner

  // the wind now, and if it is due to turn, the wind later too: his nose gets both
  function scentAll(L, day, x, y, n) { const a = scent(L, day, x, y, n); if (!day.shift) return a; const b = scent(L, { ...day, wind: day.shift }, x, y, n); for (let k = 0; k < CELLS; k++) a[k] = max(a[k], b[k]); return a; }
  const look = (m, day) => ({ L: land(m), day });
  // ---- one full puzzle ----
  function solve(m, day) {
    const L = land(m, day && day.corn === 'cut'), M = L.M; day = { ...(day || { season: M.season, time: M.time, wind: M.wind, mph: M.mph }), F: null };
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
    const { L, path } = S, k = at(x, y), t = COVER[L.c[k]], air = scentAll(L, S.day, x, y, quick ? 110 : 320), out = { x, y, air, blind, bump: bumpAt(S.day) }, smell = smellAt(blind);
    const own = L.M.own, mine = p => inside(own, p[0], p[1]); let near = 1e9, ni = 0; path.forEach((p, i) => { const d = hypot(p[0] - x, p[1] - y); if (d < near) { near = d; ni = i; } });
    out.near = near; out.ni = ni; out.toBed = hypot(S.bed[0] - x, S.bed[1] - y);
    let shot = path.findIndex(p => hypot(p[0] - x, p[1] - y) <= BOW && mine(p)); if (shot >= 0) { let best = shot; for (let i = shot; i < path.length && hypot(path[i][0] - x, path[i][1] - y) <= BOW + 1; i++) if (mine(path[i]) && hypot(path[i][0] - x, path[i][1] - y) < hypot(path[best][0] - x, path[best][1] - y)) best = i; shot = best; }
    let bust = -1; for (let i = 0; i < path.length; i++) if (air[at(...path[i])] > smell && hypot(path[i][0] - x, path[i][1] - y) > 7) { bust = i; break; }
    out.shot = shot; out.bust = bust; const start = S.day.time === 'am' ? -1 : 0;
    out.cover = t.open && L.dHide[k] > 14 || t.wet && L.c[k] !== 'ford';
    if (!inside(own, x, y)) out.end = 'offland';
    else if (t.man || L.c[k] === 'water') out.end = 'nogo';
    else if (!blind && L.dTree[k] > 10) out.end = 'notree';
    else if (out.toBed < out.bump) out.end = 'bumped';
    else if (S.day.time === 'pm' && (S.day.shift ? scent(L, S.day, x, y, quick ? 110 : 320) : air)[at(...S.bed)] > smell) out.end = 'bedwind';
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
    if (p.want > .4 && abs(p.south) > .35) r.push(p.south > 0 ? ['good', 'South-facing', 'The sun warms this side on a cold day.'] : ['ok', 'North-facing', 'Cold shade on a day like this.']);
    if (p.want < -.4 && abs(p.south) > .35) r.push(p.south < 0 ? ['good', 'North-facing shade', 'Cooler on a warm day.'] : ['ok', 'South-facing', 'Too warm in the sun today.']);
    if (p.F.snow > .4) r.push(p.con > .4 ? ['good', 'Evergreens overhead', 'The branches catch the snow, so it is shallower under them.'] : ['ok', 'Snow is deep here', 'He would rather be under evergreens, if there are any close by.']);
    if (p.F.windy > .5 && p.rough > .5) r.push(L.rel[k] < .7 ? ['good', 'Down out of the gale', 'Lower on the hill than on a calm day.'] : ['ok', 'Exposed today', 'In this much wind he drops farther down the sheltered side.']);
    if (p.F.hot > .5 && L.dWater[k] < 70) r.push(['good', 'Water close by', 'Worth having on a hot day.']);
    if (p.F.hard && p.quiet > .8 && p.thick > .7) r.push(['good', 'Where hunters do not go', 'He has been pushed around, so quiet and thick beat everything else.']);
    return r;
  }
  function whyFood(S, x, y) {
    const { L, day } = S, k = at(x, y), t = L.c[k], c = COVER[t], F = fx(day), f = pull(t, day, F), r = [], d = hypot(x - S.bed[0], y - S.bed[1]);
    if (day.season === 2) { const v = near(S.foods, x, y) / S.foods[at(...S.food)]; if (L.doe && L.doe[k]) r.push(['ok', 'Inside the doe bedding', 'Right thicket. He would rather smell it from the edge than walk through it.']); else if (v > .5) r.push(['good', 'Downwind edge of doe bedding', `The ${WORD[day.wind]} wind blows through the thicket to him. One pass and he knows if a doe is ready.`]); else r.push(['bad', f > .5 ? 'Food, but no does bedded' : 'No does here', 'In the rut he looks for does first. They bed in thick cover close to food.']); }
    else {
      const NOTE = { apple: ['Apples are dropping. Sweet and easy.', 'Fallen apples, gone as fast as they drop.', '', 'A few frozen apples and some twigs.'], wheat: ['Just coming up.', 'Tender green shoots.', '', 'Green all winter when little else is.'], garden: ['Hostas and shrubs get nibbled.', 'Shrubs and garden plants, watered and easy to reach.', '', 'Evergreen shrubs by the houses are a winter salad bar.'], oak: ['White oak acorns are falling, but the green fields are still easy.', 'White oak acorns are down. Sweet, high in energy and eaten first.', '', 'Most acorns are gone by January.'], beans: ['Green soybean leaves are the best thing on the farm in September.', 'The leaves have dried up. Pods get eaten later.', '', 'Leftover pods are high in energy when it is cold.'], corn: ['Corn is still green and milky. Not the main draw yet.', 'Ripe corn, and he can eat without leaving cover.', '', 'Standing corn in January is food and cover in one.'], green: ['Tender young growth.', 'Tender and green while the woods turn brown.', '', 'Nearly the last green food left in winter.'], cut: ['Some waste grain on the ground.', 'Spilled grain on the ground.', '', 'Mostly picked over by now.'], thick: ['Some twigs and leaves to nibble.', 'Some browse, more of a snack.', '', 'Twigs and buds keep him going in winter.'], brush: ['Browse, always there.', 'Browse, always there.', '', 'Browse, always there.'] };
      r.push([f > .65 ? 'good' : f > .3 ? 'ok' : 'bad', c.n, (t === 'oak' && day.acorn === 0 ? 'The acorns failed this year. Hardly anything on the ground.' : t === 'oak' && F.snow > .4 ? 'Whatever acorns are left are under the snow.' : F.snow > .4 && (t === 'green' || t === 'wheat') ? 'He has to dig through snow for it.' : F.snow > .4 && (t === 'thick' || t === 'cedar') ? 'Twigs and buds stand above the snow.' : F.snow > .4 && t === 'corn' ? 'Standing ears above the snow. Hard to beat.' : NOTE[t] && NOTE[t][day.season]) || (f > .3 ? 'Some food here.' : `Little to eat here in ${MONTH[day.season]}.`)]);
      r.push(L.dHide[k] < 30 ? ['good', 'Close to cover', 'He can step back out of sight in a few jumps.'] : ['ok', 'Far from cover', 'Big bucks feed the middle after dark. In daylight they hug the edge.']);
      r.push(d < 60 ? ['ok', 'On top of his bed', 'He gets up and walks before he eats for real.'] : d < 380 ? ['good', 'Short walk from bed', 'Close enough to reach before dark.'] : ['ok', 'Long walk from bed', 'He would likely get here after dark.']);
    }
    if (day.season !== 2 && F.rain && d > 260) r.push(['ok', 'A long way in the rain', 'Collared bucks covered less ground on rainy days.']); if (day.season !== 2 && F.hard && L.dHide[k] > 30) r.push(['bad', 'He knows he is hunted', 'Too far from cover for him to risk in daylight.']);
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

  return { SITS: [], make, KINDS, fx, pull, wet, normal, roll, readDay, bumpAt, scentAll, mapOf, map: mapOf, piece, look, areaMap, areaParts, gradeArea, whyArea, inside, SIZE, STEP, N, CELLS, MAPS, COVER, SEASON, MONTH, DIRS, WORD, SMELL, BOW, X, Y, at, clamp, ss, mix, noise, hash, blowTo, land, heightAt, solve, sit, bestSit, scent, airAt, spaced, soften, gradeBed, gradeFood, gradePath, whyBed, whyFood, whyPath, sign, pathCost };
})();
if (typeof module !== 'undefined') module.exports = Woods;
