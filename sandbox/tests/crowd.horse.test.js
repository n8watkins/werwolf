/* Horses: what the wolf can strike in the shafts and in a stable, who hears it, and what is left of it the next day. */
const { test, assert, WW, geo, sim, hypot, abs, max, game, put, run, out, afraid, P } = require('./crowd.sim.js');
const calm = (s) => { s.guards = []; s.bosses = []; s.player.hunger = 20; s.player.hp = WW.maxHp(s.player); };
/* The wolf at the side of a horse that is walking, and nobody has noticed him. */
const beside = (seed, day) => { const s = game(day ? 'day' : 'night', 'wolf', 10700, 6300); calm(s); put(s.player, 10700, 6300); run(s, 3, () => calm(s)); const p = s.player, c = s.carts.filter((q) => q.v > 30 && !q.loose && q.driver).sort((a, b) => hypot(a.hx - p.x, a.hy - p.y) - hypot(b.hx - p.x, b.hy - p.y))[seed || 0]; assert.ok(c, 'a cart that moves'); return { s, p, c }; };
const nag = (s, c) => s.animals.find((o) => o.id === -5000 - c.key), next = (p, c) => put(p, c.hx - Math.sin(c.ha) * 34, c.hy + Math.cos(c.ha) * 34), plain = (s) => assert.deepEqual(JSON.parse(JSON.stringify(s.carts)), s.carts);
/* Somewhere he does not see this cart from. */
const hide = (s, q) => { for (const r of [900, 1200, 1500]) for (let a = 0; a < 6.2; a += 0.3) { const x = q.x + Math.cos(a) * r, y = q.y + Math.sin(a) * r; if (!geo.free(x, y)) continue; put(s.player, x, y); if (WW.mod.crowd.kit.unseen(s, q.x, q.y)) return; } assert.fail('nowhere to hide'); };
const kill = (g) => { const { s, p, c } = g; next(p, c); sim.step(s, {}); WW.hurt(s, nag(s, c), 9999, { heavy: true }); sim.step(s, {}); return g; };

test('every horse in the shafts can be struck, stands where the cart has her, and is drawn once', () => {
  const { s, c } = beside(); run(s, 2, () => { calm(s); for (const q of s.carts) { const o = nag(s, q); assert.ok(o && o.sunk && o.hp > 0); assert.ok((q.loose ? hypot(o.x - q.loose.x, o.y - q.loose.y) : hypot(o.x - q.hx, o.y - q.hy)) < 1); } });
  assert.equal(new Set(s.animals.map((o) => o.id)).size, s.animals.length); assert.ok(WW.around(s, c.hx, c.hy, 30).includes(nag(s, c)), 'a blow finds her'); plain(s);
});
test('struck she screams, rears and then pulls, is heard for 45 m, and the driver is off the board', () => {
  const { s, p, c } = beside(); next(p, c); sim.step(s, {}); const o = nag(s, c), hp = o.hp; WW.hurt(s, o, 20, {}); const seen = []; let heard = 0, rear = 0, fast = 0; run(s, 4, () => { calm(s); for (const f of s.fx) seen.push(f); for (const n of s.noises) if (n.kind === 'neigh' && n.by === o.id) heard = max(heard, n.r); rear = max(rear, c.rear); fast = max(fast, c.loose ? c.loose.v : c.v); });
  assert.equal(heard, 1800); assert.ok(seen.some((f) => f.k === 'neigh' && f.hurt && f.key === c.key)); assert.ok(rear > 0.9, 'rears ' + rear); assert.ok(fast > 150, 'pulls ' + fast); assert.equal(c.driver, false); assert.ok(o.hp < hp && o.hp > 0); assert.ok(!c.dead);
});
test('nobody runs away because of a horse, they look round', () => {
  const { s, p, c } = beside(0, true); WW.become(s, 'man'); put(p, 1900, 7300); run(s, 1); put(p, c.hx + 500, c.hy); run(s, 1); const was = afraid(s).length, near = s.people.filter((o) => out(o) && o.mode === 'walk' && hypot(o.x - c.hx, o.y - c.hy) < 1500); assert.ok(near.length > 4); WW.wild.neigh(s, nag(s, c), c.hx, c.hy, c.key); run(s, 0.3); assert.ok(near.filter((o) => o.eye > s.time).length > near.length * 0.6, 'they look'); assert.ok(afraid(s).length <= was);
});
test('she falls in the shafts, the cart stands there for good, and the wolf can eat of her', () => {
  const { s, p, c } = kill(beside()), o = nag(s, c), at = [c.x, c.y, o.x, o.y]; assert.ok(c.dead); assert.equal(o.mode, 'dead'); assert.ok(!o.sunk, 'now she is drawn as a body'); assert.equal(s.dead.length, 0, 'she is not one of the dead of the town'); assert.ok(hypot(o.x - c.x, o.y - c.y) < 130);
  put(p, o.x - Math.sin(o.heading) * 40, o.y + Math.cos(o.heading) * 40); p.heading = Math.atan2(o.y - p.y, o.x - p.x); const lost = s.lost; let food = 0; run(s, 14, () => { calm(s); food = max(food, o.eaten || 0); }, (t) => ({ use: t > 0.2 && t < 0.24 })); assert.ok(food > 0, 'eats'); assert.equal(s.lost, lost, 'she costs him nothing of Kester'); assert.equal(o.mode, 'dead', 'and still lies there');
  put(p, 1900, 7300); run(s, 60, () => calm(s)); assert.deepEqual([c.x, c.y, o.x, o.y].map(Math.round), at.map(Math.round)); assert.equal(c.driver, false); plain(s);
  const [x, y] = c.lies, b = geo.near(x, y, 10).filter((q) => q.key === c.key && q.kind === 'horse'); put(p, x + 200, y); run(s, 0.1); assert.ok(geo.near(x, y, 10).some((q) => q.key === c.key && q.kind === 'horse' && q.top > geo.STEP && q.top < 30), 'one has to go round her ' + b.length);
});
test('people get past the cart and the body, and nobody stands in it', () => {
  const { s, p, c } = kill(beside(0, true)); WW.become(s, 'man'); const a = c.ha, side = [1, -1].map((k) => [c.x - Math.sin(a) * k * 200, c.y + Math.cos(a) * k * 200]); put(p, ...(side.find((q) => geo.free(...q)) || [c.x - 400, c.y])); let through = 0, inBody = 0; const was = new Map();
  run(s, 90, () => { p.hp = 60; for (const o of s.people) if (o.mode === 'walk' && o.z < 20) { const f = (o.x - c.lies[0]) * Math.cos(a) + (o.y - c.lies[1]) * Math.sin(a), l = abs(-(o.x - c.lies[0]) * Math.sin(a) + (o.y - c.lies[1]) * Math.cos(a)); if (abs(f) < 30 && l < 9) inBody++; if (l < 260 && abs(f) < 500) { const g = was.get(o.id); if (g && Math.sign(f) !== g) through++; was.set(o.id, Math.sign(f)); } } });
  console.log('# past her in 90 s: ' + through + ', in the body ' + inBody + ' steps'); assert.ok(through > 2); assert.ok(inBody < 30);
});
test('a cart that comes up behind her stops, and turns back when nobody sees it', () => {
  let tried = 0; for (const i of [0, 1, 2, 3]) { const g = beside(i); for (let n = 0; n < 40 && g.c.d < 640; n++) run(g.s, 0.5, () => calm(g.s)); if (g.c.d < 640 || g.c.loose) continue; const { s, c } = kill(g), q = s.carts.find((v) => v !== c), k = 420; Object.assign(q, { way: c.way.slice(), d: c.d - k, x: c.x - Math.cos(c.ha) * k, y: c.y - Math.sin(c.ha) * k, a: c.ha, ha: c.ha, v: 60, loose: null, fright: 0, driver: true, node: -1, nag: 0 }); s.carts = [c, q]; let near = 1e9, wait = 0, gone = 0; let hid = null; for (let a = 0; a < 6.2 && !hid; a += 0.3) for (const r of [900, 1200]) { const x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r; if (!hid && geo.free(x, y) && [420, 330, 270, 210, 150].every((f) => !geo.sees(x, y, 62, c.x - Math.cos(c.ha) * f, c.y - Math.sin(c.ha) * f, 46))) hid = [x, y]; } if (!hid) continue; put(s.player, ...hid); WW.become(s, 'man');
    run(s, 60, () => { calm(s); if (q.block > 10 && q.block < 10.02) hide(s, q); if (hypot(q.hx - c.x, q.hy - c.y) < 600) { near = Math.min(near, hypot(q.hx - c.x, q.hy - c.y)); wait = max(wait, q.block || 0); } else gone = 1; }); tried++; console.log('# nearest ' + near.toFixed(0) + ', waited ' + wait.toFixed(0) + ' s'); assert.ok(near > 60, 'does not drive into it: ' + near); assert.ok(wait > 15, 'waits ' + wait); assert.ok(gone, 'and is not there for ever'); }
  assert.ok(tried > 0);
});
test('the day after she lies there still, and he whose horse she was stands beside her', () => {
  let stood = 0; for (const i of [0, 1, 2]) { const { s, c } = kill(beside(i)); const l = JSON.parse(JSON.stringify(WW.mod.crowd.kit.nags(s))); assert.equal(l.length, 1); assert.ok(l[0].man, 'she was somebody’s'); const d = sim.newGame(5, { mode: 'day', form: 'man', nags: l }); assert.ok(!d.carts.some((v) => v.man === l[0].man && v.driver), 'he drives nobody else’s'); put(d.player, c.lies[0] - 300, c.lies[1]); run(d, 2, () => { d.guards = []; }); const q = d.carts.find((v) => v.old), o = nag(d, q); assert.ok(q && o && o.hp === 0); assert.ok(hypot(o.x - l[0].lies[0], o.y - l[0].lies[1]) < 1);
    const w = d.people.find((v) => v.id === l[0].man && v.mode === 'walk'); if (!w) continue; stood++; assert.equal(w.act, 'mourn'); assert.ok(hypot(w.x - o.x, w.y - o.y) < 80); const said = new Set(); put(d.player, w.x + 60, w.y + 10); run(d, 90, () => { d.guards = []; /* or they lead him away from there */ for (const v of d.said) if (v.id === w.id) said.add(v.text || v.line); }); assert.ok([...said].some((v) => WW.mod.crowd.WORDS.NAG.own.includes(v)), [...said].join('|')); assert.deepEqual(WW.mod.crowd.kit.nags(d), [], 'and is not carried over a second time'); plain(d); }
  assert.ok(stood > 0, 'somebody weeps over her');
});
test('a night without a dead horse leaves nothing, and what is damaged is left out', () => {
  const { s } = beside(); assert.deepEqual(WW.mod.crowd.kit.nags(s), []); const d = sim.newGame(5, { mode: 'day', form: 'man' }), n = d.carts.length; d.nags = [null, { at: [1, 2, null], lies: [1, 2, 3] }]; run(d, 0.1); assert.equal(d.carts.length, n);
});
test('a saved game goes on the same', () => {
  const { s } = kill(beside()); run(s, 2, () => calm(s)); const t = JSON.parse(JSON.stringify(s)), go = (g) => { run(g, 5, () => calm(g)); return JSON.stringify([g.carts, g.animals.filter((o) => o.kind === 'horse')]); }; const one = go(s); assert.equal(go(t), one);
});
test('in a stable they stand in their stalls, and when one is struck the others scream too', () => {
  const S = geo.world.spots, was = S.stable; S.stable = { horses: [[10700, 6300, 0], [10700, 6360, 0], [10700, 6420, 0]] }; try {
    const s = game('night', 'man', 9900, 6300); run(s, 1, () => calm(s)); const l = s.animals.filter((o) => o.id <= -7000); assert.equal(l.length, 3); assert.ok(l.every((o) => !o.sunk && o.mode === 'graze')); WW.hurt(s, l[0], 20, {}); const who = new Set(); run(s, 2, () => { calm(s); for (const f of s.fx) if (f.k === 'neigh' && f.id <= -7000) who.add(f.id); }); assert.equal(who.size, 3); assert.ok(l.every((o, i) => hypot(o.x - 10700, o.y - 6300 - i * 60) < 1));
    WW.hurt(s, l[0], 999, { heavy: true }); run(s, 70, () => calm(s)); assert.equal(l[0].mode, 'dead'); assert.ok(s.animals.includes(l[0]), 'and her body stays');
  } finally { if (was) S.stable = was; else delete S.stable; }
});
