// Whitetail buck anatomy as signed distance fields.
// Units are centimetres. +x = toward the nose, +y = up, +z = the deer's RIGHT side. Ground is y = 0.
// The same fields are used to build the 3D meshes and to work out what an arrow passes through,
// so what you see is exactly what gets scored.
const Anatomy = (() => {
  const { sqrt, abs, max, min, pow, hypot, sin, cos, PI } = Math;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
  const smax = (a, b, k) => -smin(-a, -b, k);

  // ---- primitives ----
  // tapered capsule from a (radius ra) to b (radius rb)
  function cone(px, py, pz, a, b, ra, rb) {
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
    const qx = px - a[0], qy = py - a[1], qz = pz - a[2];
    const t = clamp((qx * bx + qy * by + qz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
    const dx = qx - bx * t, dy = qy - by * t, dz = qz - bz * t;
    return sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t);
  }
  // ellipsoid, optionally tilted in the side-view plane by ang radians
  function ell(px, py, pz, c, r, ang = 0) {
    let x = px - c[0], y = py - c[1]; const z = pz - c[2];
    if (ang) { const s = sin(ang), k = cos(ang); [x, y] = [x * k + y * s, -x * s + y * k]; }
    const a = x / r[0], b = y / r[1], d = z / r[2];
    const k0 = sqrt(a * a + b * b + d * d);
    if (k0 < 1e-4) return -min(r[0], r[1], r[2]);
    const e = a / r[0], f = b / r[1], g = d / r[2];
    return k0 * (k0 - 1) / sqrt(e * e + f * f + g * g);
  }
  function chain(px, py, pz, pts, side = 1) {           // pts: [x,y,z,r]
    let d = 1e9;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const v = cone(px, py, pz * side, a, b, a[3], b[3]);
      if (v < d) d = v;
    }
    return d;
  }
  // smooth table through stations [x, ...values]
  function table(st) {
    st = [...st].sort((a, b) => a[0] - b[0]);
    const x0 = st[0][0], x1 = st[st.length - 1][0], step = .25, n = Math.ceil((x1 - x0) / step) + 1, m = st[0].length - 1;
    const T = new Float32Array(n * m);
    for (let i = 0; i < n; i++) {
      const x = min(x0 + i * step, x1);
      let k = 0; while (k < st.length - 2 && x > st[k + 1][0]) k++;
      const p1 = st[k], p2 = st[k + 1], p0 = st[max(k - 1, 0)], p3 = st[min(k + 2, st.length - 1)];
      const h = p2[0] - p1[0], t = (x - p1[0]) / h;
      for (let j = 1; j <= m; j++) {
        const m1 = p2[0] === p0[0] ? 0 : (p2[j] - p0[j]) / (p2[0] - p0[0]) * h, m2 = p3[0] === p1[0] ? 0 : (p3[j] - p1[j]) / (p3[0] - p1[0]) * h;
        const t2 = t * t, t3 = t2 * t;
        T[i * m + j - 1] = (2 * t3 - 3 * t2 + 1) * p1[j] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[j] + (t3 - t2) * m2;
      }
    }
    return { x0, x1, get(x, j) { const u = clamp((x - x0) / step, 0, n - 1.001), i = u | 0, f = u - i; return T[i * m + j] * (1 - f) + T[min(i + 1, n - 1) * m + j] * f; } };
  }
  // egg-section loft: stations [x, top, bottom, widest height, half width]
  function loft(tab, px, py, pz) {
    const x = clamp(px, tab.x0, tab.x1), top = tab.get(x, 0), bot = tab.get(x, 1), cy = tab.get(x, 2), hw = max(tab.get(x, 3), .4);
    const ry = max(py > cy ? top - cy : cy - bot, .4), a = (py - cy) / ry, b = pz / hw;
    const n = 2.2, f = pow(pow(abs(a), n) + pow(abs(b), n), 1 / n);
    const d = (f - 1) * min(ry, hw), ex = abs(px - x);
    return ex > 0 ? hypot(max(d, 0), ex) : d;
  }

  // ---- outer body ----
  const torsoT = table([
    [-65, 85, 76, 81, 2], [-62, 90, 70, 80, 7.5], [-55, 94, 63, 79, 13], [-44, 95.8, 58.5, 77, 15.8], [-30, 94, 58.4, 75.5, 14.8],
    [-15, 92.6, 54, 72, 16.6], [0, 92.4, 50.6, 70, 17.6], [14, 94, 48.8, 68.5, 16.8], [25, 96.6, 49, 68.5, 14.8], [34, 95.6, 50.5, 69, 14.2],
    [43, 91, 54, 71, 12], [50, 85, 60, 72.5, 8.8], [55, 79, 67, 73, 3]]);
  const sq = (pz, s) => pz / s;
  function legs(px, py, pz) {
    let d = 1e9;
    for (const s of [1, -1]) {
      const z = pz * s; if (z < -4) continue;
      const f = s > 0 ? 1.6 : -2.2, h = s > 0 ? -2.6 : 3.2;                 // slight stagger so it stands naturally
      const F = (x, y) => x + f * clamp((58 - y) / 40, 0, 1), H = (x, y) => x + h * clamp((62 - y) / 40, 0, 1);
      // front
      let a = ell(px, py, z, [35, 75, 9], [10, 17, 6.4], .5);
      a = smin(a, cone(px, py, z, [43, 69.5, 8.6], [31, 60, 9.2], 7.2, 6.2), 4);
      a = smin(a, cone(px, py, z, [30.2, 59, 9.2], [F(31, 38), 37, 8.6], 5.5, 2.7), 4);
      a = smin(a, cone(px, py, z, [F(31.4, 35), 35, 8.5], [F(31.6, 31), 31.5, 8.5], 2.75, 2.5), 2);
      a = smin(a, cone(px, py, z, [F(31.2, 30), 30, 8.4], [F(31, 12), 12, 8.2], 1.95, 1.75), 1.6);
      a = smin(a, ell(px, py, z, [F(30.7, 10), 9.8, 8.2], [2.4, 2.5, 2.3]), 1.6);
      a = smin(a, cone(px, py, z, [F(31, 9), 9, 8.2], [F(33.4, 5), 5, 8.2], 1.9, 1.8), 1.2);
      for (const q of [-1, 1]) {
        a = smin(a, cone(px, py, z, [F(33.4, 3), 3.1, 8.2 + q * 1.05], [F(37, 1.3), 1.4, 8.2 + q * .75], 1.75, .8), .7);
        a = smin(a, cone(px, py, z, [F(29.2, 8), 7.6, 8.2 + q * 1.2], [F(28.6, 6), 6.2, 8.2 + q * 1.3], .75, .45), .5);
      }
      if (a < d) d = a;
      // hind
      let b = ell(px, py, z, [-47, 76, 8.2], [14, 18.5, 7.9], -.25);
      b = smin(b, cone(px, py, z, [-44, 72, 8.6], [-35, 63.5, 9.4], 9, 6), 5);
      b = smin(b, cone(px, py, z, [-39, 63, 9.4], [H(-55, 43), 43.5, 8.4], 7, 3.1), 6);
      b = smin(b, cone(px, py, z, [-52, 62, 8.8], [H(-60.3, 41), 41.5, 8.2], 4.2, 1.7), 4);
      b = smin(b, cone(px, py, z, [H(-57.6, 40), 40.5, 8.2], [H(-57.4, 35), 34.5, 8.2], 3, 2.5), 2.5);
      b = smin(b, cone(px, py, z, [H(-57.2, 33), 33, 8.1], [H(-55.4, 12), 12, 8], 2.15, 1.85), 1.8);
      b = smin(b, ell(px, py, z, [H(-55.4, 10), 9.9, 8], [2.5, 2.6, 2.35]), 1.6);
      b = smin(b, cone(px, py, z, [H(-55, 9), 9, 8], [H(-52.8, 5), 5, 8], 2, 1.85), 1.2);
      for (const q of [-1, 1]) {
        b = smin(b, cone(px, py, z, [H(-52.8, 3), 3.1, 8 + q * 1.05], [H(-49.2, 1.3), 1.4, 8 + q * .75], 1.75, .8), .7);
        b = smin(b, cone(px, py, z, [H(-57, 8), 7.7, 8 + q * 1.2], [H(-57.6, 6), 6.3, 8 + q * 1.3], .75, .45), .5);
      }
      if (b < d) d = b;
    }
    return d;
  }
  function neckHead(px, py, pz) {
    const z = pz / .74, az = abs(pz);
    let d = cone(px, py, z, [36, 80, 0], [51, 91.5, 0], 16, 13);
    d = smin(d, cone(px, py, z, [51, 91.5, 0], [63, 107, 0], 13, 9.8), 5);
    d = smin(d, cone(px, py, z, [63, 107, 0], [71, 117, 0], 9.8, 7.2), 4);
    d *= .82;
    const hz = pz / .86;
    let h = cone(px, py, hz, [75, 119.6, 0], [84, 117, 0], 6.1, 5);                    // cranium
    h = smin(h, cone(px, py, hz, [84, 117, 0], [98.5, 109.8, 0], 4.8, 3.05), 3.5);         // muzzle
    h = smin(h, cone(px, py, hz, [77, 113.6, 0], [95, 106.9, 0], 4.8, 2.3), 3);              // jaw
    h = smin(h, ell(px, py, az, [81, 115, 3.6], [6, 4.4, 2.4], -.4), 2.5);                 // cheek
    h = smin(h, ell(px, py, az, [82.3, 121.2, 3.9], [3.4, 1.7, 1.9], -.45), 1.6);          // brow
    h = smin(h, ell(px, py, pz, [100.2, 109.6, 0], [2.2, 2.2, 2.3]), 1.3);                 // nose pad
    h = smax(h, -ell(px, py, az, [101.8, 110.1, 1.5], [.95, .55, .6], -.5), .4);           // nostril
    h = smax(h, -ell(px, py, az, [84.2, 118.9, 5.9], [1.6, 1.2, 1.5], -.35), .6);         // eye socket
    h = smin(h, cone(px, py, az, [76.2, 124, 3], [75.8, 127.3, 3.6], 1.9, 1.6), 1.5);      // antler base
    return smin(d, h, 5);
  }
  const tail = (px, py, pz) => .62 * min(cone(px / 1, py, pz / 1.5, [-64, 88, 0], [-69, 78, 0], 2.2, 3.1), cone(px, py, pz / 1.5, [-69, 78, 0], [-69.5, 66, 0], 3.1, 1.3));
  function hide(px, py, pz) {
    let d = loft(torsoT, px, py, pz);
    if (px > 4) d = smin(d, neckHead(px, py, pz), 9);
    if (py < 100) d = smin(d, legs(px, py, pz), py < 45 ? 1.5 : 3.4);
    if (px < -50) d = smin(d, tail(px, py, pz), 2);
    return d;
  }

  // ---- skeleton guides ----
  const spinePts = [[-66, 86], [-58, 89.4], [-40, 90], [-20, 89.3], [0, 86.6], [12, 84], [24, 80.4], [34, 77], [43, 75.6], [49, 78.5], [56, 88], [63, 101], [69, 112], [73, 118]];
  const cageT = table([[45, 75, 67.5, 71.5, 2.4], [41, 76.8, 62.5, 70, 4.6], [34, 79.5, 55.4, 67.5, 8], [24, 83, 52, 67, 11.4], [12, 86.5, 51.4, 68, 13.6], [0, 89, 52.6, 69, 14.8], [-12, 90.6, 55, 71, 14.6], [-26, 91.5, 58.5, 74, 13.4]]);
  const cage = (x, y, z) => loft(cageT, x, y, z);
  const spineY = table(spinePts.filter(p => p[0] < 45).map(p => [p[0], p[1]]));
  // back edge of the lungs by height (the diaphragm), bulging forward in the middle
  const edgeT = table([[50, 18.5], [55, 15.5], [60, 11.8], [66, 6.5], [72, .5], [78, -5.5], [83, -10.5], [88, -14.5], [92, -17]]);
  const diaphragmX = (y, z) => edgeT.get(y, 0) + 5 * max(0, 1 - (z / 13) * (z / 13));

  // ---- organs ----
  const heartF = (x, y, z) => {
    let d = cone(x, y, z / .9, [28.2, 65, -.4], [22.6, 56.6, -1.4], 4.9, 2.5);
    return smin(d, ell(x, y, z, [30, 68.2, 0], [4.2, 3, 4.6], -.5), 2);
  };
  const lung = s => (x, y, z) => {
    const az = z * s; if (az < -2) return 4 - az;
    let d = smax(cage(x, y, z) + 1.1, diaphragmX(y, z) - x + .5, 2.2);
    d = smax(d, y - (spineY.get(clamp(x, -66, 44), 0) - 1.4 + az * .12), 2.5);
    d = smax(d, .7 - az, 1.6);
    d = smax(d, -(heartF(x, y, z) - .5), .8);
    return d;
  };
  const inAbdomen = (d, x, y, z, off = 3) => smax(smax(d, x - diaphragmX(y, z) + .5, 1.6), loft(torsoT, x, y, z) + off, 2);
  const SDF = {
    heart: heartF,
    lungR: lung(1), lungL: lung(-1),
    vessels: (x, y, z) => min(                                                   // aorta, vena cava, hub at the top of the heart
      chain(x, y, z, [[29, 69, -.6, 1.7], [27.5, 74, -.8, 1.5], [22, 76.4, -.9, 1.25], [12, 79.8, -.8, 1.15], [0, 82.4, -.8, 1.05], [-20, 85.2, -.7, .95], [-40, 86, -.6, .85]]),
      chain(x, y, z, [[41, 71, 1, .9], [31, 69.5, 1.6, 1.3], [24, 68, 1.8, 1.2], [13, 69, 1.8, 1.05]]),
      chain(x, y, z, [[13, 69, 1.8, 1], [2, 78, 2.6, .95], [-14, 84.6, 1.8, .95], [-40, 85.8, 1.6, .85]]),
      chain(x, y, z, [[25, 71.5, -3.6, 1], [27, 71.5, 0, 1.4], [25, 71.5, 3.6, 1]])),
    liver: (x, y, z) => {
      let d = ell(x, y, z, [3.5, 68.5, 6], [8.6, 12.2, 7.6], .5);
      d = smin(d, ell(x, y, z, [9, 64, -2.5], [4.6, 7.2, 6.2], .5), 3);
      return smax(inAbdomen(d, x, y, z), -(rumenF(x, y, z) - .3), .8);
    },
    rumen: (x, y, z) => inAbdomen(rumenF(x, y, z), x, y, z),
    intestines: (x, y, z) => {
      let d = ell(x, y, z, [-23, 63.5, 7], [15.5, 11.5, 8.6], -.1);
      d = smin(d, ell(x, y, z, [-37, 68, 0], [8, 9, 8]), 4);
      d = smin(d, ell(x, y, z, [-3, 56.5, 5.5], [9, 4.6, 6], -.05), 2.5);          // abomasum
      d = inAbdomen(d, x, y, z);
      d = smax(d, -(rumenF(x, y, z) - .2), .8);
      return smax(d, -(SDF.liver(x, y, z) - .2), .8);
    },
    kidneys: (x, y, z) => min(ell(x, y, z, [-17, 83.4, 4.6], [4, 2.3, 2]), ell(x, y, z, [-24, 83.6, -4.4], [4, 2.3, 2])),
    neckVessels: (x, y, z) => { const a = abs(z); return chain(x, y, a, [[39, 71, 1.4, .7], [47, 73, 2.3, .75], [54, 81.5, 2.6, .75], [62, 95, 2.8, .7], [69, 107, 2.7, .65], [74, 113.5, 2.6, .5]]); },
    trachea: (x, y, z) => chain(x, y, z, [[26, 73.6, 0, 1.2], [36, 72, 0, 1.25], [45, 71.2, 0, 1.3], [52, 78, 0, 1.3], [60, 91, 0, 1.3], [68, 104.5, 0, 1.3], [76, 112.5, 0, 1.3]]),
    femoral: (x, y, z) => { const a = abs(z); return chain(x, y, a, [[-40, 86, 1.2, .7], [-44, 80, 4, .65], [-43, 72, 6.2, .6], [-41, 63, 7.6, .5], [-48, 52, 8.2, .4]]); },
    brain: (x, y, z) => ell(x, y, z, [75.3, 121, 0], [4.3, 3, 3.3], -.2),
    spine: (x, y, z) => { let d = 1e9; for (let i = 0; i < spinePts.length - 1; i++) { const a = spinePts[i], b = spinePts[i + 1], v = cone(x, y, z, [a[0], a[1], 0], [b[0], b[1], 0], 2.1, 2.1); if (v < d) d = v; } return d; },
    scapula: (x, y, z) => scapulaF(x, y, abs(z)),
    shoulderBone: (x, y, z) => { const a = abs(z); return min(cone(x, y, a, [42.6, 70.6, 9.2], [31, 59.6, 9.2], 2.5, 2.1), cone(x, y, a, [41.6, 73.2, 9], [40, 76.5, 8.7], 2.1, 1.7)); },
    legBone: (x, y, z) => {
      const s = z > 0 ? 1 : -1, a = abs(z), f = s > 0 ? 1.6 : -2.2, h = s > 0 ? -2.6 : 3.2;
      const F = (q, w) => q + f * clamp((58 - w) / 40, 0, 1), H = (q, w) => q + h * clamp((62 - w) / 40, 0, 1);
      let d = chain(x, y, a, [[30.4, 60, 9.1, 1.9], [30.4, 55, 9, 1.4], [F(31, 38), 37, 8.6, 1.5], [F(31.4, 33), 33, 8.5, 1.7]]);
      d = min(d, chain(x, y, a, [[29.4, 60, 9.1, 1.2], [27.8, 62.6, 9.1, 1]]));       // point of elbow
      d = min(d, chain(x, y, a, [[F(31.4, 31), 31, 8.4, 1.45], [F(31.2, 22), 22, 8.3, 1.05], [F(31, 10), 10.5, 8.2, 1.4]]));
      d = min(d, chain(x, y, a, [[F(31, 9), 9, 8.2, 1.1], [F(33.4, 5), 5, 8.2, 1], [F(36, 2), 2.2, 8.2, .8]]));
      d = min(d, chain(x, y, a, [[-52, 81, 7, 2.3], [-49, 76, 8.6, 1.7], [-37.5, 64.5, 9.6, 2.4]]));   // femur
      d = min(d, chain(x, y, a, [[-37.5, 62.8, 9.6, 2.1], [-43, 57, 9.1, 1.3], [H(-56, 42), 42.5, 8.3, 1.7]]));
      d = min(d, chain(x, y, a, [[H(-57.6, 40), 40, 8.2, 1.7], [H(-60.3, 42), 42.2, 8.2, 1.1]]));
      d = min(d, chain(x, y, a, [[H(-57.4, 36), 37, 8.2, 1.7], [H(-56.4, 22), 22, 8.1, 1.1], [H(-55.4, 10), 10.5, 8, 1.5]]));
      return min(d, chain(x, y, a, [[H(-55, 9), 9, 8, 1.1], [H(-52.8, 5), 5, 8, 1], [H(-50, 2), 2.2, 8, .8]]));
    },
    pelvis: (x, y, z) => { const a = abs(z); return min(chain(x, y, a, [[-37.5, 89.5, 8.6, 1.5], [-41, 88.6, 5, 1.9], [-51.5, 82, 5.6, 2.1], [-61, 78.5, 5.2, 1.7]]), chain(x, y, a, [[-51, 81, 5.4, 1.4], [-50.5, 76.4, .6, 1.4], [-57, 76, .8, 1.3]])); },
    ribs: (x, y, z) => { const a = abs(z); let d = 1e9; if (x < -26 || x > 50) return hypot(max(-26 - x, x - 50), 1); for (const r of ribPts) { if (x < r.lo || x > r.hi) continue; const v = chain(x, y, a, r.p); if (v < d) d = v; } return min(d, 3); },
    sternum: (x, y, z) => chain(x, y, z, [[44.5, 66.5, 0, 1.2], [40, 60.5, 0, 1.3], [32, 54, 0, 1.35], [22, 51.6, 0, 1.35], [12, 51.6, 0, 1]]),
    skull: (x, y, z) => {
      const a = abs(z), h = z / .8;
      let d = cone(x, y, h, [75, 120, 0], [84, 118, 0], 5, 4);
      d = smin(d, cone(x, y, h, [84, 117.4, 0], [98, 111, 0], 3.2, 1.7), 2);
      d = smax(d, -ell(x, y, a, [84, 118.6, 5], [2.3, 2, 2.4]), .5);
      const jaw = min(chain(x, y, a, [[77, 116, 4, 1], [79, 110.8, 3.4, 1.2], [96, 107.2, 1, .75]]), 9);
      return min(d, jaw);
    }
  };
  function rumenF(x, y, z) {
    let d = ell(x, y, z, [-15, 68.5, -5.2], [21, 15.4, 10.4], .05);
    return smin(d, ell(x, y, z, [7, 60, -4], [6.2, 6.6, 6.2]), 3);                  // reticulum, tight behind the diaphragm
  }
  // flat triangular plate: narrow at the shoulder joint, wide near the top of the withers
  function scapulaF(x, y, a) {
    const ax = 41.5, ay = 73, bx = 25, by = 92, L = hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L;
    const u = (x - ax) * ux + (y - ay) * uy, v = -(x - ax) * uy + (y - ay) * ux, t = clamp(u / L, 0, 1);
    const half = 1.8 + 5.2 * pow(t, .85), mid = -.6 * t, zc = 9 - 2.6 * t;
    const d2 = smax(max(-u, u - L), abs(v - mid) - half, 2);
    let d = smax(d2, abs(a - zc) - .42, .5);
    return min(d, cone(x, y, a, [ax + ux * 3, ay + uy * 3, 10], [ax + ux * L * .92, ay + uy * L * .92, zc + .5], .75, .5));  // ridge
  }
  const ribPts = Array.from({ length: 13 }, (_, i) => {
    const q = i / 12, top = 41.5 - 58 * q, floating = i > 7, end = floating ? .8 - (i - 8) * .06 : 1, p = [];
    const botX = floating ? top - 9 : 42.5 - i * 4, back = 1.5 + 6.5 * q;
    for (let k = 0; k <= 14; k++) {
      const t = k / 14 * end, th = PI * (.03 + .95 * t), x = top + (botX - top) * t - back * sin(PI * t);
      const T = cageT.get(clamp(x, -26, 45), 0) - 1.2, B = cageT.get(clamp(x, -26, 45), 1), c = cageT.get(clamp(x, -26, 45), 2), w = cageT.get(clamp(x, -26, 45), 3), k1 = cos(th);
      p.push([x, k1 > 0 ? c + (T - c) * k1 : c + (c - B) * k1, max(w * pow(sin(th), .85), .3), floating && k === 14 ? .4 : .62]);
    }
    const xs = p.map(v => v[0]);
    return { p, lo: min(...xs) - 3, hi: max(...xs) + 3 };
  });

  // The rear two thirds were drawn a little long, so everything behind the ribs is pulled forward.
  const warp = x => x < 12 ? 12 + (x - 12) / .86 : x, unwarp = x => x < 12 ? 12 + (x - 12) * .86 : x;
  const raw = { ...SDF, hide };
  for (const k in SDF) { const f = raw[k]; SDF[k] = (x, y, z) => f(warp(x), y, z); }
  const body = (x, y, z) => hide(warp(x), y, z);

  // ---- arrow path ----
  const ORDER = ['heart', 'vessels', 'lungR', 'lungL', 'liver', 'rumen', 'intestines', 'kidneys', 'neckVessels', 'trachea', 'femoral', 'brain', 'spine', 'scapula', 'shoulderBone', 'legBone', 'pelvis', 'skull'];
  const BOX = { heart: [18, 36], vessels: [-43, 44], lungR: [-20, 49], lungL: [-20, 49], liver: [-12, 20], rumen: [-38, 18], intestines: [-47, 14], kidneys: [-30, -11], neckVessels: [36, 77], trachea: [23, 79], femoral: [-52, -37], brain: [69, 81], spine: [-70, 77], scapula: [17, 46], shoulderBone: [27, 47], legBone: [-68, 43], pelvis: [-65, -34], skull: [68, 101] };
  for (const k in BOX) BOX[k] = BOX[k].map(unwarp);
  // What each projectile does, in cm. cut: how far from the centre line tissue is reliably cut. reach: longest path through a deer.
  // bone: how much farther it travels after meeting heavy bone. blade: the same after the thin shoulder blade.
  const WEAPONS = {
    fixed: { cut: .9, reach: 62, bone: 3.5, blade: 17 },
    mechanical: { cut: 1.9, reach: 44, bone: 2.5, blade: 7 },
    firearm: { cut: 2.8, reach: 78, bone: 40, blade: 62 }
  };
  const STOPS = { spine: 1, shoulderBone: 1, legBone: 1, pelvis: 1, skull: 1 };

  // o = start point outside the deer, d = unit direction. Returns entry, exit and centimetres of travel in each organ.
  function trace(o, d, quick, weapon = 'fixed') {
    const w = WEAPONS[weapon], pad = w.cut - .9, gun = weapon === 'firearm';
    let t = 0, prev, inside = false, entry = null, exit = null;
    for (let i = 0; i < 400 && t < 1e5; i++) {                 // march to the hide
      const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t;
      if (y < -2) return null;
      if (x < -78 || x > 108 || y > 132 || abs(z) > 26) {       // skip to the bounding box
        let tn = -1e9, tf = 1e9; const lo = [-76, -1, -25], hi = [106, 131, 25];
        for (let k = 0; k < 3; k++) { if (abs(d[k]) < 1e-9) { if (o[k] < lo[k] || o[k] > hi[k]) return null; continue; } const a = (lo[k] - o[k]) / d[k], b = (hi[k] - o[k]) / d[k]; tn = max(tn, min(a, b)); tf = min(tf, max(a, b)); }
        if (tn > tf || tn < t) return null; t = tn + .01; continue;
      }
      const h = body(x, y, z);
      if (h < .05) { entry = t; break; }
      t += max(h * .6, .15);
    }
    if (entry === null) return null;
    const step = quick ? .8 : .3, len = {}, first = {}, segs = [];
    let stop = null, limit = 1e9, gap = 0;
    for (t = entry; t < entry + 190; t += step) {
      const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t;
      if (body(x, y, z) > .1) { if (exit === null) exit = t; gap += step; if (gap > 14 || y < 0) break; continue; }
      exit = null; gap = 0;
      if (t - entry > limit) { stop = stop || 'depth'; break; }
      for (const k of ORDER) {
        const b = BOX[k]; if (x < b[0] - pad || x > b[1] + pad) continue;
        const bone = k in STOPS || k === 'scapula';
        if (SDF[k](x, y, z) < (bone ? (gun ? .7 : .2) : w.cut)) {
          len[k] = (len[k] || 0) + step;
          if (first[k] === undefined) first[k] = t - entry;
          if (k in STOPS && first[k] === t - entry && t - entry + w.bone < limit) { limit = t - entry + w.bone; stop = k; }
          if (k === 'scapula' && first[k] === t - entry && limit > t - entry + w.blade) { limit = t - entry + w.blade; stop = 'scapula'; }
        }
      }
      if (t - entry > w.reach) { stop = 'depth'; break; }                                     // out of energy lengthwise
    }
    const end = exit !== null ? exit : t;
    return { entry, end, weapon, exited: exit !== null, stop: exit !== null ? null : stop, len, first, depth: end - entry };
  }

  // ---- reading the hit ----
  const has = (r, k, n = .8) => (r.len[k] || 0) >= n;
  function judge(r) {
    if (!r) return { key: 'miss', level: 0 };
    const L = has(r, 'lungL', 1.5), R = has(r, 'lungR', 1.5), H = has(r, 'heart', 1), V = has(r, 'vessels', .8);
    const liver = has(r, 'liver', 1), gut = has(r, 'rumen', 1) || has(r, 'intestines', 1);
    const bone = r.stop && r.stop !== 'depth' ? r.stop : null;
    let key;
    if (has(r, 'brain', .6)) key = 'brain';
    else if (H) key = 'heart';
    else if (L && R) key = 'double';
    else if (V) key = 'artery';
    else if (has(r, 'spine', .4)) key = 'spine';
    else if ((L || R) && liver) key = 'lungliver';
    else if (L || R) key = 'single';
    else if (liver) key = 'liver';
    else if (has(r, 'kidneys')) key = 'kidney';
    else if (has(r, 'neckVessels', .5)) key = 'neck';
    else if (has(r, 'femoral', .5)) key = 'femoral';
    else if (gut) key = 'gut';
    else if (has(r, 'trachea')) key = 'windpipe';
    else if (bone === 'shoulderBone' || bone === 'scapula') key = 'shoulder';
    else if (bone) key = 'bone';
    else key = 'muscle';
    return { key, L, R, H, V, liver, gut, bone, level: level(key, r.weapon) };
  }
  // 4 quick kill, 3 fatal but slow, 2 coin flip, 1 probably survives, 0 miss
  // A bullet's wider wound makes a one-lung hit normally fatal.
  const level = (key, weapon) => weapon === 'firearm' && key === 'single' ? 3 : LEVEL[key];
  const LEVEL = { brain: 4, heart: 4, double: 4, artery: 4, spine: 4, lungliver: 3, single: 2, liver: 3, kidney: 4, neck: 4, femoral: 4, gut: 3, windpipe: 2, shoulder: 1, bone: 1, muscle: 1, miss: 0 };

  return { SDF, raw, hide: body, warp, unwarp, neckHead, trace, judge, LEVEL, level, WEAPONS, ORDER, spinePts, ribPts, spineY, cone, chain, ell, smin, smax, clamp, diaphragmX, torsoT, loft };
})();
if (typeof module !== 'undefined') module.exports = Anatomy;
