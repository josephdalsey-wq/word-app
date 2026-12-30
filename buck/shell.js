// Moves between the map half (HuntApp) and the buck half (ShotApp), and carries the shot from one to the other.
{
const $ = i => document.getElementById(i);
const VIEW = { hunt: ['hunt', 'puzzle'], map: ['hunt', 'explore'], guide: ['hunt', 'guide'], anatomy: ['shot', 'explore'], shoot: ['shot', 'shoot'], read: ['shot', 'read'] };
const MAIN = [['Hunt', ['hunt']], ['Scout', ['map', 'guide']], ['Shoot', ['anatomy', 'shoot', 'read']]], NAME = { map: 'Live map', guide: 'Field guide', anatomy: 'Anatomy', shoot: 'Take the shot', read: 'Call the hit' };
const OLD = { puzzle: 'hunt', explore: 'anatomy' }, last = { Scout: 'map', Shoot: 'anatomy' };                         // links people already have still work
const apps = () => ({ hunt: window.HuntApp, shot: window.ShotApp }); let now = '', saved = {}, midHunt = false;

const tabs = (el, list, pick) => {                                                                        // list: [label, view, selected]
  el.innerHTML = list.map(([t, v, on]) => `<button role="tab" data-v="${v}" aria-selected="${on}" tabindex="${on ? 0 : -1}">${t}</button>`).join('');
  el.onclick = e => { const v = e.target.dataset.v; if (v) pick(v); };
  el.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { const n = (list.findIndex(l => l[2]) + d + list.length) % list.length; pick(list[n][1]); el.children[n].focus(); } };
};
function draw() {
  const at = MAIN.find(m => m[1].includes(now)); if (at[1].length > 1) last[at[0]] = now;
  tabs($('main'), MAIN.map(([t, v]) => [t, v.length > 1 ? last[t] : v[0], t === at[0]]), go);
  for (const [id, app] of [['h-sub', 'hunt'], ['s-sub', 'shot']]) { const show = at[1].length > 1 && VIEW[now][0] === app; $(id).hidden = !show; if (show) tabs($(id), at[1].map(v => [NAME[v], v, v === now]), go); }
}
function face(app) { for (const a of ['hunt', 'shot']) { $(a).hidden = a !== app; if (apps()[a]) apps()[a].show(a === app); } }
function go(v) {
  const [app, m] = VIEW[v]; now = v; midHunt = false; draw(); face(app); if (location.hash.slice(1) !== v) try { history.replaceState(null, '', '#' + v); } catch { }
  const A = apps()[app]; if (!A) return; A.boot(saved[app], m); A.setMode(m);
}
// the buck is in range: swap to the 3D deer, then come back with the result
function shoot(req) { midHunt = true; $('s-sub').hidden = true; face('shot'); const A = window.ShotApp; A.boot(saved.shot); A.hunt(req); }
window.Shell = { go, shoot };
addEventListener('hashchange', () => { let h = location.hash.slice(1); h = OLD[h] || h; if (VIEW[h] && h !== now) go(h); });

function start(d) {
  saved = d || {}; let h = location.hash.slice(1); h = OLD[h] || h; go(saved.now || (VIEW[h] ? h : 'hunt'));
  setTimeout(() => window.ShotApp && ShotApp.boot(saved.shot), 2500);                                      // fetch the big deer early so the first shot does not wait
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ now, hunt: window.HuntApp && HuntApp.save(), shot: window.ShotApp && ShotApp.save() }));
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
}
