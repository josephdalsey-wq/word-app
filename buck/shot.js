{
const $ = id => document.getElementById('s-' + id), { clamp, trace, judge } = Anatomy, RAD = Math.PI / 180, IN = 2.54, YD = 91.44, FT = 30.48;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const css = { good: 'var(--good)', warn: 'var(--warn)', bad: 'var(--bad)' };

// ------------------------------------------------------------------ what each hit means
const HITS = {
  heart: { t: 'Heart', fatal: 'Fatal, fast', c: 'good', b: 'He is usually down within a hundred yards or so.', sign: 'Bright red blood, plenty of it. Often a hard, low sprint.', wait: '30 minutes, unless you watch him fall.' },
  double: { t: 'Both lungs', fatal: 'Fatal, fast', c: 'good', b: 'This is the hit you are after. He can go down in under a minute.', sign: 'Pink, frothy blood with bubbles.', wait: '30 minutes, unless you watch him fall.' },
  artery: { t: 'Major artery', fatal: 'Fatal, fast', c: 'good', b: 'The big vessels off the heart run just under the spine. Deadly, but far too small to aim for.', sign: 'Heavy, bright red blood.', wait: '30 minutes.' },
  spine: { t: 'Spine', fatal: 'Fatal, but only with a second arrow', c: 'warn', b: 'He drops where he stands, often still alive. It usually means you hit high.', sign: 'Falls at the shot and cannot get up.', wait: 'None. Put a second arrow through the lungs right away.' },
  brain: { t: 'Brain', fatal: 'Fatal, instantly', c: 'warn', b: 'Lucky. The brain is fist-sized, behind heavy bone and always moving. Never aim here with a bow.', sign: 'Drops at the shot.', wait: 'None.' },
  lungliver: { t: 'One lung and liver', fatal: 'Fatal, slower', c: 'warn', b: 'He dies, but it can take hours. You were too far back or the angle carried the arrow away from the second lung.', sign: 'Mixed blood: some pink, some dark red.', wait: 'At least 4 hours. 6 is better.' },
  single: { t: 'One lung', fatal: 'Could go either way', c: 'warn', b: 'A deer can run a long way on one lung and some survive. The arrow missed the far lung because of angle, height or bone.', sign: 'Pink blood that starts well, then thins out.', wait: 'Advice runs from 30 minutes to 8 hours or more. Unless you see him down, give it the long wait.' },
  liver: { t: 'Liver', fatal: 'Fatal, slow', c: 'warn', b: 'He will die, usually in hours. You hit a few inches too far back.', sign: 'Dark red or maroon blood. He may walk off hunched.', wait: 'At least 4 hours. 6 is better. Pushing him early is how these get lost.' },
  gut: { t: 'Stomach or guts', fatal: 'Fatal, very slow', c: 'bad', b: 'He will die, but it can take most of a day. Well back of the vitals.', sign: 'Green or brown matter and a foul smell on the arrow. Little blood.', wait: '10 to 12 hours. Back out quietly.' },
  kidney: { t: 'Kidney', fatal: 'Fatal, fast', c: 'warn', b: 'Lots of blood flow here, so it kills quickly, but it is a high, far-back miss that got lucky.', sign: 'Heavy, dark to bright red blood.', wait: '30 minutes or more.' },
  neck: { t: 'Neck artery', fatal: 'Fatal, fast', c: 'warn', b: 'Lucky. The artery is about as wide as a pencil and the rest of the neck is muscle and bone.', sign: 'Spraying bright red blood.', wait: '30 minutes.' },
  femoral: { t: 'Leg artery', fatal: 'Fatal, fast', c: 'warn', b: 'The big artery in the ham bleeds out fast, but you missed the vitals by feet. Never a target.', sign: 'Heavy bright red blood right away.', wait: '30 minutes, then follow it.' },
  windpipe: { t: 'Windpipe', fatal: 'Could go either way', c: 'warn', b: 'No major artery cut. Some deer die, some recover.', sign: 'A little frothy blood.', wait: 'Several hours.' },
  shoulder: { t: 'Shoulder bone', fatal: 'Likely survives', c: 'bad', b: 'The arrow stopped in the shoulder and never reached the chest cavity. Too far forward.', sign: 'A loud crack and shallow arrow. Bright blood that dries up.', wait: '30 minutes, then follow it. Be ready for another shot.' },
  bone: { t: 'Leg, hip or skull bone', fatal: 'Likely survives', c: 'bad', b: 'Heavy bone stopped the arrow away from anything vital.', sign: 'A loud crack, bone chips, light blood.', wait: 'Follow soon and be ready for another shot.' },
  muscle: { t: 'Muscle only', fatal: 'Likely survives', c: 'bad', b: 'Nothing vital was cut. Most of these deer heal.', sign: 'Bright blood that fades to drops, then stops.', wait: '30 minutes, then follow every drop until you are sure.' },
  miss: { t: 'Clean miss', fatal: 'Not touched', c: 'warn', b: 'No contact. Better than a bad hit.', sign: 'Clean arrow, no hair, no blood.', wait: 'Check the ground where he stood anyway.' }
};
const PART = { heart: ['Heart', '#d8352f'], vessels: ['Main vessels', '#e8564a'], lungR: ['Right lung', '#f0a09c'], lungL: ['Left lung', '#f0a09c'], liver: ['Liver', '#a4483f'], rumen: ['Stomach', '#a9a565'], intestines: ['Intestines', '#d9b18a'], kidneys: ['Kidney', '#b65a4a'], neckVessels: ['Neck artery', '#e8564a'], trachea: ['Windpipe', '#c9d6d6'], femoral: ['Leg artery', '#e8564a'], brain: ['Brain', '#e6beb6'], spine: ['Spine', '#efe5cc'], scapula: ['Shoulder blade', '#efe5cc'], shoulderBone: ['Upper leg bone', '#efe5cc'], legBone: ['Leg bone', '#efe5cc'], pelvis: ['Hip bone', '#efe5cc'], skull: ['Skull', '#efe5cc'] };

// ------------------------------------------------------------------ state
const S = { mode: 'explore', gun: false, head: 'fixed', az: 100, tree: true, ht: 18, yd: 20, xray: 78, zone: true, tags: true, free: false, zoom: 1, layers: { heart: 1, lungs: 1, liver: 1, guts: 1, vessels: 1, bone: 1 } };
const G = { shoot: null, read: null };
let shot = null, best = null, zoneInfo = null, ready = false, dirty = true, live = false;

const weapon = () => S.gun ? 'firearm' : S.head, maxYd = () => S.gun ? 200 : 40;
const GUN = {                                                             // what changes when it is a bullet
  double: { b: 'This is the hit you are after. The wound is wider than an arrow makes, so blood pressure drops fast.', wait: '15 to 30 minutes, unless you watch him fall.' },
  single: { t: 'One lung', fatal: 'Usually fatal, not always fast', b: 'A bullet does more damage than an arrow here, but the second lung kept working. He can still cover a lot of ground.', wait: 'At least an hour, longer if the blood is thin.' },
  spine: { fatal: 'Fatal, but be ready to shoot again', b: 'He drops where he stands. A bullet here often kills outright, but it means you hit high.', wait: 'None. Reload, watch him and shoot again if he moves.' },
  brain: { b: 'Instant, but a tiny moving target. A near miss breaks a jaw and he dies slowly. Aim for the chest.' },
  shoulder: { b: 'The bullet broke shoulder bone but missed the heart and lungs. He may go down and get back up.', sign: 'Hard stumble, bone chips, bright blood.', wait: 'Reload and shoot again if you can. If he runs, wait 30 minutes and follow.' },
  bone: { b: 'It broke bone away from anything vital.', wait: 'Reload and shoot again if you safely can.' },
  neck: { b: 'Fatal, but the neck is mostly muscle around a small target. The chest is a far better aim.' },
  muscle: { sign: 'He may flinch or run. Bright blood that fades to drops.' }
};
const MECH = { shoulder: { b: 'The arrow stopped in the shoulder. Wide blades use up energy, so a mechanical head gives up sooner on bone than a fixed one.' } };
const hit = k => ({ ...HITS[k], ...((S.gun ? GUN : S.head === 'mechanical' ? MECH : {})[k] || {}) });

// ------------------------------------------------------------------ scene
const canvas = $('view');
THREE.ColorManagement.legacyMode = false;                                 // hex colours are what you see on screen
let R; try { R = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch (e) { $('loadtext').textContent = 'This browser has 3D graphics turned off. Try another browser or device.'; $('bar').parentNode.hidden = true; throw e; }
R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), MIST = 0xcfc6b5; scene.background = new THREE.Color(MIST); scene.fog = new THREE.Fog(MIST, 1400, 7200);
const cam = new THREE.PerspectiveCamera(20, 1, 20, 12000), T0 = new THREE.Vector3(16, 74, 0);
const sun = new THREE.DirectionalLight(0xffdcae, 1.75); sun.position.set(260, 430, 330); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .8;
Object.assign(sun.shadow.camera, { left: -190, right: 190, top: 190, bottom: -190, near: 100, far: 1000 });
const fill = new THREE.DirectionalLight(0xc4d4ee, .5); fill.position.set(-200, 260, -340);
const hemi = new THREE.HemisphereLight(0xdfe6ee, 0x6a5540, .62); scene.add(sun, fill, hemi); let grass = null;

function noiseTex(size, base, spots, rep) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, size, size);
  for (const [n, cols, l, w] of spots) for (let i = 0; i < n; i++) { x.strokeStyle = pick(cols); x.lineWidth = w; const a = Math.random() * 6.3, px = Math.random() * size, py = Math.random() * size; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l, py + Math.sin(a) * l, px + Math.cos(a + .6) * l * 1.5, py + Math.sin(a + .6) * l * 1.5); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
}
const ground = new THREE.Mesh(new THREE.CircleGeometry(27000, 48), new THREE.MeshStandardMaterial({ roughness: 1, map: noiseTex(1024, '#6b5638', [[6500, ['#7d6643', '#5a4630', '#866c44', '#4f3d2a', '#7a5230', '#8a643b'], 9, 5], [3000, ['#9a8154', '#66552f', '#43341f', '#93592c'], 6, 2]], [138, 138]) }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
// dead grass near the deer
{
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, .25, .62, .12, .6, 1, .4]), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
  const N = 15000, m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < N; i++) { const r = Math.sqrt(Math.random()) * 900, a = Math.random() * 6.283, h = rnd(3, 10) * (r > 170 ? 1.7 : 1); o.position.set(16 + r * Math.cos(a), 0, r * Math.sin(a)); o.rotation.y = Math.random() * 6.3; o.scale.set(rnd(.4, .9), h, h * .8); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(pick(['#a88d55', '#b89c62', '#8d7746', '#c4a970', '#806d40']))); }
  scene.add(grass = m);
}
// weather: light, haze, snow on the ground, and rain or snow in the air
const SKYS = { clear: [0xcfc6b5, 1.75, .62], cloud: [0xbebfbb, .95, .95], rain: [0xa6abab, .75, .95], storm: [0x8d9396, .6, .9], snow: [0xd6dadd, .95, 1], fog: [0xd3d4d0, .7, 1.05] }, FN = 700; let snowTex = null, bareTex = ground.material.map, wx = null, haze = '';
const drops = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xf2f6fa, transparent: true, opacity: .42, depthWrite: false, toneMapped: false, fog: false })), flakes = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xffffff, size: 3.4, sizeAttenuation: false, transparent: true, opacity: .92, depthWrite: false, toneMapped: false, fog: false })), fall = Array.from({ length: FN }, () => [Math.random(), Math.random(), Math.random(), Math.random() * 6.3]);
drops.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FN * 6), 3)); flakes.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FN * 3), 3)); for (const o of [drops, flakes]) { o.frustumCulled = false; o.visible = false; scene.add(o); }
function setWx(w) {
  w = w || {}; const key = (w.sky || 'clear') + (w.snow || 0); if (key === wx) return; wx = key; const [bg, a, b] = SKYS[w.sky || 'clear'], deep = w.snow || 0; scene.background.set(bg); scene.fog.color.set(bg); haze = { fog: 'fog', rain: 'wet', storm: 'wet', snow: 'wet' }[w.sky] || ''; sun.intensity = a; hemi.intensity = b; $('stage').style.background = '#' + bg.toString(16).padStart(6, '0');
  if (deep && !snowTex) snowTex = noiseTex(1024, '#e4e9ee', [[900, ['#d3dae2', '#eef2f6', '#dbe1e8'], 26, 9], [420, ['#a08f6c', '#8a7a5a'], 5, 2]], [138, 138]); ground.material.map = deep > 1 ? snowTex : bareTex; ground.material.needsUpdate = true; grass.scale.y = deep ? Math.max(.25, 1 - deep / 9) : 1; grass.count = deep ? Math.round(15000 * Math.max(.12, 1 - deep / 8)) : 15000; drops.visible = !calm && (w.sky === 'rain' || w.sky === 'storm'); flakes.visible = !calm && w.sky === 'snow'; drops.geometry.setDrawRange(0, w.sky === 'storm' ? FN * 2 : FN); dirty = true;
}
function airfall(dt) {                                                    // fills the space between you and the deer
  const rain = drops.visible, p = (rain ? drops : flakes).geometry.attributes.position, e = cam.position, d = new THREE.Vector3().subVectors(T0, e), L = Math.min(d.length() * 1.1, 2600); d.normalize(); const half = Math.tan(cam.fov * RAD / 2) * 1.25, asp = Math.max(cam.aspect, 1), r = new THREE.Vector3(d.z, 0, -d.x).normalize(), u = new THREE.Vector3().crossVectors(r, d).negate();
  fall.forEach((f, i) => { f[1] += dt * (rain ? 1.7 : .11) * (u.y < 0 ? 1 : -1); if (!rain) f[0] += Math.sin(f[3] += dt) * .0007; for (const q of [0, 1]) f[q] -= Math.floor(f[q]); const t = L * (.12 + .88 * Math.sqrt(f[2])), a = (f[0] - .5) * 2 * half * asp * t, b = (f[1] - .5) * 2 * half * t, x = e.x + d.x * t + r.x * a + u.x * b, y = e.y + d.y * t + r.y * a + u.y * b, z = e.z + d.z * t + r.z * a + u.z * b; if (rain) { const l = half * t * .07; p.array.set([x, y, z, x + l * .12, y + l, z], i * 6); } else p.array.set([x, Math.max(y, 1), z], i * 3); }); p.needsUpdate = true;
}
const randomWx = () => { const q = Math.random(); return q < .4 ? { sky: 'clear' } : q < .56 ? { sky: 'cloud' } : q < .7 ? { sky: 'rain' } : q < .76 ? { sky: 'storm' } : q < .86 ? { sky: 'snow', snow: pick([3, 8]) } : q < .94 ? { sky: 'clear', snow: pick([4, 9]) } : { sky: 'fog' }; };
const WXT = { rain: ', rain', storm: ', heavy rain', snow: ', snowing', fog: ', fog' };
// tree trunks; any that would stand between you and the deer are left out of the picture
const trees = []; let trunks;
{
  const g = new THREE.CylinderGeometry(.72, 1, 1, 10, 1, true); g.translate(0, .5, 0);
  trunks = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 1, map: noiseTex(512, '#6f6153', [[1500, ['#5b4e42', '#83746a', '#4b4038', '#918272'], 3, 3]], [2, 14]) }), 150);
  let seed = 7; const q = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) { const r = 900 + Math.pow(q(), .7) * 5200, a = q() * 6.283; trees.push({ x: r * Math.cos(a), z: r * Math.sin(a), w: 11 + q() * 20, h: 1500 + q() * 900, rx: (q() - .5) * .07, rz: (q() - .5) * .07 }); }
  scene.add(trunks);
}
const _o = new THREE.Object3D();
function placeTrees() {
  const p = cam.position, dx = T0.x - p.x, dz = T0.z - p.z, L = Math.hypot(dx, dz) || 1;
  trees.forEach((t, i) => { const u = ((t.x - p.x) * dx + (t.z - p.z) * dz) / L, v = Math.abs((t.x - p.x) * dz - (t.z - p.z) * dx) / L; const block = u > -200 && u < L + 250 && v < 330; _o.position.set(t.x, -5, t.z); _o.rotation.set(t.rx, i, t.rz); _o.scale.set(t.w, block ? .001 : t.h, t.w); _o.updateMatrix(); trunks.setMatrixAt(i, _o.matrix); });
  trunks.instanceMatrix.needsUpdate = true;
}

// ------------------------------------------------------------------ the buck
const M = {}, uX = { value: 0 }; let shells, eyes = [];
const LOOK = { antler: [0xa88a62, .55], lungR: [0xe79a95, .42], lungL: [0xe79a95, .42], heart: [0xb01f22, .28], liver: [0x6b231f, .25], rumen: [0x9b9660, .5], intestines: [0xd3a580, .4], kidneys: [0x86301f, .3], vessels: [0xc9302a, .35], neckVessels: [0xc9302a, .35], trachea: [0xd3dedd, .4], femoral: [0xc9302a, .35], brain: [0xe0b8b0, .45], bone: [0xe9dec3, .62] };
const GROUPS = { heart: ['heart'], lungs: ['lungR', 'lungL'], liver: ['liver'], guts: ['rumen', 'intestines', 'kidneys'], vessels: ['vessels', 'neckVessels', 'femoral', 'trachea', 'brain'], bone: ['bone'] };
function build(data) {
  const dec = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); };
  for (const k in data) {
    const m = data[k], q = dec(m.p, Uint16Array), p = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) p[i] = m.lo[i % 3] + q[i] / 65535 * (m.hi[i % 3] - m.lo[i % 3]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(dec(m.n, Int8Array), 3, true)); g.setIndex(new THREE.BufferAttribute(dec(m.i, m.wide ? Uint32Array : Uint16Array), 1));
    let mat;
    if (m.c) {
      const c = dec(m.c, Uint8Array), f = new Float32Array(c.length); for (let i = 0; i < c.length; i++) f[i] = Math.pow(c[i] / 255, 2.2);
      g.setAttribute('color', new THREE.BufferAttribute(f, 3));
      mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88 });
      mat.onBeforeCompile = s => {                                    // clear glass in the middle, solid at the outline, so the shape of the deer stays readable
        s.uniforms.uX = uX;
        s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uX;\nvoid main() {').replace('#include <dithering_fragment>', `#include <dithering_fragment>
          float rim = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.4);
          gl_FragColor.a = mix(1., clamp(.05 + rim * .9, 0., 1.), uX);`);
      };
    } else mat = new THREE.MeshStandardMaterial({ color: LOOK[k][0], roughness: LOOK[k][1] });
    const mesh = M[k] = new THREE.Mesh(g, mat); mesh.castShadow = k === 'hide' || k === 'antler'; scene.add(mesh);
  }
  // short winter coat: the skin repeated in thin layers with hair-sized holes
  const N = 10, src = M.hide.geometry, g = new THREE.InstancedBufferGeometry(); g.index = src.index; for (const a of ['position', 'normal', 'color']) g.setAttribute(a, src.attributes[a]);
  g.instanceCount = N; g.setAttribute('aL', new THREE.InstancedBufferAttribute(new Float32Array(N).map((_, i) => (i + 1) / N), 1));
  const fur = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
  fur.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float aL; varying float vL; varying vec3 vP;\nvoid main() {').replace('#include <begin_vertex>', `#include <begin_vertex>
      vP = position; vL = aL;
      float face = step(68., position.x) * step(100., position.y), len = mix(1.15, .3, face) * smoothstep(5., 9., position.y) * mix(.25, 1., smoothstep(40., 60., position.y));
      len *= 1. - step(97.2, position.x);
      len *= smoothstep(2.2, 4.4, distance(vec3(84.4, 118.9, 5.), vec3(position.xy, abs(position.z))));
      vec3 comb = vec3(-.85, -.5, 0.); comb -= normal * dot(comb, normal);
      transformed += normal * aL * len + comb * aL * aL * len * 1.5;`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying float vL; varying vec3 vP;
      float h3(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      void main() {`).replace('#include <color_fragment>', `#include <color_fragment>
      vec3 q = vP * vec3(2.3, 2.9, 2.9), c = floor(q), f = fract(q) - .5; float h = h3(c);
      if (h < vL * .82 || length(f) > .74 * (1. - vL * .55)) discard;
      diffuseColor.rgb *= mix(.74, 1.2, vL) * (.82 + .4 * h3(c + 7.));`);
  };
  shells = new THREE.Mesh(g, fur); shells.frustumCulled = false; scene.add(shells);
  for (const s of [1, -1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(2.05, 24, 18), new THREE.MeshStandardMaterial({ color: 0x140c08, roughness: .06, metalness: .1 })); e.position.set(84.1, 118.85, s * 3.75); eyes.push(e); scene.add(e); }
  // depth-only copy keeps the far legs from showing through the near ones when the hide is glass
  const pre = M.pre = new THREE.Mesh(src, new THREE.MeshBasicMaterial({ colorWrite: false })); pre.renderOrder = 1; pre.material.transparent = true; scene.add(pre);
  M.hide.renderOrder = 2; R.shadowMap.needsUpdate = true;
}
function applyLook() {
  if (!M.hide) return;
  const x = uX.value, open = x > .02;
  M.hide.material.transparent = open; M.hide.material.depthWrite = !open; M.pre.visible = open; shells.visible = !open && furOK; M.hide.material.color.setScalar(open ? 1 : .86);
  for (const k in GROUPS) for (const n of GROUPS[k]) M[n].visible = open && (S.mode !== 'explore' || !!S.layers[k]);
  eyes.forEach(e => e.visible = !open || !S.layers.bone || x < .4);
  dirty = true;
}
let furOK = true;

// ------------------------------------------------------------------ arrow
const arrow = new THREE.Group(); arrow.visible = false; scene.add(arrow);
{
  const std = (c, r = .5) => new THREE.MeshStandardMaterial({ color: c, roughness: r }), add = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; arrow.add(o); return o; };
  const sh = new THREE.CylinderGeometry(.42, .42, 72, 10); sh.rotateX(Math.PI / 2); sh.translate(0, 0, -39); add(sh, std(0x1d1c1b, .35));
  const tip = new THREE.CylinderGeometry(0, .5, 3.2, 8); tip.rotateX(Math.PI / 2); tip.translate(0, 0, -1.6); add(tip, std(0xb9bec2, .25));
  const steel = std(0xd2d7da, .2); steel.side = THREE.DoubleSide; arrow.heads = { fixed: [], mechanical: [] };
  const blade = (pts, turn, kind) => { const b = new THREE.Shape(); pts.forEach((p, i) => i ? b.lineTo(...p) : b.moveTo(...p)); const g = new THREE.ShapeGeometry(b); g.rotateX(Math.PI / 2); g.rotateZ(turn); arrow.heads[kind].push(add(g, steel)); };
  for (let i = 0; i < 2; i++) blade([[.2, -2.2], [2.55, -5.6], [2.3, -6.3], [.3, -3.6]], i * Math.PI, 'mechanical');        // two long blades swung open
  for (let i = 0; i < 3; i++) {
    blade([[0, 0], [1.5, -3.6], [.3, -3.2], [0, -3.2]], i * 2.094, 'fixed');
    const f = new THREE.Shape(); f.moveTo(.3, -64.5); f.lineTo(1.9, -70.5); f.lineTo(1.7, -73); f.lineTo(.3, -73); const fg = new THREE.ShapeGeometry(f); fg.rotateX(Math.PI / 2); fg.rotateZ(i * 2.094 + .5); const fm = add(fg, new THREE.MeshStandardMaterial({ color: i ? 0xff6b1a : 0xf7f2e8, emissive: i ? 0x7a2a00 : 0x333333, side: THREE.DoubleSide })); fm.castShadow = false;
  }
  const n = new THREE.CylinderGeometry(.46, .46, 2, 10); n.rotateX(Math.PI / 2); n.translate(0, 0, -76); add(n, new THREE.MeshBasicMaterial({ color: 0x9dff5a }));
}
const track = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, 1, 10).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff6b1a, transparent: true, opacity: .85, depthTest: false, toneMapped: false })); track.visible = false; track.renderOrder = 5; scene.add(track);
const V = a => new THREE.Vector3(...a);
// bullets leave no shaft, so show the holes and a tracer up to the hide
const holes = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: 0x5a0806, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 })); m.visible = false; scene.add(m); return m; });
const tracer = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 1, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff6b1a, toneMapped: false })); tracer.visible = false; scene.add(tracer);
function setHole(m, p, r) { const h = Anatomy.hide, e = .6, n = new THREE.Vector3(h(p.x + e, p.y, p.z) - h(p.x - e, p.y, p.z), h(p.x, p.y + e, p.z) - h(p.x, p.y - e, p.z), h(p.x, p.y, p.z + e) - h(p.x, p.y, p.z - e)).normalize(); m.position.copy(p).addScaledVector(n, 1.1); m.lookAt(m.position.clone().add(n)); m.scale.setScalar(r); m.visible = true; }
function setShot(o, d) {                                                // o origin, d unit direction
  const r = trace(o, d, false, weapon()); shot = { o, d, r, j: judge(r) };
  const at = t => V(o).addScaledVector(V(d), t);
  arrow.visible = !!r && !S.gun; track.visible = tracer.visible = holes[0].visible = holes[1].visible = false;
  for (const k in arrow.heads) arrow.heads[k].forEach(b => b.visible = k === S.head);
  if (r) { const tip = r.exited ? r.end + 15 : r.end + 1; arrow.position.copy(at(tip)); arrow.lookAt(at(tip + 100)); shot.p0 = at(r.entry); shot.p1 = at(r.end); track.position.copy(shot.p0).lerp(shot.p1, .5); track.lookAt(at(r.end + 100)); track.scale.set(1, 1, Math.max(r.depth, .5)); }
  if (r) { setHole(holes[0], shot.p0, S.gun ? 1.3 : 1.1); if (r.exited) setHole(holes[1], shot.p1, S.gun ? 2.6 : S.head === 'mechanical' ? 1.7 : 1.1); if (S.gun) { tracer.visible = true; tracer.position.copy(at(r.entry - 34)); tracer.lookAt(at(r.entry)); tracer.scale.set(1, 1, 64); } }
  R.shadowMap.needsUpdate = true; dirty = true; return shot;
}
function clearShot() { shot = null; arrow.visible = track.visible = tracer.visible = holes[0].visible = holes[1].visible = false; R.shadowMap.needsUpdate = true; dirty = true; }

// ------------------------------------------------------------------ camera
const C = { az: 100, el: 10, d: 1900, z: 1 }; let tween = null;
// In the games he looks as big as he would from that far: full size up close, a third of that at the far end. Free look walks up to him.
const sizeAt = () => S.mode === 'explore' || S.free ? 1 : Math.min(1, (S.gun ? 45 : 12) / S.yd);
const eyeH = () => S.tree ? S.ht * FT + 150 : 112;                       // standing in a stand, or sitting in a blind
const shooterCam = () => { const D = S.yd * YD, h = eyeH() - T0.y; return { az: S.az, el: Math.atan2(h, D) / RAD, d: Math.hypot(D, h) }; };
const posOf = c => new THREE.Vector3(T0.x + c.d * Math.cos(c.el * RAD) * Math.cos(c.az * RAD), Math.max(T0.y + c.d * Math.sin(c.el * RAD), 14), c.d * Math.cos(c.el * RAD) * Math.sin(c.az * RAD));
const wrap = a => ((a % 360) + 360) % 360, near = (a, b) => b + (((a - b) % 360) + 540) % 360 - 180;
function go(to, ms = 650) { if (calm || !ready) { Object.assign(C, to); tween = null; dirty = true; return; } const from = { ...C }; from.az = near(C.az, to.az); tween = { from, to, t0: performance.now(), ms }; dirty = true; }
let W = 1, H = 1;
function aim(c = cam, st = C) {
  c.position.copy(posOf(st)); c.lookAt(T0); c.aspect = W / H;
  const tall = 215, wide = W < 520 ? 205 : 235, need = Math.max(tall, wide / c.aspect);
  c.fov = 2 * Math.atan(need / 2 / c.position.distanceTo(T0)) / RAD / (S.zoom * C.z); c.near = Math.max(20, st.d * .15); c.far = st.d + 14000; if (c === cam) { scene.fog.near = haze === 'fog' ? st.d * .35 : Math.max(1400, st.d + 500) - (haze ? 800 : 0); scene.fog.far = haze === 'fog' ? st.d * 2.5 : st.d + (haze ? 3300 : 5400); } c.updateProjectionMatrix(); c.updateMatrixWorld();
  if (c === cam) { const lift = W < 860 ? .035 : 0; c.setViewOffset(W, H, 0, -H * lift, W, H); }
}

// ------------------------------------------------------------------ kill zone
const dots = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14), new THREE.MeshBasicMaterial({ color: 0xff6b1a, transparent: true, opacity: .9, depthWrite: false, toneMapped: false }), 1600); dots.count = 0; dots.renderOrder = 4; dots.frustumCulled = false; scene.add(dots);
let job = null;
const KILL = new Set(['heart', 'double']);
// Try a grid of aim points across the chest from one shooting position; slice the work so the page stays smooth.
function* zoneWork(eye, step) {
  const e = [eye.x, eye.y, eye.z], c = new THREE.Vector3(14, 69, 0), f = c.clone().sub(eye).normalize(), r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), u = new THREE.Vector3().crossVectors(r, f);
  const w = 40 * Math.abs(r.x) + 20 * Math.abs(r.z) + 3, h = 27 * Math.abs(u.y) + 40 * Math.abs(u.x) + 16 * Math.abs(u.z) + 2, nx = Math.ceil(w * 2 / step), ny = Math.ceil(h * 2 / step), g = new Uint8Array(nx * ny), ent = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const p = c.clone().addScaledVector(r, (i + .5) * step - w).addScaledVector(u, (j + .5) * step - h), d = p.sub(eye).normalize(), t = trace(e, [d.x, d.y, d.z], true, weapon());
    if (t && KILL.has(judge(t).key)) { g[j * nx + i] = 1; ent.push([i, j, eye.clone().addScaledVector(d, t.entry - 1.6)]); }
    if (i % 6 === 5) yield;
  }
  let top = null;
  for (const [i, j, p] of ent) {                                          // the spot farthest from any edge of the zone
    let m = 1e9; for (let b = -14; b <= 14; b++) for (let a = -14; a <= 14; a++) { const x = i + a, y = j + b, q = a * a + b * b; if (q < m && !(x >= 0 && y >= 0 && x < nx && y < ny && g[y * nx + x])) m = q; }
    let s = 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) s += g[(j + b) * nx + i + a] || 0;
    const v = Math.sqrt(m) - .5 + s * .004; if (!top || v > top.v) top = { v, m: Math.sqrt(m) - .5, p };
  }
  return { eye, r, u, f, step, ent, margin: top ? Math.max(0, top.m * step / IN) : 0, area: ent.length * step * step / (IN * IN), best: top ? top.p : null };
}
let zoneTimer;
function needZone(now) { clearTimeout(zoneTimer); job = null; zoneInfo = null; best = null; dots.count = 0; dirty = true; if (now) startZone(); else zoneTimer = setTimeout(startZone, 140); }
function startZone() { job = zoneWork(posOf(shooterCam()), 1.7); dirty = true; }
function stepZone() {
  const t = performance.now(); let q; do q = job.next(); while (!q.done && performance.now() - t < 14);
  if (!q.done) return; job = null; const z = zoneInfo = q.value; best = z.best; let n = 0;
  _o.rotation.set(0, 0, 0); _o.scale.setScalar(z.step * .28);
  for (const [, , p] of z.ent) { if (n >= 1600) break; _o.position.copy(p); _o.lookAt(z.eye); _o.updateMatrix(); dots.setMatrixAt(n++, _o.matrix); }
  dots.count = n; dots.instanceMatrix.needsUpdate = true; rate(); if (pendingReport) { const f = pendingReport; pendingReport = null; f(); }
}
let pendingReport = null;

// ------------------------------------------------------------------ angle and advice
const off = az => { const a = wrap(az); return a > 180 ? 360 - a : a; };  // degrees from his nose
const angleName = az => { const o = off(az); return o < 20 ? 'Facing you' : o < 72 ? 'Quartering to' : o <= 108 ? 'Broadside' : o < 160 ? 'Quartering away' : 'Straight away'; };
const downAngle = () => Math.atan2(eyeH() - 70, S.yd * YD) / RAD;
function advice(z) {
  const o = off(S.az), m = z ? z.margin : 0, dn = downAngle();
  if (o < 20) return ['Pass', 'bad', 'Head-on. Brisket muscle and shoulder bone guard a narrow gap, and one lung is the likely result.'];
  if (o < 72 && S.gun) return m < 1.6 ? ['Too tight', 'bad', 'Quartering to, almost head-on. Wait for him to turn.'] : ['Take care', 'warn', 'Quartering to. A bullet can break the near shoulder and still reach the chest. Hold on the front of that shoulder, only from a steady rest.'];
  if (o < 72) return ['Pass', 'bad', 'Quartering to. The near shoulder covers the vitals and the arrow angles back into liver and guts. Wait for him to turn.'];
  if (o > 158) return ['Pass', 'bad', 'Straight away. The shot has to go through ham, hip and guts first.'];
  if (dn > 42) return ['Pass', 'bad', 'Too steep. Straight down you get one lung and the spine is in the way. Let him walk out a few yards.'];
  if (m < 1.6) return ['Too tight', 'bad', 'Very little room for error from here. Wait for a better angle.'];
  if (o > 124 && S.head === 'mechanical' && !S.gun) return ['Take care', 'warn', 'Quartering away with a mechanical head. Wide blades burn energy on a long path, so the far lung is not a given at steep angles.'];
  if (o > 142) return ['Take care', 'warn', 'Steep quartering away. You have to enter far back, near the last ribs, to reach the far lung.'];
  if (dn > 28) return ['Take care', 'warn', 'Steep downhill angle. Aim higher than looks right so the shot still crosses both lungs.'];
  if (o > 108) return ['Good shot', 'good', 'Quartering away. Aim through him at the far front leg, which means entering farther back than broadside.'];
  if (S.gun) return ['Good shot', 'good', 'Broadside. Straight up the back of the front leg, just below the middle of the chest. You can hold tighter to the shoulder than with a bow.'];
  return ['Good shot', 'good', S.tree ? 'Broadside. Just behind the front leg, a little higher than from the ground.' : 'Broadside. Just behind the front leg, below the middle of the chest.'];
}
const good = az => { const [, c] = advice({ margin: 9 }); return c !== 'bad'; };
const goodAt = az => { const k = S.az; S.az = wrap(az); const g = good(); S.az = k; return g; };
function rate() {
  const z = zoneInfo; if (S.mode !== 'explore') return;
  const [t, c, b] = advice(z); $('rate').style.setProperty('--c', z ? css[c] : 'var(--dim)');
  $('rateT').textContent = z ? t : 'Reading the angle';
  $('rateB').textContent = z ? b + (z.margin > .3 ? ` Room for error: ${z.margin.toFixed(1)} inches each way.` : '') : 'Working out where a shot from here goes.';
}

// ------------------------------------------------------------------ report
function pathRows(sh) {
  const r = sh.r; if (!r) return '';
  const total = Math.max(r.depth, 1), rows = Object.keys(r.len).filter(k => r.len[k] >= .5).sort((a, b) => r.first[a] - r.first[b]);
  return rows.map(k => `<li style="--k:${PART[k][1]};--l:${(r.first[k] / total * 100).toFixed(1)}%;--w:${clamp(r.len[k] / total * 100, 1, 100 - r.first[k] / total * 100).toFixed(1)}%"><span>${PART[k][0]}</span><i></i><b>${(r.len[k] / IN).toFixed(1)} in</b></li>`).join('');
}
function showReport(sh, { mine, next, extra, lucky } = {}) {
  const h = hit(sh.j.key), r = sh.r; $('report').hidden = false; $('report').style.setProperty('--c', css[h.c]);
  $('mine').hidden = !mine; $('mine').textContent = mine || '';
  $('rTitle').textContent = `${h.t}. ${h.fatal}.`;
  const also = []; if (['heart', 'double', 'artery'].includes(sh.j.key)) { if (sh.j.liver) also.push('liver'); if (sh.j.gut) also.push('stomach'); }
  $('rBody').textContent = (lucky ? 'It worked this time, but it was a shot to pass on. A few inches off and you lose him.' : h.b) + (also.length ? ` It also cut the ${also.join(' and ')}.` : '');
  $('path').innerHTML = pathRows(sh);
  const facts = []; if (extra) facts.push(...extra);
  if (r) facts.push([S.gun ? 'Bullet' : 'Arrow', r.exited ? `Passed through ${(r.depth / IN).toFixed(0)} inches of deer.` : r.stop === 'depth' ? `Ran out of drive after ${(r.depth / IN).toFixed(0)} inches.` : `Stopped by the ${(PART[r.stop] || ['bone'])[0].toLowerCase()} after ${(r.depth / IN).toFixed(0)} inches.`]);
  const w = S.mode === 'hunt' ? hunting.day : S.mode === 'explore' ? null : G[S.mode].cur && G[S.mode].cur.wx; if (w && r && (w.sky === 'rain' || w.sky === 'storm')) facts.push(['Rain', 'It is washing the blood away. Mark the last place you saw him before you climb down.']); else if (w && r && (w.snow || w.sky === 'snow')) facts.push(['Snow', w.sky === 'snow' ? 'Blood shows up well, but fresh snow can cover it. Mark where he was standing.' : 'Blood and tracks are easy to follow on it.']);
  facts.push(['What you would see', S.gun ? h.sign.replace('Clean arrow, no', 'No').replace(' on the arrow', '') : h.sign], ['Wait before tracking', h.wait]);
  $('rFacts').innerHTML = facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('next').hidden = !next; $('clear').hidden = S.mode !== 'explore';
}
function missBy(sh) {                                                     // how far the shot was from the best aim point, in deer terms
  const z = zoneInfo; if (!z || !z.best || !sh.r) return null;
  const p = sh.p0, dir = z.best.clone().sub(z.eye).normalize(), t = p.clone().sub(z.eye).dot(z.f) / dir.dot(z.f), q = z.eye.clone().addScaledVector(dir, t), d = p.clone().sub(q);
  let x = d.dot(z.r) / IN; const y = d.dot(z.u) / IN, fw = z.r.x; const out = [];
  if (Math.hypot(x, y) < .8) return 'Dead on the best aim point.';
  if (Math.abs(x) >= .5) out.push(`${Math.abs(x).toFixed(1)} in ${Math.abs(fw) > .3 ? ((x > 0) === (fw > 0) ? 'forward' : 'back') : x > 0 ? 'right' : 'left'}`);
  if (Math.abs(y) >= .5) out.push(`${Math.abs(y).toFixed(1)} in ${y > 0 ? 'high' : 'low'}`);
  return out.join(', ') + ' of the white ring.';
}

// ------------------------------------------------------------------ games
const ROUNDS = 10, store = { get: k => { try { return JSON.parse(localStorage.getItem('buck-' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('buck-' + k, JSON.stringify(v)); } catch { } } };
const newGame = () => ({ n: 0, pts: 0, log: [], phase: '', cur: null });
const Q1 = [['heart', 'Heart'], ['double', 'Both lungs'], ['single', 'One lung'], ['liver', 'Liver'], ['gut', 'Stomach or guts'], ['shoulder', 'Shoulder bone'], ['spine', 'Spine'], ['muscle', 'Muscle only']];
const Q2 = [[4, 'Yes, fast'], [3, 'Yes, slowly'], [2, 'Could go either way'], [1, 'No, likely lives']];
const OK1 = { lungliver: ['single', 'liver'] };
$('q1').innerHTML = Q1.map(([k, t]) => `<button data-v="${k}" aria-pressed="false">${t}</button>`).join('');
$('q2').innerHTML = Q2.map(([k, t]) => `<button data-v="${k}" aria-pressed="false">${t}</button>`).join('');
let ans = {}, pin = null;
// deal near, middle and far shots from a shuffled deck so no two deer in a row stand at the same range
let deck = [], lastBand = -1;
function nextYd() {
  if (!deck.length) { do { deck = [0, 1, 2, 3].sort(() => Math.random() - .5); } while (deck[3] === lastBand); }
  lastBand = deck.pop(); const b = (S.gun ? [[25, 50], [55, 85], [90, 120], [125, 160]] : [[7, 12], [14, 20], [22, 28], [30, 36]])[lastBand]; return Math.round(rnd(...b));
}
function randomSetup(which, hard) {
  const tree = which === 'both' || which === 'read' ? Math.random() < .5 : which === 'tree', side = pick([1, -1]), a = Math.random() < hard ? pick(which === 'read' ? [rnd(34, 66)] : [rnd(2, 18), rnd(28, 66), rnd(28, 66), rnd(162, 178)]) : pick([rnd(76, 106), rnd(112, 146)]);
  return { wx: randomWx(), az: wrap(a * side), tree, ht: Math.round(rnd(9, 28)), yd: which === 'read' ? 0 : nextYd() };
}
function startRound(keep) {
  if (S.mode === 'hunt') return huntRound();
  const g = G[S.mode]; S.zoom = 1; S.free = false; clearShot(); pin = null; ans = {}; $('report').hidden = $('endBox').hidden = true; setX(0); $('panel').scrollTop = 0;
  if (g.n >= ROUNDS) return finish();
  if (S.mode === 'shoot') {
    if (!keep || !g.cur) { g.cur = randomSetup($('gsetup').value, .36); g.phase = 'aim'; }
    setWx(g.cur.wx); Object.assign(S, g.cur); $('shootBox').hidden = false; $('readBox').hidden = true; $('release').disabled = true;
  } else {
    if (!keep || !g.cur) g.cur = makeRead();
    g.phase = 'ask'; setWx(g.cur.wx); Object.assign(S, g.cur.set); setShot(g.cur.o, g.cur.d); $('readBox').hidden = false; $('shootBox').hidden = true; $('check').disabled = true; $('check').hidden = false;
    for (const b of document.querySelectorAll('.opts button')) { b.className = ''; b.disabled = false; b.setAttribute('aria-pressed', false); }
  }
  Object.assign(C, shooterCam()); tween = null; C.z = sizeAt(); needZone(true); sync();
}
function makeRead() {                                                     // choose the kind of hit first so every type comes up
  const want = pick(['heart', 'double', 'double', 'single', 'lungliver', 'liver', 'liver', 'gut', 'shoulder', 'spine', 'muscle']); let last; const yd = nextYd();
  for (let i = 0; i < 900; i++) {
    const set = { ...randomSetup('read', .25), yd }, keep = { ...S }; Object.assign(S, set); const e = posOf(shooterCam()); Object.assign(S, keep);
    const p = new THREE.Vector3(rnd(-38, 50), rnd(48, 97), rnd(-9, 9)), d = p.sub(e).normalize(), o = [e.x, e.y, e.z], v = [d.x, d.y, d.z], q = judge(trace(o, v, true, weapon()));
    if (q.key !== want && i < 899) continue; const k = judge(trace(o, v, false, weapon())).key; last = { wx: set.wx, set, o, d: v, key: k }; if (k === want) return last;
  }
  return last.key in HITS && Q1.some(q => q[0] === last.key) ? last : makeRead();
}
function fire() {
  const g = G[S.mode], hunt = S.mode === 'hunt'; if (g.phase !== 'aim' || !pin) return; const ray = rayAt(pin.x, pin.y); setShot(ray.o, ray.d); const k = shot.j.key, lv = shot.j.level, ok = good(S.az);
  let p = ['heart', 'double'].includes(k) ? (ok ? 10 : 5) : lv === 4 ? 4 : lv === 3 ? 3 : lv === 2 ? 1 : 0;
  if (hunt) { g.key = k; p = g.got = ['heart', 'double'].includes(k) ? (ok ? 3 : 1) : lv === 4 ? (ok ? 2 : 1) : lv >= 2 ? 1 : 0; } else score(p, ['heart', 'double', 'artery', ...(S.gun ? ['spine'] : [])].includes(k) ? 'good' : k === 'miss' ? 'miss' : 'bad');
  g.phase = 'done'; pin = null; reveal();
  whenZone(() => { const m = missBy(shot), a = advice(zoneInfo); showReport(shot, { next: true, lucky: !ok && lv === 4, mine: hunt ? `${p} of 3 points` : `+${p} points`, extra: [['The shot', `${angleName(S.az)}, ${ok ? 'one you can take.' : 'one to pass on. ' + a[2].replace(/^(Quartering|Head|Straight)[^.]*\. /, '')}`], ...(m && ok ? [['Your aim', m]] : [])] }); $('panel').scrollTop = 0; });
}
function passShot() {
  if (S.mode === 'hunt') return huntWait();
  const g = G.shoot; if (g.phase !== 'aim') return; const ok = good(S.az), p = ok ? 0 : 10; score(p, ok ? 'miss' : 'good'); g.phase = 'done'; pin = null; reveal();
  whenZone(() => { const a = advice(zoneInfo); $('report').hidden = false; $('report').style.setProperty('--c', css[ok ? 'warn' : 'good']); $('mine').hidden = false; $('mine').textContent = `+${p} points`; $('rTitle').textContent = ok ? 'You could have taken that one.' : 'Right call.'; $('rBody').textContent = a[2]; $('path').innerHTML = ''; $('rFacts').innerHTML = `<div><dt>The shot</dt><dd>${angleName(S.az)}.</dd></div>`; $('next').hidden = false; $('clear').hidden = true; });
}
function checkRead() {
  const g = G.read, k = g.cur.key, lv = Anatomy.level(k, weapon()), okA = OK1[k] || [k], a = okA.includes(ans.q1), okB = k === 'spine' && !S.gun ? [4, 3, 2] : [lv], b = okB.includes(+ans.q2), p = a * 6 + b * 4; g.phase = 'done'; score(p, a && b ? 'good' : a || b ? 'miss' : 'bad');
  for (const x of $('q1').children) { x.disabled = true; x.className = okA.includes(x.dataset.v) ? 'yes' : x.dataset.v === ans.q1 ? 'no' : ''; }
  for (const x of $('q2').children) { x.disabled = true; x.className = okB.includes(+x.dataset.v) ? 'yes' : x.dataset.v === ans.q2 ? 'no' : ''; }
  $('check').hidden = true; reveal(); showReport(shot, { next: true, mine: `${a && b ? 'Both right.' : a ? 'Right hit, wrong outcome.' : b ? 'Wrong hit, right outcome.' : 'Both wrong.'} +${p} points`, extra: [['The shot', angleName(S.az) + '.']] });
  setTimeout(() => $('report').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }), 60);
}
function score(p, c) { const g = G[S.mode]; g.pts += p; g.n++; g.log.push(c); }
// ---- the end of a hunt: the map hands over where he stopped, and gets back how the shot went
let hunting = null, hadGun = false;
function hunt(req) { hunting = req; if (S.mode !== 'hunt') hadGun = S.gun; S.gun = false; G.hunt = { ...newGame(), stop: 0, phase: 'aim' }; mode('hunt', S.mode === 'hunt'); }
function huntRound(slide) {
  const g = G.hunt, q = hunting.stops[g.stop]; S.zoom = 1; S.free = false; clearShot(); pin = null; for (const i of ['report', 'endBox', 'readBox']) $(i).hidden = true; $('shootBox').hidden = false; $('release').disabled = true; setX(0); $('panel').scrollTop = 0; setWx(hunting.day);
  Object.assign(S, { az: wrap(q.az), yd: q.yd, tree: hunting.tree, ht: hunting.ht }); g.phase = 'aim'; if (slide) go(shooterCam(), 1100); else { Object.assign(C, shooterCam()); tween = null; } C.z = sizeAt(); needZone(true); sync();
}
function huntWait() {
  const g = G.hunt; if (g.phase !== 'aim') return; if (g.stop < hunting.stops.length - 1) { g.stop++; return huntRound(true); }
  const none = !hunting.stops.some(q => goodAt(q.az)); g.phase = 'done'; g.got = none ? 3 : 0; g.key = 'gone'; pin = null; $('shootBox').hidden = true; $('report').hidden = false; $('report').style.setProperty('--c', css[none ? 'good' : 'warn']); $('mine').hidden = false; $('mine').textContent = `${g.got} of 3 points`; $('rTitle').textContent = none ? 'Right call.' : 'He walked out of range.'; $('rBody').textContent = none ? 'He never gave you a good angle, so you let him go. He will be back, and a wounded deer would not.' : 'You had him in range and never drew. When he turns broadside or quarters away, that is your moment.'; $('path').innerHTML = $('rFacts').innerHTML = ''; $('next').hidden = false; $('clear').hidden = true; sync();
}
const whenZone = f => { if (zoneInfo) f(); else pendingReport = f; };
function reveal() { $('shootBox').hidden = true; S.free = true; track.visible = !!shot && !!shot.r; setX(.82, 700); const c = shooterCam(); go({ az: c.az + (Math.cos(c.az * RAD) * Math.sin(c.az * RAD) > 0 ? 16 : -16), el: Math.max(c.el, 9) + 5, d: c.d }, 900); sync(); }
function finish() {
  const g = G[S.mode], key = S.mode + (S.gun ? '-gun' : ''), old = store.get(key) || 0, top = Math.max(old, g.pts); store.set(key, top); g.phase = 'end'; $('shootBox').hidden = $('readBox').hidden = true; $('endBox').hidden = false;
  const n = c => g.log.filter(x => x === c).length;
  $('endTitle').textContent = `${g.pts} out of 100`; const L = S.mode === 'shoot' ? ['good calls', 'misses or skipped shots', 'bad hits'] : ['fully right', 'half right', 'wrong'];
  $('tally').innerHTML = ['good', 'miss', 'bad'].map((c, i) => `<div><b>${n(c)}</b><small>${L[i]}</small></div>`).join('');
  $('endNote').textContent = g.pts > old ? `New best ${S.gun ? 'firearm' : 'bow'} score on this device.` : `Your best ${S.gun ? 'firearm' : 'bow'} score on this device is ${top}.`; sync();
}

// ------------------------------------------------------------------ x-ray fade
let xt = null; function setX(v, ms = 0) { if (!ms || calm) { uX.value = v; xt = null; applyLook(); } else { xt = { a: uX.value, b: v, t0: performance.now(), ms }; dirty = true; } }

// ------------------------------------------------------------------ name tags
const TAGS = [['Lungs', [6, 76, 7], 0, 'lungs', 1], ['Heart', [26, 62, 2], 1, 'heart', 1], ['Liver', [1, 66, 7], 1, 'liver', 1], ['Stomach', [-13, 71, -7], 0, 'guts', 1], ['Intestines', [-24, 62, 8], 1, 'guts', 0], ['Spine', [-26, 91, 0], 0, 'bone', 1], ['Shoulder blade', [31, 86, 8], 0, 'bone', 1], ['Upper leg bone', [36, 64.5, 9], 1, 'bone', 0], ['Kidneys', [-15, 83.5, 0], 0, 'guts', 0], ['Neck artery', [59, 91, 2.6], 0, 'vessels', 0], ['Leg artery', [-36, 71, 6], 1, 'vessels', 0]];
const P = new THREE.Vector3(), proj = p => { P.copy(p).project(cam); return [(P.x + 1) / 2 * W, (1 - P.y) / 2 * H, P.z]; };
$('tags').innerHTML = TAGS.map(t => `<span hidden>${t[0]}</span>`).join('');
const tagEls = [...$('tags').children]; let tagW = null;
function drawTags() {
  const on = ready && S.tags && uX.value > .35 && S.zoom < 1.9; let svg = ''; tagEls.forEach(e => e.hidden = true);
  if (on) {
    if (!tagW) { tagEls.forEach(e => e.hidden = false); tagW = tagEls.map(e => e.offsetWidth); tagEls.forEach(e => e.hidden = true); }
    const s = off(C.az), side = C.az > 0 && wrap(C.az) < 180 ? 1 : -1, small = W < 620, ends = s < 32 || s > 148;
    const topY = Math.max(76, Math.min(proj(V([26, 97, 0]))[1], proj(V([-34, 97, 0]))[1]) - (small ? 20 : 40)), botY = Math.min(H - 74, Math.max(proj(V([14, 47, 0]))[1], proj(V([30, 50, 0]))[1]) + (small ? 22 : 44));
    for (const row of [0, 1]) {
      const L = TAGS.map((t, i) => ({ t, i })).filter(({ t }) => t[2] === row && (S.mode !== 'explore' || S.layers[t[3]]) && (!(small || ends) || t[4])).map(({ t, i }) => { const [x, y] = proj(V([t[1][0], t[1][1], t[0] === 'Stomach' || t[0] === 'Liver' || t[0] === 'Intestines' ? t[1][2] : Math.abs(t[1][2]) * side])); return { i, x, y, w: tagW[i], c: x }; }).sort((a, b) => a.x - b.x);
      for (let k = 0; k < 40; k++) for (let i = 0; i < L.length; i++) { const a = L[i], b = L[i + 1]; if (b) { const o = (a.w + b.w) / 2 + 8 - (b.c - a.c); if (o > 0) { a.c -= o / 2; b.c += o / 2; } } a.c = clamp(a.c, a.w / 2 + 6, W - a.w / 2 - 6); }
      const y = row ? botY : topY;
      for (const a of L) { const e = tagEls[a.i]; e.hidden = false; e.style.left = a.c + 'px'; e.style.top = y + 'px'; svg += `<line x1="${a.c.toFixed(1)}" y1="${y}" x2="${a.x.toFixed(1)}" y2="${a.y.toFixed(1)}"/><circle cx="${a.x.toFixed(1)}" cy="${a.y.toFixed(1)}" r="3"/>`; }
    }
  }
  $('wires').innerHTML = svg;
  const showZone = zoneOn(), b = $('best'); b.hidden = !(showZone && best && cam.position.clone().sub(T0).normalize().dot(zoneInfo.eye.clone().sub(T0).normalize()) > .35);
  if (!b.hidden) { const [x, y] = proj(best); b.style.left = x + 'px'; b.style.top = y + 'px'; }
  const p = $('pin'); p.hidden = !pin; if (pin) { p.style.left = pin.x + 'px'; p.style.top = pin.y + 'px'; p.style.setProperty('--s', Math.max(.6, Math.min(1, C.z * S.zoom))); }
}
const zoneOn = () => !!zoneInfo && (S.mode === 'explore' ? S.zone : G[S.mode].phase === 'done' && uX.value > .3 && good(S.az));

// ------------------------------------------------------------------ frame loop, only draws when something changed
let slow = 0, lastDraw = 0;
let lastFall = 0;
function frame(now) {
  requestAnimationFrame(frame); if (!ready || !live) return;
  if (tween) { const k = clamp((now - tween.t0) / tween.ms, 0, 1), e = k < .5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2; for (const q of ['az', 'el', 'd']) C[q] = tween.from[q] + (tween.to[q] - tween.from[q]) * e; if (k === 1) tween = null; dirty = true; }
  if (xt) { const k = clamp((now - xt.t0) / xt.ms, 0, 1); uX.value = xt.a + (xt.b - xt.a) * k; if (k === 1) xt = null; applyLook(); }
  { const z = sizeAt(); if (C.z !== z) { C.z = calm || Math.abs(z - C.z) < .004 ? z : C.z + (z - C.z) * .14; dirty = true; } }
  if (job) stepZone(), dirty = true;
  if ((drops.visible || flakes.visible) && now - lastFall > 32) { airfall(Math.min((now - lastFall) / 1000, .1)); lastFall = now; dirty = true; }
  if (!dirty) { lastDraw = 0; return; } dirty = false;
  aim(); placeTrees(); dots.visible = zoneOn(); R.render(scene, cam); drawTags();
  if (lastDraw && shells.visible && !job) { slow = now - lastDraw > 55 ? slow + 1 : 0; if (slow > 12) { furOK = false; applyLook(); } } lastDraw = now;
}
function size() { const r = $('stage').getBoundingClientRect(); W = Math.max(r.width, 10); H = Math.max(r.height, 10); R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setSize(W, H, false); tagW = null; if (pin) pin = null, $('release').disabled = true; dirty = true; }
const ro = new ResizeObserver(size); ro.observe($('stage'));

// ------------------------------------------------------------------ pointer
const pts = new Map(); let moved = 0, pinch = 0;
function rayAt(x, y) { aim(); const p = new THREE.Vector3(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(cam), o = cam.position, d = p.sub(o).normalize(); return { o: [o.x, o.y, o.z], d: [d.x, d.y, d.z] }; }
const locked = () => (S.mode === 'shoot' || S.mode === 'hunt') && G[S.mode].phase === 'aim';
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.offsetX, e.offsetY]); if (pts.size === 1) moved = 0; else { moved = 99; pinch = 0; } });
canvas.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p) return; const dx = e.offsetX - p[0], dy = e.offsetY - p[1]; pts.set(e.pointerId, [e.offsetX, e.offsetY]);
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomBy(d / pinch); pinch = d; return; }
  moved += Math.abs(dx) + Math.abs(dy); if (moved > 7) turn(dx * .35, dy * .3);
});
const up = e => { if (pts.delete(e.pointerId) && !pts.size && moved <= 7 && e.type === 'pointerup') tap(e.offsetX, e.offsetY); pinch = 0; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * .0014)); }, { passive: false });
function zoomBy(f) { S.zoom = clamp(S.zoom * f, .8, 4); if (pin) { pin = null; $('release').disabled = true; } dirty = true; }
function turn(dx, dy) {
  if (locked()) return; tween = null;
  if (S.mode === 'explore' && !S.free) { S.az = wrap(S.az + dx); if (S.tree) S.ht = clamp(S.ht + dy * .5, 8, 30); if (shot) clearShot(), $('report').hidden = true; Object.assign(C, shooterCam()); needZone(); sync(); }
  else { if (!S.free) { S.free = true; sync(); } C.az = wrap(C.az + dx); C.el = clamp(C.el + dy, -4, 88); }
  dirty = true;
}
function tap(x, y) {
  if (!ready) return;
  if (S.mode === 'explore') { const r = rayAt(x, y); setShot(r.o, r.d); track.visible = !!shot.r; showReport(shot, {}); sync(); if (innerWidth < 860) $('report').scrollIntoView({ block: 'start' }); }
  else if (locked()) { pin = { x, y }; $('release').disabled = false; dirty = true; }
}
canvas.addEventListener('keydown', e => {
  const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (k) { e.preventDefault(); if (locked()) { pin = pin || { x: W / 2, y: H / 2 }; pin = { x: clamp(pin.x + k[0] * 2, 0, W), y: clamp(pin.y + k[1] * 2, 0, H) }; $('release').disabled = false; dirty = true; } else turn(k[0] * 5, k[1] * 4); }
  if (e.key === '+' || e.key === '=') zoomBy(1.15); if (e.key === '-') zoomBy(1 / 1.15);
  if (e.key === 'Enter') { if (locked()) fire(); else if (S.mode === 'explore') tap(W / 2, H / 2); }
});

// ------------------------------------------------------------------ controls
const ANG = [['Broadside', 90], ['Quartering away', 132], ['Quartering to', 48], ['Facing you', 0], ['Straight away', 180]];
$('angles').innerHTML = ANG.map(([t, a]) => `<button data-a="${a}">${t}</button>`).join('');
$('dial').innerHTML = `<circle r="70" fill="#4a3f36"/><path id="s-wedgeF" fill="#7a3a2a"/><path id="s-wedgeB" fill="#7a3a2a"/><circle r="47" fill="#3b322b"/>
<g fill="#b8956c"><path d="M0-41c3 0 4 5 4.5 10 .5 4 1 6 1 9 4 3 8 8 8 17 0 7-2 11-2 17s2 9 1 15c-1 5-6 8-12.500 8s-11.500-3-12.500-8c-1-6 1-9 1-15s-2-10-2-17c0-9 4-14 8-17 0-3 .5-5 1-9 .5-5 1.500-10 4.500-10z"/><path d="M0 33l3 8-3 5-3-5z" fill="#f3ece1"/></g><path d="M-3-31C-13-34-18-41-11-47M3-31C13-34 18-41 11-47" fill="none" stroke="#e6d8bd" stroke-width="2.4" stroke-linecap="round"/>
<g id="s-me"><line x1="0" y1="0" x2="0" y2="-58" stroke="#ff6b1a" stroke-width="2" stroke-dasharray="3 4"/><circle cy="-59" r="10" fill="#ff6b1a" stroke="#241000" stroke-width="2"/></g>`;
const wedge = (mid, half) => { const p = a => `${(70 * Math.sin(a * RAD)).toFixed(1)} ${(-70 * Math.cos(a * RAD)).toFixed(1)}`; return `M0 0L${p(mid - half)}A70 70 0 0 1 ${p(mid + half)}Z`; };
const LAY = [['heart', 'Heart'], ['lungs', 'Lungs'], ['liver', 'Liver'], ['guts', 'Guts'], ['vessels', 'Arteries'], ['bone', 'Bones']];
$('layers').innerHTML = LAY.map(([k, t]) => `<button data-l="${k}" aria-pressed="true">${t}</button>`).join('');
function sync() {
  const ex = S.mode === 'explore', g = G[S.mode], hu = S.mode === 'hunt';
  $('setBox').hidden = $('lookBox').hidden = !ex; $('gameHead').hidden = ex || hu; $('setupRow').hidden = $('weapon').hidden = hu; $('panel').className = ex ? '' : 'game';
  const setupText = `${S.gun && W >= 520 ? 'Firearm. ' : ''}${S.tree ? `${W < 520 ? 'Stand' : 'Tree stand,'} ${Math.round(S.ht)} ft` : W < 520 ? 'Blind' : 'Ground blind'}, ${S.yd} yd`;
  $('setup').textContent = ex ? `${W < 520 ? '' : angleName(S.az) + '. '}${setupText}` : g.phase === 'end' ? 'Round over' : setupText + (WXT[((S.mode === 'hunt' ? hunting.day : g.cur && g.cur.wx) || {}).sky] || '');
  $('vShoot').setAttribute('aria-pressed', !S.free); $('vFree').setAttribute('aria-pressed', S.free); $('vShoot').hidden = $('vFree').hidden = !ex && locked();
  canvas.classList.toggle('aim', !ex && locked());
  if (!ex) { $('round').textContent = g.phase === 'end' ? 'Round over' : `Deer ${Math.min(g.phase === 'done' ? g.n : g.n + 1, ROUNDS)} of ${ROUNDS}`; $('pts').textContent = g.pts; $('pips').innerHTML = Array.from({ length: ROUNDS }, (_, i) => `<i style="background:${g.log[i] ? css[{ good: 'good', miss: 'warn', bad: 'bad' }[g.log[i]]] : 'var(--line)'}"></i>`).join(''); $('next').textContent = hu ? 'Back to the map' : g.n >= ROUNDS ? 'See your score' : 'Next deer'; }
  $('gear').hidden = !ex && g.phase === 'done'; $('wBow').setAttribute('aria-pressed', !S.gun); $('wGun').setAttribute('aria-pressed', S.gun); $('heads').hidden = S.gun; $('hFixed').setAttribute('aria-pressed', S.head === 'fixed'); $('hMech').setAttribute('aria-pressed', S.head === 'mechanical');
  $('gearNote').textContent = S.gun ? 'Deer rifle or slug. Breaks bone and keeps going, with a wide wound.' : S.head === 'fixed' ? 'About a 1⅛ inch cut. Drives deeper and handles bone better.' : 'About a 2 inch cut. More forgiving at the edges, stops sooner on bone and long angles.';
  $('release').textContent = S.gun ? 'Fire' : 'Release arrow'; $('clear').textContent = S.gun ? 'Clear shot' : 'Remove arrow'; $('gsetup').options[2].textContent = 'Tree stand only';
  $('readHelp').textContent = (S.gun ? 'The orange line is the bullet going in.' : 'The arrow is in.') + ' This is what you saw at the shot. Drag to walk up and look from any side, then answer both.';
  $('shootHelp').textContent = `Tap the deer where you would aim. Tap again or use the arrow keys to adjust, then ${S.gun ? 'fire' : 'release'}. Pinch or scroll to zoom. If it is a bad shot, let him walk.`;
  $('pass').textContent = hu ? 'Wait for a better angle' : 'Let him walk';
  if (hu) $('shootHelp').textContent = `${g.stop ? 'He took a few steps and stopped' : 'He stopped'} at ${S.yd} yards. Tap where you would aim, tap again to adjust, then release. If the angle is bad, wait. He may turn, or he may leave.`;
  $('wedgeF').setAttribute('d', wedge(0, S.gun ? 20 : 72)); $('wedgeB').setAttribute('d', wedge(180, 22)); $('dist').max = maxYd();
  $('me').setAttribute('transform', `rotate(${S.az})`); $('dial').setAttribute('aria-valuenow', Math.round(S.az)); $('dial').setAttribute('aria-valuetext', angleName(S.az));
  for (const b of $('angles').children) b.setAttribute('aria-pressed', angleName(S.az) === b.textContent);
  $('sGround').setAttribute('aria-pressed', !S.tree); $('sTree').setAttribute('aria-pressed', S.tree); $('hRow').hidden = !S.tree;
  $('height').value = S.ht; $('hOut').textContent = Math.round(S.ht) + ' ft'; $('dist').value = S.yd; $('dOut').textContent = S.yd + ' yd'; $('xray').value = S.xray; $('xOut').textContent = S.xray + '%';
  for (const b of $('layers').children) b.setAttribute('aria-pressed', !!S.layers[b.dataset.l]); $('tZone').setAttribute('aria-pressed', S.zone); $('tTags').setAttribute('aria-pressed', S.tags);
  rate(); dirty = true;
}
function changed(anim) { S.free = false; if (shot) clearShot(); $('report').hidden = true; if (anim) go(shooterCam()); else { tween = null; Object.assign(C, shooterCam()); } needZone(); sync(); }
$('angles').onclick = e => { const a = e.target.dataset.a; if (a == null) return; const right = wrap(S.az) <= 180; S.az = wrap(right ? +a : -a); changed(1); };
function gear(f) {                                                        // same shot, different gear: re-run it so the two can be compared
  f(); const keep = S.mode === 'explore' && shot; if (S.yd > maxYd()) { S.yd = 20; if (keep) clearShot(), $('report').hidden = true, S.free = false; } if (!S.free) { tween = null; Object.assign(C, shooterCam()); }
  if (S.mode === 'hunt') return huntRound();
  if (S.mode !== 'explore') { G[S.mode].cur = null; if (G[S.mode].phase !== 'end') return startRound(); }
  if (keep && shot) { setShot(shot.o, shot.d); track.visible = !!shot.r; showReport(shot, {}); } needZone(); sync();
}
$('wBow').onclick = () => S.gun && gear(() => S.gun = false); $('wGun').onclick = () => S.gun || gear(() => S.gun = true);
$('hFixed').onclick = () => gear(() => S.head = 'fixed'); $('hMech').onclick = () => gear(() => S.head = 'mechanical');
$('sGround').onclick = () => { S.tree = false; changed(1); }; $('sTree').onclick = () => { S.tree = true; changed(1); };
$('height').oninput = e => { S.ht = +e.target.value; changed(); }; $('dist').oninput = e => { S.yd = +e.target.value; changed(); };
$('xray').oninput = e => { S.xray = +e.target.value; setX(S.xray / 100); sync(); };
$('layers').onclick = e => { const l = e.target.dataset.l; if (l) { S.layers[l] = !S.layers[l]; applyLook(); sync(); } };
$('tZone').onclick = () => { S.zone = !S.zone; sync(); }; $('tTags').onclick = () => { S.tags = !S.tags; sync(); };
$('vShoot').onclick = () => { S.free = false; S.zoom = 1; go(shooterCam()); sync(); }; $('vFree').onclick = () => { S.free = true; sync(); };
$('clear').onclick = () => { clearShot(); $('report').hidden = true; sync(); };
$('release').onclick = fire; $('pass').onclick = passShot; $('next').onclick = () => S.mode === 'hunt' ? hunting.done(G.hunt.got, G.hunt.key, HITS[G.hunt.key] ? hit(G.hunt.key) : null) : startRound(); $('again').onclick = () => { G[S.mode] = newGame(); startRound(); };
$('gsetup').onchange = () => { if (G.shoot.phase === 'aim') startRound(); };
for (const q of ['q1', 'q2']) $(q).onclick = e => { const v = e.target.dataset.v; if (v == null || e.target.disabled) return; ans[q] = v; for (const b of $(q).children) b.setAttribute('aria-pressed', b === e.target); $('check').disabled = !(ans.q1 && ans.q2); };
$('check').onclick = checkRead;
{
  const d = $('dial'); let on = false; const set = e => { const r = d.getBoundingClientRect(); S.az = wrap(Math.round(Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) / RAD)); changed(); };
  d.onpointerdown = e => { on = true; d.setPointerCapture(e.pointerId); set(e); }; d.onpointermove = e => on && set(e); d.onpointerup = d.onpointercancel = () => on = false;
  d.onkeydown = e => { const k = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key]; if (k) { e.preventDefault(); S.az = wrap(S.az + k); changed(); } };
}
let keepEx = { az: S.az, tree: S.tree, ht: S.ht, yd: S.yd };
function mode(m, first) {
  if (m === S.mode && !first) return; if (S.mode === 'explore' && !first) keepEx = { az: S.az, tree: S.tree, ht: S.ht, yd: S.yd };
  S.mode = m; S.zoom = 1; S.free = false; clearShot(); pin = null; pendingReport = null; for (const i of ['report', 'shootBox', 'readBox', 'endBox']) $(i).hidden = true; $('panel').scrollTop = 0;
  if (m !== 'hunt' && hadGun) { S.gun = true; hadGun = false; }
  if (m === 'explore') { setWx(); Object.assign(S, keepEx); S.yd = Math.min(S.yd, maxYd()); setX(S.xray / 100); Object.assign(C, shooterCam()); tween = null; needZone(); sync(); }
  else { if (!G[m]) G[m] = newGame(); if (m === 'hunt') huntRound(); else startRound(G[m].phase === 'aim' || G[m].phase === 'ask'); }
}

// ------------------------------------------------------------------ start
async function load() {
  const r = await fetch('buck-model.json'); if (!r.ok) throw new Error(r.status); const rd = r.body.getReader(), parts = []; let n = 0;
  for (; ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; $('bar').style.width = Math.min(100, n / 25800) + '%'; $('loadtext').textContent = `Loading the buck, ${(n / 1e6).toFixed(1)} of 2.6 MB`; }
  return JSON.parse(await new Blob(parts).text());
}
let boot = null, entered = false;
const load1 = async saved => {
  if (saved && saved.S) { Object.assign(S, saved.S, { mode: 'explore', free: false, zoom: 1 }); keepEx = saved.ex || keepEx; Object.assign(G, saved.G || {}, { hunt: null }); }
  try { build(await load()); } catch (e) { $('loadtext').textContent = 'The deer did not load. Reload the page to try again.'; throw e; }
  ready = true; $('load').remove(); requestAnimationFrame(frame);
};
window.ShotApp = {
  boot: saved => boot = boot || load1(saved),
  show(on) { live = on; if (on) { size(); dirty = true; } },
  async setMode(m) { await boot; if (m !== S.mode) mode(m, false); else if (!entered) mode(m, true); entered = true; },
  async hunt(req) { await boot; size(); hunt(req); entered = true; },
  save: () => ({ S: { ...S, gun: S.gun || hadGun, ...(S.mode === 'explore' ? {} : keepEx) }, ex: keepEx, G: JSON.parse(JSON.stringify({ ...G, hunt: null })) })
};
window.__s = { S, G, C, go: () => dirty = true, get shot() { return shot; }, get zone() { return zoneInfo; }, aim: (x, y) => { pin = { x, y }; $('release').disabled = false; dirty = true; }, spot() { aim(); const p = zoneInfo.best.clone().project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; } };
}
