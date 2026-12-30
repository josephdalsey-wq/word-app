{
const $ = i => document.getElementById('h-' + i), W = Woods, { clamp, ss, mix, COVER } = W, RAD = Math.PI / 180, N = W.N;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, narrow = () => innerWidth < 860;
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('pattern-' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('pattern-' + k, JSON.stringify(v)); } catch { } } };
const HUE = { bed: '#ff6b1a', food: '#a8e04a', path: '#fff3d6', scent: '#ff5d9e' }, UP = .56; let rise = UP;                     // UP turns feet of height into yards, stretched so hills read clearly

// ------------------------------------------------------------------ state
let mode = 'puzzle', S = null, ready = false, live = false, trees = true, flat = false;
const P = { map: 0, day: null, step: 0, phase: 'pick', got: [null, null, null, null, null], used: [0, 0, 0, 0, 0], bed: null, food: null, way: [], stand: null, sit: null, hit: null };
const X = { map: 0, day: null, layer: 'bed', spot: null, sit: null }, Gd = { term: 0 };
const dayOf = m => { const M = W.map(m); return { season: M.season, time: M.time, wind: M.wind, mph: M.mph }; };
P.own = true; P.day = dayOf(0); X.day = dayOf(0);

// ------------------------------------------------------------------ scene
const canvas = $('view'); THREE.ColorManagement.legacyMode = false;
let R; try { R = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch (e) { $('loadtext').textContent = 'This browser has 3D graphics turned off. Try another browser or device.'; throw e; }
R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.08; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xcdc6b8); const cam = new THREE.PerspectiveCamera(32, 1, 5, 4000);
const sun = new THREE.DirectionalLight(0xffe0b4, 2.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0008; sun.shadow.normalBias = 1.2; Object.assign(sun.shadow.camera, { left: -440, right: 440, top: 440, bottom: -440, near: 50, far: 1500 });
scene.add(sun, new THREE.HemisphereLight(0xe3ecf5, 0x7b6a55, .95));
const world = new THREE.Group(); scene.add(world);
const V3 = (x, y, lift = 0) => new THREE.Vector3(x - 300, ground(x, y) + lift, 300 - y), ground = (x, y) => S ? W.heightAt(S.L, x, y) * rise : 0;

const TINT = { hard: ['#7b6a45', '#93703a', '#8a7355', '#86735a'], oak: ['#80703f', '#a87a34', '#96733f', '#8f7650'], pine: ['#7d6b47', '#7d6b47', '#7d6b47', '#7d6b47'], thick: ['#59683a', '#66663c', '#6b6442', '#6d6547'], cedar: ['#5a5a3c', '#5a5a3c', '#5a5a3c', '#5a5a3c'], brush: ['#a79a6c', '#a79a6c', '#a7976a', '#ab9a70'], grass: ['#b3a65f', '#c2a864', '#c4aa6c', '#c7b17a'], swamp: ['#4a5247', '#4b5049', '#4c514c', '#55605f'], water: ['#2f5362', '#2f5362', '#345665', '#3f6272'], ford: ['#8aa6a4', '#8aa6a4', '#8aa6a4', '#8aa6a4'], corn: ['#8d9447', '#c0a254', '#c4a65c', '#c7ab68'], hay: ['#a9a65c', '#b3a862', '#b8a868', '#bcab72'], garden: ['#5f7d42', '#62794a', '#5f7048', '#5a6b48'], cut: ['#c6ae74', '#c9ae72', '#c9ae78', '#cbb584'], beans: ['#6f9a3f', '#b09a4d', '#a5905a', '#a08c60'], green: ['#668f3f', '#668f3f', '#648a42', '#678a47'], lane: ['#c3ae7e', '#c3ae7e', '#c3ae7e', '#c8b58a'], road: ['#8c8478', '#8c8478', '#8c8478', '#8c8478'], yard: ['#8fae5c', '#94a85c', '#9aa468', '#a3a272'] };
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
let landKey = '', terrain, uT = { every: { value: 10 }, heat: { value: null }, hue: { value: new THREE.Color() }, on: { value: 0 }, air: { value: null }, airOn: { value: 0 }, line: { value: 1 } }, wood = [];
const blank = () => { const t = new THREE.DataTexture(new Uint8Array(N * N * 4), N, N); t.magFilter = t.minFilter = THREE.LinearFilter; return t; };
uT.heat.value = blank(); uT.air.value = blank();

function buildLand() {
  const L = S.L, M = L.M, key = L.m + '/' + S.day.season; if (key === landKey) return; landKey = key;
  world.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) o.material.map.dispose(); }); world.clear(); wood = [];
  // picture of the ground
  const T = 512, c = document.createElement('canvas'); c.width = c.height = T; const g = c.getContext('2d'), im = g.createImageData(T, T), tint = {}; for (const k in TINT) tint[k] = rgb(TINT[k][S.day.season]);
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
    const x = i / (T - 1) * 600, y = (1 - j / (T - 1)) * 600, k = L.cover(x, y), t = tint[k]; let v = 1 + .1 * W.noise(x / 7, y / 7) + .09 * (W.hash(i, j) - .5) + .07 * W.noise(x / 40, y / 40);
    if (k === 'cut' || k === 'corn' || k === 'beans') v *= .9 + .2 * (Math.sin(x * 1.05) > 0); if (k === 'green') v *= .95 + .1 * (Math.sin(y * .7) > 0);
    const q = (j * T + i) * 4; im.data[q] = t[0] * v; im.data[q + 1] = t[1] * v; im.data[q + 2] = t[2] * v; im.data[q + 3] = 255;
  }
  g.putImageData(im, 0, 0); const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8;
  // terrain
  const Q = 201, pos = new Float32Array(Q * Q * 3), uv = new Float32Array(Q * Q * 2), ft = new Float32Array(Q * Q), ix = [];
  for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const x = i * 3, y = j * 3, k = j * Q + i, h = M.h(x, y); ft[k] = h; pos.set([x - 300, h * rise, 300 - y], k * 3); uv.set([x / 600, y / 600], k * 2); if (i < Q - 1 && j < Q - 1) ix.push(k, k + 1, k + Q, k + 1, k + Q + 1, k + Q); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('ft', new THREE.BufferAttribute(ft, 1)); geo.setIndex(ix); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uHeat: uT.heat, uHue: uT.hue, uOn: uT.on, uAir: uT.air, uAirOn: uT.airOn, uLine: uT.line, uEvery: uT.every });
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float ft; varying float vFt; varying vec2 vAt;\nvoid main() { vFt = ft; vAt = uv;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D uHeat, uAir; uniform vec3 uHue; uniform float uOn, uAirOn, uLine, uEvery; varying float vFt; varying vec2 vAt;\nfloat ring(float v, float w){ float f = fwidth(v); float d = abs(fract(v - .5) - .5); return (1. - smoothstep(w * f * .5, w * f * .5 + f, d)) * (1. - smoothstep(.35, .8, f)); }\nvoid main() {').replace('#include <map_fragment>', `#include <map_fragment>
      float a = texture2D(uHeat, vAt).r * uOn; diffuseColor.rgb = mix(diffuseColor.rgb, uHue, a * .88);
      float s1 = texture2D(uAir, vAt).r * uAirOn; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .11, .34), s1 * .8);
      float c1 = ring(vFt / uEvery, 1.), c2 = ring(vFt / (uEvery * 5.), 2.4); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .28, max(c1 * .62, c2 * .95) * uLine);`);
  };
  terrain = new THREE.Mesh(geo, mat); terrain.receiveShadow = terrain.castShadow = true; world.add(terrain);
  // the same highlights again on a sheet just above the brush, so trees cannot hide them
  const vm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uHeat: uT.heat, uHue: uT.hue, uOn: uT.on, uAir: uT.air, uAirOn: uT.airOn }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(0., 7., 0.), 1.); }', fragmentShader: 'uniform sampler2D uHeat, uAir; uniform vec3 uHue; uniform float uOn, uAirOn; varying vec2 v; void main(){ float a = texture2D(uHeat, v).r * uOn * .5, s = texture2D(uAir, v).r * uAirOn * .5; vec3 c = mix(uHue, vec3(1., .2, .45), s / max(a + s, .001)); gl_FragColor = vec4(pow(c, vec3(.4545)), max(a, s)); }' });
  const veil = new THREE.Mesh(geo, vm); veil.renderOrder = 3; world.add(veil);
  // cut sides, like a block lifted out of the ground
  const sp = [], sc = [], si = [], c1 = new THREE.Color('#5b4636'), c2 = new THREE.Color('#33271f'); for (let e = 0; e < 4; e++) for (let i = 0; i < Q; i++) { const t = i * 3, x = [t, 600, 600 - t, 0][e], y = [0, t, 600, 600 - t][e], h = M.h(x, y) * rise, b = sp.length / 3; for (const [yy, col] of [[h, c1], [h - 7, c1], [-26, c2]]) { sp.push(x - 300, yy, 300 - y); sc.push(col.r, col.g, col.b); } if (i < Q - 1) for (const r of [0, 1]) si.push(b + r, b + r + 1, b + r + 3, b + r + 1, b + r + 4, b + r + 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3)); sg.setIndex(si); world.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  plant(L, S.day.season); R.shadowMap.needsUpdate = true;
}
// simple solids merged into one geometry: [geometry, shade]
function merge(parts) { const p = [], n = [], c = [], ix = []; for (const [g, s] of parts) { const o = p.length / 3, a = g.attributes, q = g.index; for (let i = 0; i < a.position.count; i++) { p.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i)); n.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); c.push(s, s, s); } if (q) for (let i = 0; i < q.count; i++) ix.push(q.getX(i) + o); else for (let i = 0; i < a.position.count; i++) ix.push(i + o); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g; }
const tube = (a, b, r0, r1, k = 4) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), k, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return g; };
const blob = (r, y, sy, f = 1, seed = 1, sx = 1) => { const g = new THREE.IcosahedronGeometry(r, f), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(a, i), k = 1 + .2 * Math.sin(v.x * 2.3 + seed) * Math.cos(v.z * 2.1 + v.y * 1.7 + seed); a.setXYZ(i, v.x * k * sx, v.y * k * sy + y, v.z * k * sx); } g.computeVertexNormals(); return g; };
const SHAPE = {
  leafy: () => merge([[tube([0, 0, 0], [0, 6, 0], .45, .3), .35], [blob(4.1, 9, .95, 1, 1), 1]]),
  bare: () => { const p = [[tube([0, 0, 0], [0, 8, 0], .42, .2), .8]]; for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 3.6 + i * .55, r = 3.7 - i * .2; p.push([tube([0, y, 0], [Math.cos(a) * r, y + 3.2, Math.sin(a) * r], .17, .05, 3), 1]); p.push([tube([Math.cos(a) * r * .5, y + 1.6, Math.sin(a) * r * .5], [Math.cos(a + .7) * r, y + 4, Math.sin(a + .7) * r], .1, .04, 3), 1]); } return merge(p); },
  pine: () => merge([[tube([0, 0, 0], [0, 9, 0], .42, .25), .45], [blob(2.9, 9.4, .8, 0, 2), .9], [blob(2.2, 12, .9, 0, 4), 1.1]]),
  cedar: () => merge([[new THREE.ConeGeometry(2.3, 7.5, 7, 1).translate(0, 4, 0), 1]]),
  shrub: () => merge([[blob(1.9, 1.3, .8, 0, 3, 1.15), 1], [blob(1.3, 2, .8, 0, 5).translate(1.2, 0, .6), 1.15]]),
  mesq: () => merge([[tube([0, 0, 0], [.6, 2, 0], .2, .12, 3), .6], [blob(2.3, 2.9, .62, 0, 6, 1.15), 1]]),
  stalk: () => merge([[new THREE.BoxGeometry(5.6, 3, .7).translate(0, 1.5, 0), .85], [new THREE.BoxGeometry(5.2, .8, .3).translate(0, 3.2, 0), 1.15]]),
  tuft: () => merge([[new THREE.ConeGeometry(1, 2.3, 4, 1, true).rotateX(Math.PI).translate(0, 1.1, 0), 1]])
};
const LEAF = [['#5f7f3a', '#6d8a3f', '#55753a', '#7c9246'], ['#b06f31', '#a05a34', '#bd9240', '#94503a', '#8a8443'], ['#8a7c6c', '#7d7062', '#968775'], ['#8d8174', '#7f7468', '#9a8d7f']];
function plant(L, season) {
  const put = {}, add = (k, x, y, s, c, r = Math.random() * 6.3) => (put[k] = put[k] || []).push([x, y, s, c, r]); let seed = 5 + L.m; const q = () => (seed = seed * 16807 % 2147483647) / 2147483647, pk = a => a[q() * a.length | 0];
  const grid = (gap, f) => { for (let y = gap / 2; y < 600; y += gap) for (let x = gap / 2; x < 600; x += gap) { const a = clamp(x + (q() - .5) * gap * .9, 2, 598), b = clamp(y + (q() - .5) * gap * .9, 2, 598); f(a, b, L.cover(a, b)); } };
  const full = season < 2 ? 'leafy' : 'bare';
  grid(13, (x, y, c) => { if (c === 'hard' && q() < .9 || c === 'oak') add(full, x, y, (c === 'oak' ? 1.18 : .9) * (.8 + q() * .4), c === 'oak' && season === 1 ? pk(['#c98a2e', '#b9772a', '#d09a3c']) : c === 'oak' && season > 1 ? '#a07a50' : pk(LEAF[season])); else if (c === 'pine') add('pine', x, y, .8 + q() * .5, pk(['#4c6640', '#557048', '#435c3b'])); else if (c === 'swamp' && q() < .5) add('bare', x, y, .7 + q() * .3, '#85807a'); });
  grid(5, (x, y, c) => { if (c === 'garden') add('shrub', x, y, .6, pk(['#4c6a44', '#58734a', '#3f5c3c'])); if (c === 'thick') { add('shrub', x, y, .75 + q() * .5, pk(L.M.place.includes('Texas') ? ['#59643a', '#66703f', '#4f5a36'] : ['#47603a', '#56693d', '#6a6a42', '#3f5636'])); if (q() < .07) add(full, x, y, .5, pk(LEAF[season])); } if (c === 'cedar' && q() < .6) add('cedar', x, y, .7 + q() * .5, pk(['#35523c', '#3e5b41', '#2f4a38'])); if (c === 'grass') add('tuft', x, y, .8 + q() * .5, pk(['#c9b06a', '#b99e58', '#d4bd7c'])); });
  grid(9, (x, y, c) => { if (c === 'brush' && q() < .8) add('mesq', x, y, .7 + q() * .6, pk(['#7f854f', '#8f9058', '#707a48', '#9a9560'])); if (c === 'yard' && q() < .1) add(full, x, y, .7, pk(LEAF[season])); });
  for (let y = 4; y < 600; y += 6) for (let x = 4; x < 600; x += 6) if (L.cover(x, y) === 'corn') add('stalk', x, y, .9 + q() * .2, season ? pk(['#c7a552', '#b99648', '#d0b165']) : pk(['#7f9440', '#8b9d49']), Math.PI / 2);
  const o = new THREE.Object3D(), col = new THREE.Color();
  for (const k in put) { const list = put[k], m = new THREE.InstancedMesh(SHAPE[k](), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: k !== 'leafy', side: k === 'tuft' ? THREE.DoubleSide : THREE.FrontSide }), list.length); list.forEach(([x, y, s, c, r], i) => { o.position.set(x - 300, W.heightAt(L, x, y) * rise - .3, 300 - y); o.rotation.set(0, r, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, col.set(c)); }); m.castShadow = k !== 'tuft'; m.visible = trees; m.frustumCulled = false; wood.push(m); world.add(m); }
  // houses, and your truck
  const box = (w, h, d, c, x, y, r, lift = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c, roughness: .8 })); m.position.set(x - 300, W.heightAt(L, x, y) * rise + h / 2 + lift, 300 - y); m.rotation.y = r; m.castShadow = true; world.add(m); return m; };
  const seen = []; for (let k = 0; k < W.CELLS; k += 1) if (L.c[k] === 'yard' && L.dHide[k] > 22 && !seen.some(s => Math.hypot(s[0] - W.X(k), s[1] - W.Y(k)) < 55)) { const x = W.X(k) + 8, y = W.Y(k) + 8, r = (k % 7) * .4; seen.push([x, y]); box(17, 7, 11, pk(['#e6dfd0', '#c9bda6', '#a9574a', '#d8d3c8']), x, y, r); const g = new THREE.CylinderGeometry(.01, 8.6, 6, 4, 1); g.rotateY(Math.PI / 4); g.scale(1.55, 1, 1.05); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#574b44', flatShading: true })); m.position.set(x - 300, W.heightAt(L, x, y) * rise + 10, 300 - y); m.rotation.y = r; m.castShadow = true; world.add(m); }
  const [tx, ty] = L.M.truck; box(9, 2.4, 4, '#b5402c', tx, ty, .3, 1); box(4, 2.4, 3.6, '#2e2a28', tx, ty, .3, 3.2);
}

// ------------------------------------------------------------------ overlays
function paint(tex, on, field, map, hue) { on.value = field ? 1 : 0; if (!field) return; const d = tex.value.image.data; for (let k = 0; k < N * N; k++) { const v = clamp(map(field[k], k), 0, 1) * 255; d[k * 4] = d[k * 4 + 1] = d[k * 4 + 2] = v; d[k * 4 + 3] = 255; } tex.value.needsUpdate = true; if (hue) uT.hue.value.set(hue); dirty = true; }
const showBeds = () => { const lo = S.sorted[Math.floor(S.sorted.length * .9)], hi = S.sorted[Math.floor(S.sorted.length * .992)]; paint(uT.heat, uT.on, S.beds, v => ss(lo, hi, v), HUE.bed); };
const showFood = () => { const m = S.foods[W.at(...S.food)]; paint(uT.heat, uT.on, S.foods, v => ss(.34, .92, v / m), S.day.season === 2 ? '#ffd23e' : HUE.food); };
const showLee = () => { const [wx, wy] = W.blowTo(S.day.wind), L = S.L; paint(uT.heat, uT.on, L.slope, (s, k) => s > .07 ? ss(.15, .8, (-L.gx[k] * wx - L.gy[k] * wy) / s) * .5 : 0, '#9fd8ff'); };
const noHeat = () => paint(uT.heat, uT.on), showAir = a => paint(uT.air, uT.airOn, a, v => ss(W.SMELL * .75, W.SMELL * 4, v)), noAir = () => paint(uT.air, uT.airOn);
// lines draped over the ground
const lines = {}; function drape(name, pts, color, wide, dash) {
  if (lines[name]) { scene.remove(lines[name]); lines[name].geometry.dispose(); lines[name] = null; } dirty = true; if (!pts || pts.length < 2) return;
  const p = W.spaced(pts, 3), v = [], ix = []; p.forEach((q, i) => { const a = p[Math.max(i - 1, 0)], b = p[Math.min(i + 1, p.length - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * wide, ny = (b[0] - a[0]) / l * wide; for (const s of [1, -1]) { const t = V3(clamp(q[0] + nx * s, 0, 600), clamp(q[1] + ny * s, 0, 600), 1.6); v.push(t.x, t.y, t.z); } if (i && (!dash || i % (dash * 2) < dash)) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); const m = lines[name] = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, depthTest: false, transparent: true, toneMapped: false })); m.renderOrder = 5; scene.add(m);
}
const ring = new THREE.Group(); scene.add(ring); function showRing(x, y) { ring.clear(); dirty = true; if (x == null) return; const pts = []; for (let i = 0; i <= 64; i++) pts.push(V3(clamp(x + W.BOW * Math.cos(i / 32 * Math.PI), 0, 600), clamp(y + W.BOW * Math.sin(i / 32 * Math.PI), 0, 600), 1.8)); const l = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 64, .7, 5, true), new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true, toneMapped: false })); l.renderOrder = 6; ring.add(l); }
// labels pinned to the ground
const tags = {}; function tag(id, text, x, y, k, t) { if (tags[id]) { tags[id].el.remove(); delete tags[id]; } dirty = true; if (text == null) return; const el = document.createElement('span'); el.textContent = text; if (k) { el.style.setProperty('--k', k); el.style.setProperty('--t', t || '#241000'); } $('tags').append(el); tags[id] = { el, x, y, w: el.offsetWidth }; }
const clearTags = () => Object.keys(tags).forEach(k => tag(k));
function wipe() { clearTags(); for (const k in lines) drape(k); noHeat(); noAir(); showRing(); play = null; if (deer) deer.visible = false; $('call').hidden = true; puff = null; if (!S) return; const M = S.L.M; if (M.big) M.big.gates.forEach((g, i) => tag('gate' + i, 'Gate', g[0] / M.big.s, g[1] / M.big.s)); else tag('truck', narrow() ? M.walk ? 'In' : 'Truck' : M.walk ? 'You walk in here' : 'You park here', ...M.truck);
  if (M.own) { const o = M.own; drape('own', [[o[0], o[1]], [o[2], o[1]], [o[2], o[3]], [o[0], o[3]], [o[0], o[1]]], '#ffffff', M.acres < 10 ? 1.3 : 1.8); tag('own', `Your ${M.acres} acres`, o[0], o[3], '#ffffff', '#2a231e'); } }

// ------------------------------------------------------------------ wind you can see
const WN = 150, streak = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .62, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), WN), gust = Array.from({ length: WN }, () => ({ x: Math.random() * 600, y: Math.random() * 600, a: Math.random() * 3 })); streak.frustumCulled = false; streak.renderOrder = 4; scene.add(streak);
const PN = 260, puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: HUE.scent, transparent: true, opacity: .5, depthWrite: false, toneMapped: false }), PN); puffs.visible = false; puffs.frustumCulled = false; puffs.renderOrder = 4; scene.add(puffs); let puff = null;
const _o = new THREE.Object3D(), gs = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
function blow(dt) {
  gust.forEach((g, i) => { const [u, v] = W.airAt(S.L, S.day, g.x, g.y), s = Math.hypot(u, v) || .1, sp = 9 + s * 5; g.x += u / s * sp * dt; g.y += v / s * sp * dt; g.a += dt; if (g.a > 3 || g.x < 4 || g.y < 4 || g.x > 596 || g.y > 596) { g.x = 5 + Math.random() * 590; g.y = 5 + Math.random() * 590; g.a = calm ? 1 : 0; } const f = Math.sin(Math.min(g.a / 3, 1) * Math.PI), z = clamp(C.d / 700, .35, 1.2); _o.position.copy(V3(g.x, g.y, 5)); _o.rotation.set(0, Math.atan2(v, u), 0); _o.scale.set((6 + s * 4.2) * f * z + .01, 1, .85 * f * z + .01); _o.updateMatrix(); streak.setMatrixAt(i, _o.matrix); }); streak.instanceMatrix.needsUpdate = true;
  puffs.visible = !!puff; if (puff) { puff.p.forEach((q, i) => { q.t += dt; if (q.t > q.life || q.x < 0 || q.y < 0 || q.x > 600 || q.y > 600) { Object.assign(q, { x: puff.x, y: puff.y, dr: gs() * .17, t: 0, life: 4 + Math.random() * 4 }); } if (q.t < 0) { _o.scale.setScalar(.001); } else { const [u, v] = W.airAt(S.L, S.day, q.x, q.y), s = Math.hypot(u, v) || .1, st = 36 * dt / Math.max(s, .5); q.dr = q.dr * (1 - 1.1 * dt) + gs() * .09 * Math.sqrt(dt * 8); q.x += (u - v * q.dr) * st; q.y += (v + u * q.dr) * st; _o.position.copy(V3(clamp(q.x, 0, 600), clamp(q.y, 0, 600), 4)); _o.scale.setScalar((1 + q.t * .5) * Math.max(0, 1 - q.t / q.life) * clamp(C.d / 600, .5, 1.3)); } _o.rotation.set(0, 0, 0); _o.updateMatrix(); puffs.setMatrixAt(i, _o.matrix); }); puffs.instanceMatrix.needsUpdate = true; }
}
const startPuff = (x, y) => { puff = { x, y, p: Array.from({ length: PN }, (_, i) => ({ x, y, dr: 0, t: -i / PN * 7, life: 6 })) }; if (calm) puff = null; };

// ------------------------------------------------------------------ the buck
let deer = null; const uW = { t: { value: 0 }, g: { value: 1 } };
function makeDeer(d) {
  const dec = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); }, p = Float32Array.from(dec(d.p, Int16Array), v => v * d.scale), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(dec(d.c, Uint8Array), v => Math.pow(v / 255, 2.2)), 3)); g.setIndex(new THREE.BufferAttribute(dec(d.i, Uint16Array), 1)); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, color: 0xffe9d2, emissive: 0x3a2412 }); m.onBeforeCompile = s => { s.uniforms.uT = uW.t; s.uniforms.uG = uW.g; s.vertexShader = s.vertexShader.replace('void main() {', 'uniform float uT, uG;\nvoid main() {').replace('#include <begin_vertex>', `#include <begin_vertex>
    float k = clamp((60. - position.y) / 60., 0., 1.), ph = uT + (position.x > 6. ? 0. : 1.6) + (position.z > 0. ? 0. : 3.14159);
    transformed.x += sin(ph) * k * 19. * uG; transformed.y += max(0., cos(ph)) * k * k * 9. * uG;`); };
  deer = new THREE.Group(); const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; mesh.scale.setScalar(1 / 91.4); m.transparent = true; mesh.renderOrder = 8; mesh.frustumCulled = false; mesh.onBeforeRender = q => q.clearDepth(); deer.add(mesh); /* drawn last, so trees never hide him */ const halo = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.4, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: HUE.bed, depthTest: false, transparent: true, toneMapped: false })); halo.renderOrder = 6; halo.position.y = .1; deer.add(halo); deer.visible = false; scene.add(deer);
}
let play = null; const NOSIT = new Set(['nogo', 'notree', 'offland']);
function placeDeer(x, y, dx, dy) { deer.visible = true; deer.position.copy(V3(clamp(x, 0, 600), clamp(y, 0, 600), .3)); if (dx || dy) deer.rotation.y = Math.atan2(dy, dx); deer.scale.setScalar(clamp(C.d * .054, 5, 30)); }
function walk(sit, done) {                                                 // play out the hunt
  const p = S.path, end = sit.end === 'shot' ? stops(sit)[0].i : sit.end === 'winded' ? Math.max(sit.bust, 1) : sit.end === 'seen' ? p.reduce((b, q, i) => b < 0 && Math.hypot(q[0] - sit.x, q[1] - sit.y) < 95 ? i : b, -1) : sit.end === 'far' ? p.length - 1 : sit.end === 'across' ? sit.ni : 0;
  play = { p, i: 0, end: Math.max(end, 0), sit, done, run: 0, hold: .8, speed: clamp(p.length / 11, 7, 11) }; wasView = { ...C, tx: C.tx, ty: C.ty }; $('call').hidden = false; $('call').textContent = S.day.time === 'am' ? 'First light. He heads back to bed.' : 'Last hour of light. He gets up.'; placeDeer(...p[0], p[3][0] - p[0][0], p[3][1] - p[0][1]);
  if (!NOSIT.has(sit.end)) go({ d: narrow() ? 260 : 235, el: 36, tx: p[0][0], ty: p[0][1] }, 900); if (calm) { play.i = play.end; play.hold = 0; }
}
// the places he might stop while he is in range and has not hit your scent, with the angle he shows you at each
function stops(sit) {
  if (sit.stops) return sit.stops; const p = S.path, far = q => Math.hypot(q[0] - sit.x, q[1] - sit.y); let a = p.findIndex(q => far(q) <= W.BOW), b = a; while (b < p.length - 1 && far(p[b + 1]) <= W.BOW) b++; if (sit.bust > a) b = Math.min(b, sit.bust - 1);
  const pick = b - a < 5 ? [.5] : b - a < 9 ? [.3, .8] : [.2, .55, .92], c = W.clamp;
  return sit.stops = pick.map(f => { const i = Math.round(a + (b - a) * f), q = p[i], e = p[Math.max(i - 2, 0)], g = p[Math.min(i + 2, p.length - 1)], hx = g[0] - e[0], hy = g[1] - e[1], vx = sit.x - q[0], vy = sit.y - q[1]; return { i, yd: Math.max(3, Math.round(far(q))), az: Math.atan2(vx * hy - vy * hx, vx * hx + vy * hy) / RAD }; });
}
let wasView = null;
const SAY = { shot: s => `He stops at ${stops(s)[0].yd} yards. In range.`, winded: () => 'He smells you and is gone.', bedwind: () => 'Your scent blew into his bed. He never got up.', bumped: () => 'You walked in too close. He left before you sat down.', seen: () => 'He sees you out in the open.', far: s => `He passes at ${Math.round(s.near)} yards. Too far for a bow.`, nogo: () => 'You cannot sit there.', notree: () => 'No tree there will hold you.', offland: () => 'That is not your land.', across: () => 'In range, but on the neighbor’s side of the line.' };
function runPlay(dt) {
  const q = play; if (q.hold > 0) { q.hold -= dt; uW.g.value = 0; return; }
  if (q.over) { q.over -= dt; if (['winded', 'bedwind', 'bumped', 'seen'].includes(q.sit.end)) { q.run += dt; const a = q.p[Math.min(q.end, q.p.length - 1)], l = Math.hypot(a[0] - q.sit.x, a[1] - q.sit.y) || 1, s = 90 * q.run; uW.t.value += dt * 22; uW.g.value = 1.3; const x = a[0] + (a[0] - q.sit.x) / l * s, y = a[1] + (a[1] - q.sit.y) / l * s; placeDeer(x, y, a[0] - q.sit.x, a[1] - q.sit.y); if (x < 0 || y < 0 || x > 600 || y > 600) deer.visible = false; } else uW.g.value *= .85; if (q.over <= 0) { const f = q.done; play = null; f(); } return; }
  q.i += dt * q.speed; uW.t.value += dt * 9; uW.g.value = 1; const i = Math.min(q.i, q.end), a = Math.floor(i), A = q.p[a], B = q.p[Math.min(a + 1, q.p.length - 1)], F = q.p[Math.min(a + 4, q.p.length - 1)], E = q.p[Math.max(a - 2, 0)], t = i - a, x = mix(A[0], B[0], t), y = mix(A[1], B[1], t); placeDeer(x, y, F[0] - E[0], F[1] - E[1]);
  if (!tween) { C.tx += (x - C.tx) * Math.min(1, dt * 2.5); C.ty += (y - C.ty) * Math.min(1, dt * 2.5); }
  if (q.i >= q.end) { q.over = NOSIT.has(q.sit.end) ? 1.2 : 2.4; $('call').textContent = SAY[q.sit.end](q.sit); if (q.sit.end === 'shot') drape('shot', [[q.sit.x, q.sit.y], [x, y]], '#ffffff', .5); }
}

// ------------------------------------------------------------------ camera
const C = { az: -24, el: 46, d: 930, tx: 300, ty: 285 }; let tween = null, dirty = true, Wd = 1, Hd = 1;
const fit = () => clamp(1420 / (Wd / Hd), 1010, 1850), home = () => ({ az: flat ? 0 : -24, el: flat ? 89.5 : 47, d: fit() * (flat ? 1.06 : 1), tx: 300, ty: flat ? 300 : 285 });
const turnTo = (a, b) => b + (((a - b) % 360) + 540) % 360 - 180;
function go(to, ms = 700) { const from = { ...C }; if (to.az != null) from.az = turnTo(C.az, to.az); if (calm || !ready) { Object.assign(C, to); tween = null; dirty = true; return; } tween = { from, to, t: performance.now(), ms }; dirty = true; }
function aim() { const t = V3(clamp(C.tx, 0, 600), clamp(C.ty, 0, 600)), e = C.el * RAD, a = C.az * RAD; cam.position.set(t.x + C.d * Math.cos(e) * Math.sin(a), t.y + C.d * Math.sin(e), t.z + C.d * Math.cos(e) * Math.cos(a)); const min = ground(clamp(cam.position.x + 300, 0, 600), clamp(300 - cam.position.z, 0, 600)) + 12; if (cam.position.y < min) cam.position.y = min; cam.up.set(0, 1, 0); if (C.el > 88) cam.up.set(-Math.sin(a), 0, -Math.cos(a)); cam.lookAt(t); cam.aspect = Wd / Hd; cam.near = Math.max(3, C.d * .05); cam.updateProjectionMatrix(); const off = narrow() ? .035 : 0; cam.setViewOffset(Wd, Hd, 0, -Hd * off, Wd, Hd); cam.updateMatrixWorld(); }
function hitAt(px, py) { aim(); const p = new THREE.Vector3(px / Wd * 2 - 1, 1 - py / Hd * 2, .5).unproject(cam), o = cam.position, d = p.sub(o).normalize(); let last = 0; for (let t = 0; t < 3600; t += 4) { const x = o.x + d.x * t + 300, y = 300 - (o.z + d.z * t), z = o.y + d.y * t; if (x >= 0 && y >= 0 && x <= 600 && y <= 600 && z <= ground(x, y)) { let a = last, b = t; for (let i = 0; i < 12; i++) { const m = (a + b) / 2, X = o.x + d.x * m + 300, Y = 300 - (o.z + d.z * m); o.y + d.y * m <= ground(clamp(X, 0, 600), clamp(Y, 0, 600)) ? b = m : a = m; } return [clamp(o.x + d.x * b + 300, 3, 597), clamp(300 - (o.z + d.z * b), 3, 597)]; } last = t; } return null; }

// ------------------------------------------------------------------ pointer
const fingers = new Map(); let moved = 0, two = null, cursor = null;
canvas.oncontextmenu = e => e.preventDefault();
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.offsetX, e.offsetY]); if (fingers.size === 1) moved = 0; else { moved = 99; two = null; } });
canvas.addEventListener('pointermove', e => {
  const p = fingers.get(e.pointerId); if (!p) return; const dx = e.offsetX - p[0], dy = e.offsetY - p[1]; fingers.set(e.pointerId, [e.offsetX, e.offsetY]);
  if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (two) { zoom(two.d / d); pan(m[0] - two.m[0], m[1] - two.m[1]); } two = { d, m }; return; }
  moved += Math.abs(dx) + Math.abs(dy); if (moved < 8) return; tween = null; if (e.buttons === 2 || e.shiftKey) pan(dx, dy); else { C.az -= dx * .32; C.el = flat ? C.el : clamp(C.el + dy * .28, 12, 86); } dirty = true;
});
const lift = e => { if (fingers.delete(e.pointerId) && !fingers.size && moved < 8 && e.type === 'pointerup' && e.button !== 2) { const h = hitAt(e.offsetX, e.offsetY); if (h) tap(...h); } two = null; }; canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', e => { e.preventDefault(); const h = e.deltaY < 0 && hitAt(e.offsetX, e.offsetY); zoom(Math.exp(e.deltaY * .0012)); if (h) { C.tx = mix(C.tx, h[0], .12); C.ty = mix(C.ty, h[1], .12); } }, { passive: false });
function zoom(f) { tween = null; C.d = clamp(C.d * f, 110, 2000); dirty = true; }
function pan(dx, dy) { tween = null; const s = C.d * .00058 * (900 / Hd), a = C.az * RAD, u = -dx * s, v = dy * s / Math.max(.5, Math.sin(C.el * RAD)); C.tx = clamp(C.tx + u * Math.cos(a) + v * Math.sin(a) * -1, 0, 600); C.ty = clamp(C.ty + u * Math.sin(a) + v * Math.cos(a), 0, 600); dirty = true; }
canvas.addEventListener('keydown', e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (k) { e.preventDefault(); cursor = cursor || [C.tx, C.ty]; const a = -C.az * RAD, s = e.shiftKey ? 25 : 8; cursor = [clamp(cursor[0] + (k[0] * Math.cos(a) + k[1] * Math.sin(a)) * s, 3, 597), clamp(cursor[1] + (-k[0] * Math.sin(a) + k[1] * Math.cos(a)) * s, 3, 597)]; tag('cursor', 'Cursor', ...cursor); } if (e.key === 'Enter' && cursor) tap(...cursor); if (e.key === '+' || e.key === '=') zoom(.85); if (e.key === '-') zoom(1.18); });

// ------------------------------------------------------------------ loop
let last = 0, clock = 0;
function frame(now) {
  requestAnimationFrame(frame); if (!ready || !live) return; const dt = Math.min((now - last) / 1000, .1); if (dt < .03 && !fingers.size && !tween) return; last = now;
  if (tween) { const k = clamp((now - tween.t) / tween.ms, 0, 1), e = k < .5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2; for (const q in tween.to) C[q] = mix(tween.from[q], tween.to[q], e); if (k === 1) tween = null; dirty = true; }
  if (play) { runPlay(dt); dirty = true; }
  if (!calm) { blow(dt); dirty = true; } else if (dirty) blow(0.001);
  if (!dirty) return; dirty = false; aim(); R.render(scene, cam); pinTags();
}
const _v = new THREE.Vector3();
function pinTags() { const put = []; for (const k in tags) { const t = tags[k]; _v.copy(V3(t.x, t.y, 1)).project(cam); const x = (_v.x + 1) / 2 * Wd, y = (1 - _v.y) / 2 * Hd; t.el.style.visibility = _v.z < 1 && x > -40 && y > 0 && x < Wd + 40 && y < Hd + 40 ? 'visible' : 'hidden'; let up = 0; for (const o of put) if (Math.abs(o.x - x) < (o.w + t.w) / 2 + 4 && Math.abs(o.y - (y - up)) < 27) up = y - o.y + 29; put.push({ x, y: y - up, w: t.w }); t.el.style.setProperty('--up', up + 'px'); t.el.style.transform = `translate(${(x - t.w / 2).toFixed(1)}px,${(y - 42 - up).toFixed(1)}px)`; } const [u, v] = W.blowTo(S.day.wind); $('needle').setAttribute('transform', `rotate(${(Math.atan2(u, v) / RAD + C.az).toFixed(1)})`); }
const size = () => { const r = $('stage').getBoundingClientRect(); Wd = Math.max(r.width, 10); Hd = Math.max(r.height, 10); R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setSize(Wd, Hd, false); dirty = true; }; const ro = new ResizeObserver(size); ro.observe($('stage'));

// ------------------------------------------------------------------ set the board
const squareOf = (cx, cy, half) => [[cx - half, cy - half], [cx + half, cy - half], [cx + half, cy + half], [cx - half, cy + half], [cx - half, cy - half]];
function board(map, day) {
  const M = W.map(map); S = M.big ? W.look(map, day) : W.solve(map, day); rise = UP * (M.up || 1); uT.every.value = M.every || 10; buildLand(); const am = day.time === 'am'; sun.position.set(am ? 520 : -520, day.season === 3 ? 330 : 420, 340); sun.color.set(am ? 0xffe6c4 : 0xffd3a0); R.shadowMap.needsUpdate = true; wipe();
  $('windtext').textContent = `${day.wind} wind, ${day.mph} mph`; dirty = true;
}
const ICON = { good: '<svg viewBox="0 0 22 22" aria-label="Good"><circle cx="11" cy="11" r="11" fill="#a5d36b"/><path d="M6 11.500l3.500 3.500L16 7.500" fill="none" stroke="#1b2a08" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg>', ok: '<svg viewBox="0 0 22 22" aria-label="So-so"><circle cx="11" cy="11" r="11" fill="#f4c552"/><path d="M6 11h10" stroke="#3a2a00" stroke-width="2.600" stroke-linecap="round"/></svg>', bad: '<svg viewBox="0 0 22 22" aria-label="Bad"><circle cx="11" cy="11" r="11" fill="#ff7a5c"/><path d="M7 7l8 8M15 7l-8 8" stroke="#330b00" stroke-width="2.600" stroke-linecap="round"/></svg>' };
const why = rows => `<ul class="why">${rows.map(([k, a, b]) => `<li>${ICON[k]}<div><b>${a}</b><span>${b}</span></div></li>`).join('')}</ul>`;
const starsOf = p => { const f = p / most(); return f >= .85 ? 3 : f >= .6 ? 2 : f >= .33 ? 1 : 0; }, starText = n => `<span class="stars" aria-label="${n} of 3 stars">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;
const when = d => `${W.SEASON[d.season]}, ${W.MONTH[d.season]}. ${d.time === 'am' ? 'Morning' : 'Evening'}.`, rut = () => S.day.season === 2;
// ground blind, or a tree stand / saddle with a height; remembered between maps
const K = Object.assign({ blind: false, ht: 18 }, store.get('seat', {})), seat = () => K.blind ? 'Your blind' : 'Your stand';
const seatHTML = () => `<div class="row" id="h-seat"><button data-b="1" aria-pressed="${K.blind}">Ground blind</button><button data-b="0" aria-pressed="${!K.blind}">Tree stand or saddle</button></div>${K.blind ? '<small>You shoot from about his height. It works without trees, but your scent stays at nose level.</small>' : `<label class="r" for="h-ht"><span>Height</span><output>${K.ht} ft</output><input type="range" id="h-ht" min="8" max="30" value="${K.ht}"></label><small>You shoot down at him. Higher and closer means a steeper angle and a smaller target. You need a tree within 10 yards.</small>`}`;
function seatOn(again) { $('seat').onclick = e => { const b = e.target.dataset.b; if (b && !!+b !== K.blind) { K.blind = !!+b; store.set('seat', K); again(); } }; const h = $('ht'); if (h) { h.oninput = () => { K.ht = +h.value; h.previousElementSibling.textContent = K.ht + ' ft'; }; h.onchange = () => store.set('seat', K); } }
const PCOL = ['var(--bad)', 'var(--bad)', 'var(--warn)', 'var(--good)'];
const ABOUT = `<details><summary>How it works and sources</summary><p>Every map is made up, but the rules behind the answers come from deer research and hunting guides. The game scores cover, wind, height, food and people for every five yards, then finds the easiest hidden walk between bed and food.</p><p>Real bucks are less tidy. In a Mississippi study of 60 collared bucks, about half of all bedding areas were used only once, and the ones used over and over had one thing in common: thick cover. Use this to pick places to scout, not to skip scouting. Scent is simplified too: real wind swirls behind ridges.</p><ul>
<li><a href="https://fieldandstream.com/stories/hunting/deer-hunting/whitetail-hunting/new-study-whitetail-buck-bedding-areas">Field &amp; Stream: buck bedding study</a></li><li><a href="https://www.outdoorlife.com/new-whitetail-research-that-will-help-you-tag-your-buck/">Outdoor Life: bucks bed below the ridge top, out of the wind</a></li><li><a href="https://realtree.com/deer-hunting/articles/how-mature-bucks-use-the-wind">Realtree: how bucks use wind</a></li><li><a href="https://realtree.com/deer-hunting/articles/scouting-for-deer-with-topo-maps">Realtree: inside corners and benches</a></li><li><a href="https://americanhunter.org/content/how-bucks-use-terrain">American Hunter: saddles</a></li><li><a href="https://mdc.mo.gov/improve-your-property/wildlife-management/deer-management/deer-food-water-needs">Missouri Department of Conservation: deer food</a></li><li><a href="https://www.fieldandstream.com/hunting/best-late-season-deer-foods">Field &amp; Stream: late season food</a></li><li><a href="https://deerassociation.com/4-lessons-learned-from-managing-and-hunting-a-small-property/">National Deer Association: small properties</a></li><li><a href="https://www.nj.gov/dep/fgw/news/2010/bowlaw.htm">New Jersey Fish &amp; Wildlife: bow safety zone</a></li><li><a href="https://mdc.mo.gov/node/240937">Missouri Department of Conservation: stand locations and rising and sinking air</a></li><li><a href="https://www.fieldandstream.com/bobcats/downwind-vs-upwind">Field &amp; Stream: hunting a crosswind</a></li></ul></details>`;

// ------------------------------------------------------------------ puzzles
const ORDER = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 9, 11], acresOf = m => W.MAPS[m].acres || 75, GROUP = [['Small properties', [8, 10, 9]], ['About 75 acres', [0, 1, 2, 3, 4, 5, 6, 7]], ['1,000 acres', [11]]];
// small lots: how far the nearest neighbor's house is, and what that usually means
const lawHTML = M => { if (!M.houses) return ''; let t = ''; if (P.stand) { const d = Math.min(...M.houses.slice(1).map(q => Math.hypot(q[0] - P.stand[0], q[1] - P.stand[1]))); t = `<b>${Math.round(d)} yards to the nearest neighbor’s house.</b> `; } return `<small>${t}Many states set a minimum distance from houses for bows. New Jersey’s is 50 yards (150 feet), and closer than that you need written permission and an elevated stand. Check your state and town rules, and ask the neighbors now about tracking a deer onto their land.</small>`; };
const STEPS = ['Bed', 'Food', 'Route', 'Stand', 'Shot'];
const ASK = [
  () => ['Where is he bedded?', 'Tap the spot where a mature buck would lie down today. Think cover first, then wind.'],
  () => rut() ? ['Where will he look for does?', `It is the rut. Does bed in thick cover near food. Tap where he would walk to smell them without going in.`] : ['Where will he feed?', `Tap the food he wants most in ${W.MONTH[S.day.season]}, at a spot he would dare use before dark.`],
  () => ['How does he get there?', `Tap points along the way he would walk${S.day.time === 'am' ? ' (the line works both ways)' : ''}. Stay hidden, avoid people, take the easy ground.`],
  () => ['Where do you sit?', 'Tap a spot within 25 yards of his route. Keep your scent off his trail until he is in range, and stay out of his bedroom.']];
const CLUE = ['Show slopes out of the wind', 'Scout for sign', 'Scout for sign', 'Show where my scent goes'];
function newPuzzle(map, day) { const big = W.map(map).big; Object.assign(P, { map, day: day || dayOf(map), own: !day, step: 0, phase: big ? 'area' : 'pick', big: big ? map : null, sub: null, area: null, areaGot: null, areaDone: false, got: [null, null, null, null, null], used: [0, 0, 0, 0, 0], bed: null, food: null, way: [], stand: null, sit: null, hit: null }); openPuzzle(true); }
// ---- 1,000 acres: choose which piece to walk in to
function openArea(cam) {
  board(P.big, P.day); if (cam) go(home(), 0); const half = 300 / W.map(P.big).big.s, box = a => squareOf(clamp(a[0], half, 600 - half), clamp(a[1], half, 600 - half), half);
  if (P.area) { drape('mine', box(P.area), '#ffffff', 1.6); tag('me', 'Your 75 acres', ...P.area); }
  if (P.areaDone) { const A = W.areaMap(S.L, P.day.season); paint(uT.heat, uT.on, A.f, v => ss(.5, .95, v / A.top.v) * .8, HUE.bed); drape('his', box([A.top.x, A.top.y]), HUE.bed, 1.8); tag('bed', 'Best 75 acres', A.top.x, A.top.y, HUE.bed); }
  drawArea();
}
function drawArea() {
  const M = W.map(P.big), se = P.day.season, A = P.areaDone && W.areaMap(S.L, se).top; canvas.classList.toggle('pick', !P.areaDone); const list = (t, x, y) => `<div class="sec"><h3>${t}</h3>${why(W.whyArea(S.L, se, x, y))}</div>`;
  $('panel').innerHTML = `<div class="sec"><div id="h-head"><div><h2>${M.name}</h2><p class="dim">1,000 acres. ${when(P.day)}</p></div><button id="h-all">All maps</button></div></div>` + (P.areaDone ? `<div class="sec"><h2>${['Not that piece', 'You can do better', 'Good piece', 'That is where to start'][P.areaGot]}</h2><p class="pts" style="--c:${PCOL[P.areaGot]};font-weight:600">${P.areaGot} of 3 points</p><p>${P.areaGot > 1 ? 'We will hunt the piece you picked.' : 'Orange is the better ground. We will hunt the best piece instead.'}</p><button class="go" id="h-walkin">Walk in</button></div>${list('Your 75 acres', ...P.area)}${P.areaGot < 3 ? list('The best 75 acres', A.x, A.y) : ''}` : `<div class="sec"><h2>Where do you start?</h2><p>Tap to place a 75-acre square, the size of the other maps. Look for thick cover, food and ridges, away from the gates.</p><p class="dim">This map is 2,200 yards across, a mile and a quarter. Each thin line is 40 feet of height.</p><button class="go" id="h-checkarea" ${P.area ? '' : 'disabled'}>Check it</button></div>`) + ABOUT;
  const on = (i, f) => { if ($(i)) $(i).onclick = f; }; on('all', listMaps); on('checkarea', () => { P.areaGot = W.gradeArea(S.L, se, ...P.area); P.areaDone = true; openArea(); $('panel').scrollTop = 0; });
  on('walkin', () => { const s = M.big.s, a = P.areaGot > 1 ? P.area : [A.x, A.y]; P.sub = [a[0] * s - 300, a[1] * s - 300]; P.map = W.piece(P.big, ...P.sub); P.phase = 'pick'; go({ d: 330, tx: a[0], ty: a[1] }, 700); setTimeout(() => openPuzzle(true), calm ? 0 : 720); });
}
function listMaps() { P.phase = P.phase === 'list' ? 'list' : (P.back = P.phase, 'list'); wipe(); drawPuzzle(); $('panel').scrollTop = 0; }
function openPuzzle(cam) {
  if (P.phase === 'area') return openArea(cam);
  board(P.map, P.day); if (cam) go(home(), 0); const s = P.step, shown = P.phase !== 'pick';
  if (P.phase === 'list') return drawPuzzle();
  if (s > 0 || shown) { tag('bed', 'His bed', ...S.bed, HUE.bed); } if (s > 1 || s === 1 && shown) tag('food', rut() ? 'Checking does' : 'Food', ...S.food, S.day.season === 2 ? '#ffd23e' : HUE.food);
  if (s > 2 || s === 2 && shown) drape('his', S.path, HUE.path, 2.1);
  if (s === 0 && P.bed) tag('me', shown ? 'Your pick' : 'Your pick', ...P.bed); if (s === 1 && P.food) tag('me', 'Your pick', ...P.food);
  if (s === 0 && shown) showBeds(); if (s === 1 && shown) showFood(); if (s === 2) mine(); if (s === 3 && P.stand) putStand();
  if (P.used[s]) clueFor(s); if (s === 4 && P.stand) putStand(); if (shown && P.sit) { showAir(P.sit.air); drape('walk', P.sit.walk, '#ffb48a', 1.1, 2); startPuff(...P.stand); }
  drawPuzzle();
}
// taps can start from either end: use whichever order makes the shorter walk
const myWay = () => { const len = p => p.reduce((s, q, i) => i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0), a = [S.bed, ...P.way, S.food], b = [S.bed, ...[...P.way].reverse(), S.food]; return len(b) < len(a) ? b : a; };
const mine = () => { drape('mine', P.way.length ? myWay() : null, '#ffffff', 1.2, 2); P.way.forEach((w, i) => tag('w' + i, i + 1, ...w)); for (let i = P.way.length; i < 9; i++) tag('w' + i); };
const putStand = () => { tag('stand', seat(), ...P.stand, '#ffffff'); showRing(...P.stand); };
function clueFor(s) { if (s === 0) showLee(); if (s === 1 || s === 2) W.sign(S).slice(0, s === 1 ? 2 : 5).forEach((q, i) => tag('sign' + i, q.t, ...q.at, '#d9c7a4')); if (s === 3 && P.stand) { const a = W.scent(S.L, S.day, ...P.stand, 300); showAir(a); startPuff(...P.stand); } }
function tapPuzzle(x, y) {
  if (P.phase === 'area') { if (!P.areaDone) { P.area = [x, y]; openArea(); } return; }
  if (P.phase !== 'pick' || play) return; const s = P.step;
  if (s === 0) { P.bed = [x, y]; tag('me', 'Your pick', x, y); } if (s === 1) { P.food = [x, y]; tag('me', 'Your pick', x, y); } if (s === 2) { if (P.way.length < 8) P.way.push([x, y]); mine(); } if (s === 3) { P.stand = [x, y]; putStand(); if (P.used[3]) clueFor(3); }
  drawPuzzle();
}
function check() {
  const s = P.step; let g = 0; if (s === 3) { P.phase = 'watch'; const r = P.sit = W.sit(S, ...P.stand, false, K.blind); showAir(r.air); startPuff(...P.stand); drape('walk', r.walk, '#ffb48a', 1.1, 2); drawPuzzle(); walk(r, () => { $('call').hidden = false; P.got[3] = Math.max(0, r.pts - P.used[3]); P.phase = 'shown'; if (r.end !== 'shot') { P.got[4] = 0; keepScore(); } drawPuzzle(); $('panel').scrollTop = 0; }); if (narrow()) $('panel').scrollTop = 0; return; }
  if (s === 0) g = W.gradeBed(S, ...P.bed); if (s === 1) g = W.gradeFood(S, ...P.food); if (s === 2) g = W.gradePath(S, myWay()).pts;
  P.raw = g; P.got[s] = Math.max(0, g - P.used[s]); P.phase = 'shown'; openPuzzle(); $('panel').scrollTop = 0;
}
const keepScore = () => { if (!P.own) return; const all = store.get('stars', {}), n = starsOf(total()), at = P.big ?? P.map; if (n >= (all[at] || 0)) { all[at] = n; store.set('stars', all); } };
function takeShot() { Shell.shoot({ stops: stops(P.sit), tree: !P.sit.blind, ht: K.ht, done(pts, key, h) { P.got[4] = pts; P.hit = { key, t: h ? h.t : 'No shot', fatal: h ? h.fatal : 'He walked away', c: h ? h.c : 'warn' }; P.step = 4; keepScore(); Shell.go('hunt'); } }); }
const total = () => P.got.reduce((a, b) => a + (b || 0), 0) + (P.areaGot || 0), most = () => P.big != null ? 18 : 15, WORDS = [['Not today', 'Getting warmer', 'Close', 'That is his bed'], ['Not today', 'Getting warmer', 'Close', 'Right on the food'], ['He would not go that way', 'Partly right', 'Close', 'That is his trail'], []];
function resultHTML(s) {
  const n = P.got[s], pts = `<p class="pts" style="--c:${PCOL[n]};font-weight:600">${n} of 3 points${P.used[s] ? ', after a clue' : ''}</p>`, last = s >= 3;
  if (!last) { const w = s === 1 && rut() ? 'Right where he would check' : WORDS[s][P.raw ?? n]; const his = s === 0 ? W.whyBed(S, ...S.bed) : s === 1 ? W.whyFood(S, ...S.food) : W.whyPath(S, S.path), me = s === 0 ? W.whyBed(S, ...P.bed) : s === 1 ? W.whyFood(S, ...P.food) : W.whyPath(S, myWay()), full = (P.raw ?? n) === 3;
    return `<div class="sec"><h2>${(P.raw ?? n) === 3 ? w : WORDS[s][P.raw ?? n]}</h2>${pts}<div class="row"><button class="go" id="h-next">${['Next: his food', 'Next: his route', 'Next: your stand'][s].replace('his food', rut() ? 'the does' : 'his food')}</button></div></div><div class="sec"><h3>${['Why he beds here', rut() ? 'Why he checks here' : 'Why he feeds here', 'Why he walks here'][s]}</h3>${why(his)}</div>${full && s < 2 ? '' : `<div class="sec"><h3>${s === 2 ? 'Your route' : 'Your pick'}</h3>${why(me)}</div>`}`; }
  const r = P.sit, t = total(), st = starsOf(t), rows = [], end = `<div class="sec"><h3>${t} of ${most()} on this map ${starText(st)}</h3><div class="row"><button class="go" id="h-nextmap">Next map</button><button id="h-again">Try another stand</button></div><div class="row"><button id="h-bestsit">Show a good stand</button></div></div>`;
  if (s === 4) return `<div class="sec"><h2>${P.hit.t}</h2><p class="pts" style="--c:var(--${P.hit.c});font-weight:600">${P.hit.fatal}. ${n} of 3 points</p><p>${n === 3 ? 'You read the ground, beat his nose and made the shot.' : n ? 'You did the hard part. Work on the shot under Shoot.' : 'You got him in range. Practice the shot under Shoot.'}</p></div>${end}`;
  if (r.end === 'nogo') rows.push(['bad', 'Not a stand site', 'Pick solid ground with cover, away from houses and roads.']);
  else if (r.end === 'notree') rows.push(['bad', 'No tree big enough', 'Nothing within 10 yards will hold a stand or saddle. Use a ground blind here, or move to the timber.']);
  else if (r.end === 'offland') rows.push(['bad', 'Outside your line', 'You can only sit inside the white line, unless the neighbor gives you permission.']);
  else if (r.end === 'across') rows.push(['bad', 'He never stepped onto your side', 'You can only shoot him on ground you have permission to hunt.']);
  else { rows.push(r.near <= W.BOW ? ['good', `${Math.max(1, Math.round(r.near))} yards from his trail`, 'Inside bow range.'] : ['bad', `${Math.round(r.near)} yards from his trail`, 'Bow range here is 25 yards.']);
    rows.push(r.end === 'winded' ? ['bad', 'Your scent crossed his trail first', 'He hit it before he was in range. Move so the wind carries it off to the side he does not use.'] : r.end === 'bedwind' ? ['bad', 'Your scent blew into his bed', 'Sit where the wind blows from him to you, or across.'] : r.bustAfter ? ['ok', 'He would smell you a few steps later', 'It works, but only if you shoot before he gets there.'] : ['good', 'Your scent missed his trail', S.day.mph < 6 ? 'In light wind the air also slides up or down the hill. You allowed for it.' : 'The wind carried it away from him.']);
    rows.push(r.toBed < 55 ? ['bad', `${Math.round(r.toBed)} yards from his bed`, 'He hears you climb in and leaves.'] : ['good', `${Math.round(r.toBed)} yards from his bed`, 'Far enough to get in quietly.']); if (r.end === 'seen') rows.push(['bad', 'Out in the open', 'Use a tree or the edge of cover.']); rows.push(r.cross ? ['ok', 'Your walk in crosses his trail', 'You leave scent on the ground right where he walks. Costs a point.'] : ['good', 'Clean walk in', 'You get from the truck to the stand without stepping on his trail.']); }
  return `<div class="sec"><h2>${{ shot: 'He is in range', winded: 'Busted by the wind', bedwind: 'Busted by the wind', bumped: 'You bumped him', seen: 'He saw you', far: 'Out of range', nogo: 'Not a stand site', notree: 'No tree to climb', offland: 'Not your land', across: 'Wrong side of the line' }[r.end]}</h2>${pts}${r.end === 'shot' ? '<div class="row"><button class="go" id="h-toshot">Take the shot</button></div>' : ''}${why(rows)}</div>${r.end === 'shot' ? '' : end}`;
}
function drawPuzzle() {
  const M = W.map(P.map), s = P.step; canvas.classList.toggle('pick', P.phase === 'pick');
  if (P.phase === 'list') { $('panel').innerHTML = `<div class="sec"><h2>Pick a map</h2><div id="h-maps"></div><button id="h-rand" class="go">Surprise me</button><small>A random map with a new wind, season and time of day. The answers change every time.</small></div>${ABOUT}`; mapGrid('puzzle'); $('rand').onclick = () => { const m = Math.random() * 11 | 0, Q = W.map(m), pk = a => a[Math.random() * a.length | 0]; newPuzzle(m, { season: pk(Q.seasons), time: pk(['am', 'pm']), wind: pk(Q.winds), mph: 3 + (Math.random() * 10 | 0) }); }; return; }
  const [q, h] = s < 4 ? ASK[s]() : [], have = [P.bed, P.food, P.way.length, P.stand][s];
  const steps = `<ol id="h-steps">${STEPS.map((t, i) => `<li class="${P.got[i] != null && (i < s || P.phase === 'shown') ? 'done' : i === s ? 'on' : ''}" style="--k:${PCOL[P.got[i] ?? 0]}"><span>${i === 1 && rut() ? 'Does' : t}</span><b>${P.got[i] ?? ''}</b></li>`).join('')}</ol>`;
  let html = `<div class="sec"><div id="h-head"><div><h2>${M.name}</h2><p class="dim">${P.big != null ? 'Your 75 of 1,000 acres. ' : M.acres ? M.acres + ' acres. ' : ''}${when(P.day)}</p></div><button id="h-all">All maps</button></div>${steps}</div>`;
  if (P.phase === 'pick') html += `<div class="sec"><h2>${q}</h2><p>${h}</p>${s === 0 && P.own ? `<p class="dim">${M.tip}</p>` : ''}${s === 3 ? seatHTML() + lawHTML(M) : ''}<div class="row"><button class="go" id="h-check" ${have ? '' : 'disabled'}>${s === 3 ? 'Hunt it' : 'Check it'}</button>${s === 2 ? `<button id="h-undo" ${P.way.length ? '' : 'disabled'}>Undo</button>` : ''}</div>${P.used[s] ? `<small>Clue used: ${CLUE[s].toLowerCase()}.${s === 1 || s === 2 ? ' The tan labels are sign he left on his route.' : s === 0 ? ' Pale blue slopes face away from the wind.' : ' Pink is your scent. Move the stand to see it change.'}</small>` : `<button id="h-clue" ${s === 3 && !P.stand ? 'disabled' : ''}>Clue: ${CLUE[s].toLowerCase()} (costs 1 point)</button>`}</div>${ABOUT}`;
  else if (P.phase === 'watch') html += `<div class="sec"><h2>Sit still</h2><p>Pink is your scent. The dashed line is your walk in from the truck.</p></div>`;
  else html += resultHTML(s) + ABOUT;
  $('panel').innerHTML = html;
  const on = (i, f) => { if ($(i)) $(i).onclick = f; }; on('all', listMaps); if (P.phase === 'pick' && s === 3) seatOn(() => { if (P.stand) putStand(); drawPuzzle(); }); on('check', check); on('undo', () => { P.way.pop(); mine(); drawPuzzle(); }); on('clue', () => { P.used[s] = 1; clueFor(s); drawPuzzle(); });
  on('next', () => { P.step++; P.phase = 'pick'; P.raw = null; openPuzzle(); $('panel').scrollTop = 0; }); on('nextmap', () => newPuzzle(ORDER[(ORDER.indexOf(P.big ?? P.map) + 1) % ORDER.length])); on('toshot', takeShot); on('again', () => { P.step = 3; P.phase = 'pick'; P.stand = P.sit = P.hit = null; P.got[3] = P.got[4] = null; openPuzzle(true); });
  on('bestsit', () => { let b = W.bestSit(S, K.blind); if (!b || b.end !== 'shot') b = W.bestSit(S, !K.blind) || b; if (!b) return; tag('stand'); tag('good', 'Good stand', b.x, b.y, '#a5d36b'); showAir(b.air); startPuff(b.x, b.y); showRing(b.x, b.y); drape('walk', b.walk, '#ffb48a', 1.1, 2); $('call').hidden = false; $('call').textContent = (b.blind ? 'Ground blind. ' : 'Tree stand or saddle. ') + 'Watch where the scent goes.'; go({ ...home(), d: 520, tx: b.x, ty: b.y }); });
}
function thumb(cv, m) { const M = W.map(m), w = cv.width = 128, h = cv.height = 80, g = cv.getContext('2d'), im = g.createImageData(w, h), cover = (x, y) => { let t = M.base; for (const [k, f] of M.paint) if (f(x, y) < 0) t = k; return t; }; const H = (i, j) => M.h(i / w * 600, 487 - j / h * 375); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = H(i, j), l = clamp(1 + (H(i + 1, j) - a) * .1 - (H(i, j + 1) - a) * .06, .6, 1.4), c = Math.floor(a / 20) !== Math.floor(H(i + 1, j) / 20) || Math.floor(a / 20) !== Math.floor(H(i, j + 1) / 20) ? .62 : 1, t = rgb(TINT[cover(i / w * 600, 487 - j / h * 375)][M.season]), q = (j * w + i) * 4; for (let k = 0; k < 3; k++) im.data[q + k] = t[k] * l * c; im.data[q + 3] = 255; } g.putImageData(im, 0, 0); }
function mapGrid(kind) {
  const st = store.get('stars', {}), cur = kind === 'puzzle' ? -1 : W.map(X.map).sub ? 11 : X.map, card = i => { const M = W.MAPS[i]; return `<button data-i="${i}" ${kind === 'puzzle' ? '' : `aria-pressed="${i === cur}"`}><canvas></canvas><span>${M.name}</span><small>${M.acres && M.acres < 75 ? M.acres + ' acres. ' : ''}${W.SEASON[M.season]}</small>${kind === 'puzzle' ? `<small>${starText(st[i] || 0)}</small>` : ''}</button>`; };
  $('maps').innerHTML = GROUP.map(([t, l]) => `<h3>${t}</h3>${l.map(card).join('')}`).join('');
  for (const b of $('maps').querySelectorAll('button')) { const i = +b.dataset.i; thumb(b.firstChild, i); b.onclick = () => kind === 'puzzle' ? newPuzzle(i) : (X.map = i, X.day = dayOf(i), X.spot = X.sit = null, openExplore(true), $('panel').scrollTop = 0); }
}

// ------------------------------------------------------------------ explore
const SIZES = [2, 5, 10, 20, 40];
const LAYER = {
  bed: ['Beds', 'Where he beds', 'Orange is where a mature buck would lie down today. Turn the wind and watch it move to the other side of the hill.', ['Thick cover comes first. In collar studies it is the one thing the best bedding areas share.', 'On a hill he lies on the side out of the wind, a little below the top. Wind over his back covers what he cannot see.', 'On flat ground he uses the downwind edge of thick cover, looking out.', 'He wants distance from roads, houses and parked trucks.']],
  food: ['Food', 'Where he feeds', 'Green is what he wants to eat right now. Change the season and watch it jump.', ['September: green fields such as soybeans, clover and alfalfa.', 'October: white oak acorns pull deer off the fields.', 'Rut: he follows does, so yellow marks the downwind edge of doe bedding instead.', 'January: standing corn, leftover beans, green plots and woody browse.', 'By daylight he stays close to cover. The middle of the field is for after dark.']],
  path: ['Route', 'How he travels', 'The pale line is his easiest hidden walk between bed and food.', ['He walks edges, where two kinds of cover meet, just inside the thicker side.', 'In hills he uses saddles to cross ridges and benches to follow them.', 'Creek crossings, gaps between ponds and strips of woods squeeze him into one spot. Those are your best stands.', 'He goes around open ground, houses and deep water.']],
  acres: ['Acres', 'How big is it?', 'Tap to lay a property on the map. The white line is what you could hunt.', ['The deer do not know where the lines are. Most live on far more ground than a small property holds.', 'On a few acres you are hunting a crossing, not a deer’s home. One good trail beats ten pretty acres.', 'The smaller the place, the fewer winds you can hunt it on. Wait for the right one.', 'Go in rarely. One blown sit on two acres can end it for weeks.']],
  scent: ['Scent', 'Where your scent goes', 'Tap anywhere to hang a stand. Pink is where he would smell you.', ['Wind carries it away from you in a widening cone.', 'In the evening cool air sinks and pulls your scent downhill. As the morning warms up it rises.', 'The lighter the wind, the more the hill takes over. Try 3 mph on The clearcut.', 'Sit crosswind of his trail, so your scent blows off to one side.']]
};
// how much of his day passes over a square of this many acres, and how many spots on it would work
function plot(cx, cy, ac) { const half = Math.sqrt(ac * 4840) / 2, x = clamp(cx, half, 600 - half), y = clamp(cy, half, 600 - half), box = [x - half, y - half, x + half, y + half], yards = Math.round(S.path.filter(p => W.inside(box, ...p)).length * 4 / 10) * 10; let ok = 0; S.path.forEach((p, i) => { if (i % 3 || i < 6 || !W.inside(box, ...p)) return; for (const k of [0, 1, 2, 3, 4, 5]) { const a = p[0] + 18 * Math.cos(k * 1.047), b = p[1] + 18 * Math.sin(k * 1.047); if (W.inside(box, a, b) && ok < 60 && W.sit(S, a, b, true, K.blind).end === 'shot') ok++; } }); return { x, y, half, side: Math.round(half * 2), yards, ok, bed: W.inside(box, ...S.bed), food: W.inside(box, ...S.food) }; }
function openBig(cam) {
  board(X.map, X.day); if (cam) go(home(), 0); const s = S.L.M.big.s, c = X.spot || [270, 330]; for (const [n, a, t] of [['z1', 75, '#ffffff'], ['z2', 20, HUE.path], ['z3', 2, HUE.bed]]) { const h = Math.sqrt(a * 4840) / 2 / s, x = clamp(c[0], 82, 518), y = clamp(c[1], 82, 518); drape(n, squareOf(x, y, h), t, a > 50 ? 1.6 : 1.1); tag(n, a + ' acres', x + (a > 50 ? -h : h), y + h, t); }
  canvas.classList.add('pick'); $('panel').innerHTML = `<div class="sec"><h2>1,000 acres, to scale</h2><p>This block is 2,200 yards on a side, a mile and a quarter. The squares show 75, 20 and 2 acres on the same ground. Tap to move them.</p><button class="go" id="h-dive">Look closer at this 75 acres</button></div><div class="sec"><h3>This 75 acres</h3>${why(W.whyArea(S.L, X.day.season, ...c))}</div><div class="sec"><h3>What to know</h3><ul class="why">${['Big woods deer are spread out. Finding the right piece matters more than the perfect tree.', 'Start with thick cover near food, then look for ridges, points and saddles between them.', 'Most hunters stay close to the gate. Go farther, or find a pocket everyone walks past.'].map(t => `<li><svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="4.5" fill="${HUE.bed}"/></svg><div>${t}</div></li>`).join('')}</ul></div><div class="sec"><h3>Maps</h3><div id="h-maps"></div></div>${ABOUT}`; mapGrid('explore');
  $('dive').onclick = () => { X.map = W.piece(11, c[0] * s - 300, c[1] * s - 300); X.spot = X.sit = null; openExplore(true); $('panel').scrollTop = 0; };
}
function openExplore(cam) {
  if (W.map(X.map).big) return openBig(cam);
  board(X.map, X.day); if (cam) go(home(), 0); const l = X.layer; tag('bed', 'His bed', ...S.bed, HUE.bed); tag('food', rut() ? 'Checking does' : 'Food', ...S.food, rut() ? '#ffd23e' : HUE.food); if (l === 'bed') showBeds(); if (l === 'food') showFood(); if (l === 'path' || l === 'scent' || l === 'acres') drape('his', S.path, HUE.path, 2.1);
  X.plot = null; if (l === 'acres') { const c = X.spot || S.path[S.path.length >> 1], q = X.plot = plot(...c, X.ac || 5); drape('own'); tag('own'); drape('plot', squareOf(q.x, q.y, q.half), '#ffffff', 1.7); tag('me', `${X.ac || 5} acres`, q.x - q.half, q.y + q.half, '#ffffff'); }
  else if (X.spot) { if (l === 'scent') { X.sit = W.sit(S, ...X.spot, false, K.blind); showAir(X.sit.air); startPuff(...X.spot); showRing(...X.spot); drape('walk', X.sit.walk, '#ffb48a', 1.1, 2); tag('me', seat(), ...X.spot, '#ffffff'); } else if (l !== 'path') tag('me', 'This spot', ...X.spot); } drawExplore();
}
function drawExplore() {
  canvas.classList.add('pick'); const l = X.layer, L = LAYER[l], d = X.day, sp = X.spot, keep = $('panel').scrollTop; let spot = '';
  if (sp && l === 'bed') spot = `<div class="sec"><h3>Would he bed here?</h3>${why(W.whyBed(S, ...sp))}</div>`; if (sp && l === 'food') spot = `<div class="sec"><h3>${rut() ? 'Would he check here?' : 'Would he feed here?'}</h3>${why(W.whyFood(S, ...sp))}</div>`;
  if (sp && l === 'scent' && X.sit) { const r = X.sit; spot = `<div class="sec"><h3>${{ shot: 'This stand works', winded: 'He smells you first', bedwind: 'Your scent reaches his bed', bumped: 'Too close to his bed', seen: 'Too open', far: `${Math.round(r.near)} yards away, too far for a bow`, nogo: 'Not a stand site', notree: 'No tree here. Try a ground blind', offland: 'Outside your land', across: 'In range, but on the neighbor’s side' }[r.end]}</h3>${NOSIT.has(r.end) ? '' : '<button class="go" id="h-watch">Watch him walk</button>'}</div>`; }
  if (l === 'acres' && X.plot) { const q = X.plot, ac = X.ac || 5; spot = `<div class="sec"><div class="row" id="h-sizes">${SIZES.map(n => `<button data-n="${n}" aria-pressed="${n === ac}">${n}</button>`).join('')}<button data-n="1000">1,000</button></div><h3>${ac} acres, ${q.side} by ${q.side} yards</h3>${why([q.yards ? ['good', `He walks ${q.yards} yards of it`, 'That is the stretch where you could catch him.'] : ['bad', 'He never crosses it', 'Good looking or not, he goes around. Try moving it onto his route.'], q.ok ? [q.ok > 8 ? 'good' : 'ok', q.ok > 8 ? 'Plenty of places to sit' : `Only ${q.ok} good spot${q.ok > 1 ? 's' : ''} to sit`, `With today’s wind, using a ${K.blind ? 'ground blind' : 'tree stand or saddle'}.`] : q.yards ? ['bad', 'Nowhere to sit today', 'Wrong wind, no cover or too close to his bed. Wait for another day.'] : null, q.bed || q.food ? ['good', q.bed && q.food ? 'He beds and feeds here' : q.bed ? 'He beds here' : 'He feeds here', q.bed ? 'Stay out of the bedding cover or you lose him.' : 'A reason for him to come to you.'] : ['ok', 'Just passing through', 'His bed and his food are both on someone else’s land.']].filter(Boolean))}</div>`; }
  if (l === 'path') spot = `<div class="sec"><h3>Why he walks here</h3>${why(W.whyPath(S, S.path))}</div>`;
  $('panel').innerHTML = `<div class="sec"><div class="row" id="h-lay">${Object.keys(LAYER).map(k => `<button data-k="${k}" aria-pressed="${k === l}">${LAYER[k][0]}</button>`).join('')}</div><h2>${L[1]}</h2><p>${L[2]}</p>${l === 'scent' ? seatHTML() : ''}</div>${spot}<div class="sec"><div id="h-dialrow"><svg id="h-dial" viewBox="-66 -66 132 132" tabindex="0" role="slider" aria-label="Wind direction" aria-valuemin="0" aria-valuemax="7" aria-valuenow="${W.DIRS.indexOf(d.wind)}" aria-valuetext="Wind from the ${W.WORD[d.wind]}"><circle r="65" fill="#4a3f36"/><circle r="45" fill="#3b322b"/>${W.DIRS.map((n, i) => { const a = i * 45 * RAD; return `<text x="${(Math.sin(a) * 55).toFixed(1)}" y="${(-Math.cos(a) * 55 + 5).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="600" fill="${n === d.wind ? '#bfe6ff' : '#c3b6a5'}">${n}</text>`; }).join('')}<g transform="rotate(${W.DIRS.indexOf(d.wind) * 45})"><path d="M0 -38V30M-11 17L0 31L11 17" fill="none" stroke="#bfe6ff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g></svg><div style="display:grid;gap:10px"><p style="font-weight:500">Wind from the ${W.WORD[d.wind]}</p><label class="r" for="h-mph"><span>Speed</span><output>${d.mph} mph</output><input type="range" id="h-mph" min="2" max="18" value="${d.mph}"></label></div></div><div id="h-seasons">${W.SEASON.map((s, i) => `<button data-s="${i}" aria-pressed="${i === d.season}">${s}</button>`).join('')}</div><div class="row" id="h-times"><button data-t="am" aria-pressed="${d.time === 'am'}">Morning</button><button data-t="pm" aria-pressed="${d.time === 'pm'}">Evening</button></div></div><div class="sec"><h3>What to know</h3><ul class="why">${L[3].map(t => `<li><svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="4.500" fill="${{ bed: HUE.bed, food: HUE.food, path: HUE.path, scent: HUE.scent, acres: '#ffffff' }[l]}"/></svg><div>${t}</div></li>`).join('')}</ul></div><div class="sec"><h3>Maps</h3><div id="h-maps"></div></div>${ABOUT}`;
  mapGrid('explore'); $('panel').scrollTop = keep; if ($('sizes')) $('sizes').onclick = e => { const n = +e.target.dataset.n; if (n === 1000) { X.map = 11; X.day = dayOf(11); X.spot = null; openExplore(true); $('panel').scrollTop = 0; } else if (n) { X.ac = n; openExplore(); } };
  $('lay').onclick = e => { const k = e.target.dataset.k; if (k) { X.layer = k; X.spot = X.sit = null; $('panel').scrollTop = 0; openExplore(); } }; $('seasons').onclick = e => { if (e.target.dataset.s) { d.season = +e.target.dataset.s; openExplore(); } }; $('times').onclick = e => { if (e.target.dataset.t) { d.time = e.target.dataset.t; openExplore(); } };
  $('mph').oninput = e => { d.mph = +e.target.value; e.target.previousElementSibling.textContent = d.mph + ' mph'; }; $('mph').onchange = () => openExplore();
  const D = $('dial'), set = e => { const r = D.getBoundingClientRect(), i = (Math.round(Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) / RAD / 45) + 8) % 8; if (W.DIRS[i] !== d.wind) { d.wind = W.DIRS[i]; openExplore(); } }; D.onpointerdown = set; D.onkeydown = e => { const k = { ArrowLeft: 7, ArrowDown: 7, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (k) { e.preventDefault(); d.wind = W.DIRS[(W.DIRS.indexOf(d.wind) + k) % 8]; openExplore(); $('dial').focus(); } };
  if (l === 'scent') seatOn(() => openExplore());
  if ($('watch')) $('watch').onclick = () => walk(X.sit, () => { go(wasView); });
}

// ------------------------------------------------------------------ field guide
const TERMS = [
  ['Out of the wind', 'The side of a hill facing away from the wind, also called the leeward side. Bucks bed here, near the top.', 0, 395, 312, { az: -20, el: 32, d: 380 }, 'lee'],
  ['Point', 'A finger of high ground that drops off on three sides. He can see and leave three ways. On a map the lines make a U.', 5, 318, 262, { az: 28, el: 34, d: 430 }],
  ['Saddle', 'The low spot between two high ones. Deer cross a ridge here to stay off the skyline. The lines look like an hourglass.', 1, 312, 300, { az: -72, el: 27, d: 470 }],
  ['Bench', 'A flat shelf partway up a hill. Easy walking, so trails follow it. The lines spread apart, then bunch up again.', 7, 200, 335, { az: -62, el: 24, d: 360 }, 'bare'],
  ['Edge', 'Where two kinds of cover meet, such as a strip of woods beside a field. Deer walk just inside the thicker side.', 2, 300, 345, { az: -15, el: 36, d: 380 }],
  ['Inside corner', 'Where a field or clearcut bites into the woods in an L. Cutting across the corner is the short way that stays hidden.', 7, 366, 388, { az: -28, el: 46, d: 360 }],
  ['Pinch', 'Anything that squeezes deer into a narrow gap, like woods between two ponds. A great place for a stand.', 6, 300, 250, { az: -60, el: 38, d: 400 }],
  ['Creek crossing', 'Shallow water and low banks. Deer use the same spots over and over, and leave tracks you can find.', 2, 166, 330, { az: -40, el: 36, d: 300 }],
  ['Island', 'A dry bump in a swamp or marsh. Thick, quiet and ringed with an alarm. Hunted bucks love it.', 3, 285, 330, { az: 10, el: 34, d: 400 }],
  ['Sinking air', 'After the sun drops, cold air slides down the hill and takes your scent with it. In the morning it reverses as the ground warms.', 7, 215, 385, { az: -30, el: 32, d: 480 }, 'air']
];
function openGuide() {
  const t = TERMS[Gd.term], [n, , m, x, y, view, extra] = t, d = dayOf(m); if (extra === 'air') { d.mph = 2; d.time = 'pm'; } board(m, d); setTrees(extra !== 'bare'); tag('truck'); tag('term', n, x, y, HUE.bed); if (extra === 'lee') showLee(); if (extra === 'air') { showAir(W.scent(S.L, S.day, x, y, 300)); startPuff(x, y); tag('term', 'Your stand', x, y, '#ffffff'); } if (n === 'Saddle' || n === 'Pinch' || n === 'Creek crossing' || n === 'Edge') drape('his', S.path, HUE.path, 1.6);
  go({ ...view, tx: x, ty: y, d: view.d * (Wd < 520 ? 1.35 : 1) }, 900); canvas.classList.remove('pick');
  $('panel').innerHTML = `<div class="sec"><h2>Map words worth knowing</h2><p>Tap one to fly to it. Then press Map to see how the same spot looks as contour lines. Each thin line is 10 feet of height. Close together means steep.</p><div id="h-terms">${TERMS.map((t, i) => `<button data-i="${i}" aria-pressed="${i === Gd.term}"><b>${t[0]}</b><span>${t[1]}</span></button>`).join('')}</div></div>${ABOUT}`; $('terms').onclick = e => { const b = e.target.closest('button'); if (b) { const s = $('panel').scrollTop; Gd.term = +b.dataset.i; if (flat) { flat = false; views(); } openGuide(); $('panel').scrollTop = s; } };
}

// ------------------------------------------------------------------ frame around it all
function tap(x, y) { if (play) return; cursor = [x, y]; if (mode === 'puzzle') tapPuzzle(x, y); if (mode === 'explore' && X.layer !== 'path') { X.spot = [x, y]; openExplore(); $('panel').scrollTop = 0; } }
function setMode(m) { mode = m; play = null; if (m !== 'guide') setTrees(!flat); if (flat && m === 'guide') { flat = false; } views(); if (m === 'puzzle') { if (P.phase === 'watch') { P.phase = 'pick'; P.sit = null; } openPuzzle(true); } if (m === 'explore') openExplore(true); if (m === 'guide') openGuide(); $('panel').scrollTop = 0; }
const views = () => { $('v3d').setAttribute('aria-pressed', !flat); $('vmap').setAttribute('aria-pressed', flat); $('vtree').setAttribute('aria-pressed', trees); };
const setFlat = f => { flat = f; views(); const g = mode === 'guide' && TERMS[Gd.term]; go(g ? f ? { az: 0, el: 89.5, d: g[5].d * 1.5, tx: g[3], ty: g[4] } : { ...g[5], tx: g[3], ty: g[4] } : home()); setTrees(!f); };
const setTrees = t => { trees = t; wood.forEach(m => m.visible = t); R.shadowMap.needsUpdate = true; views(); dirty = true; };
$('v3d').onclick = () => setFlat(false); $('vmap').onclick = () => setFlat(true); $('vtree').onclick = () => setTrees(!trees);
let boot = null;
const load1 = async (saved, m) => {
  saved = saved || {}; if (saved.P) Object.assign(P, saved.P, { sit: null }); if (P.sub) P.map = W.piece(P.big, ...P.sub); else if (P.map > 99) P.map = 0; if (P.phase === 'watch' || P.step > 3 || P.step === 3 && P.phase === 'shown') { P.step = 3; P.phase = 'pick'; P.got[3] = P.got[4] = null; } if (saved.X) Object.assign(X, saved.X, { sit: null, plot: null }); if (X.map > 99) X.map = 11; if (saved.term) Gd.term = saved.term;
  await new Promise(r => setTimeout(r, 30)); try { makeDeer(await (await fetch('buck-small.json')).json()); } catch (e) { $('loadtext').textContent = 'The map did not load. Reload the page to try again.'; throw e; }
  size(); setMode(m); ready = true; $('load').remove(); requestAnimationFrame(frame);
};
window.HuntApp = {
  boot: (saved, m) => boot = boot || load1(saved, m),
  show(on) { live = on; if (on) { size(); dirty = true; } },
  async setMode(m) { const first = !ready; await boot; if (!(first && m === mode)) setMode(m); },
  save: () => JSON.parse(JSON.stringify({ P: { ...P, sit: null }, X: { ...X, sit: null }, term: Gd.term }))
};
window.__t = { P, X, C, W, go, tap, get S() { return S; }, get play() { return play; } };
}
