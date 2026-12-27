/* The clock, the score, hunger, and what happens when you do not eat. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp } = WW.m, DT = WW.DT, { hypot, max, min, atan2, cos, sin, abs } = Math, { emit, noise } = WW.sim;
  /* Points, worth more the faster they follow one another. */
  WW.points = function (s, what, n, x, y, z, label) { const q = s.score; q.chain = q.chainT > 0 ? min(9, q.chain + 1) : 1; q.chainT = C.points.chain; q.best = max(q.best, q.chain); const got = Math.round(n * (1 + (q.chain - 1) * 0.25)); q.points += got; q.counts[what] = (q.counts[what] || 0) + 1; emit(s, 'score', { what, n: got, chain: q.chain, x, y, z: z || 60, label }); };
  WW.feed = function (s, what) { const p = s.player, n = C.eat[what] || 10; p.hunger = max(0, p.hunger - n); p.hp = min(WW.maxHp(p), p.hp + n * C.hunger.heal); p.growth += n >= 40 ? 2 : n >= 14 ? 1 : 0.5; const z = C.wolf.grow; let k = 0; for (let i = 0; i < z.length; i++) if (p.growth >= z[i]) k = i; if (k > p.size) { p.size = k; p.r = C.wolf.r * C.wolf.scale[k]; p.tall = C.wolf.tall * C.wolf.scale[k]; p.hp = WW.maxHp(p); emit(s, 'grow', { size: k }); } };
  function step(s, inp) {
    const p = s.player, q = s.score; q.chainT = max(0, q.chainT - DT); if (q.chainT === 0) q.chain = 0; if (s.mode !== 'night') { p.rage = null; return; }
    s.night.t += DT; const left = s.night.length - s.night.t; if (left <= C.night.warn && s.frame % 300 === 0) emit(s, 'bell'); if (left <= 0) { finish(s, 'dawn'); return; }
    if (p.eat) return; const was = p.hunger; if (!p.rage) p.hunger = min(100, p.hunger + C.hunger.rate * DT); if (was < C.hunger.warn && p.hunger >= C.hunger.warn) emit(s, 'hungry'); if (p.hunger >= C.hunger.rage && !p.rage && p.state !== 'change') begin(s); if (p.rage) drive(s, inp);
  }
  const finish = (s, why) => { if (!s.over) { s.over = { why, t: 0 }; emit(s, why); } };
  function begin(s) { const p = s.player, l = s.bosses.filter((b) => b.mode !== 'dead'); if (p.form !== 'wolf') WW.become(s, 'wolf'); p.eat = null; p.attack = null; const b = l.length ? l[(WW.rnd(s) * l.length) | 0] : null; p.rage = { t: 0, boss: b ? b.id : 0, i: 0, path: null, stuck: 0, x: p.x, y: p.y }; emit(s, 'rage', { boss: b ? b.kind : null }); noise(s, p.x, p.y, 1200, 'howl', 'player'); }
  /* The beast has the reins. It runs to the strongest thing it can smell out and goes for its throat. All you can still do is dodge. */
  function drive(s, inp) {
    const p = s.player, r = p.rage, b = s.bosses.find((o) => o.id === r.boss), dodge = inp.dodge || (inp.jump && !s.prev.jump); for (const k of ['run', 'jump', 'attack', 'heavy', 'dodge', 'use', 'change', 'drop']) inp[k] = false; inp.x = inp.y = 0; r.t += DT; p.stamina = max(p.stamina, 40); p.tired = false;
    if (!b || b.mode === 'dead' || r.t > 150) { p.rage = null; p.hunger = C.hunger.after; emit(s, 'calm'); return; } const d = hypot(b.x - p.x, b.y - p.y); inp.aim = atan2(b.y - p.y, b.x - p.x);
    if (d < 420 && geo.sees(p.x, p.y, p.z + 50, b.x, b.y, b.z + 50)) { b.mode = b.mode === 'idle' ? 'fight' : b.mode; r.path = null; const k = p.r + b.r; if (dodge) { inp.dodge = true; const a = inp.aim + (WW.rnd(s) < 0.5 ? 1.9 : -1.9); inp.x = cos(a); inp.y = sin(a); return; } if (d > k + 52) { inp.x = cos(inp.aim); inp.y = sin(inp.aim); inp.run = d > 200; } else { r.i += DT; if (r.i > 0.34) { r.i = 0; inp.attack = true; } } if (d < 170 && d > 120 && WW.rnd(s) < 0.03) inp.attack = true; return; }
    if (!r.path && s.routes > 0) { s.routes--; const l = geo.route(p.x, p.y, b.x, b.y, 90000); r.path = l || [[b.x, b.y]]; r.i = 0; } if (!r.path) return; const t = r.path[min(r.i | 0, r.path.length - 1)], a = atan2(t[1] - p.y, t[0] - p.x); inp.x = cos(a); inp.y = sin(a); inp.run = true; if (hypot(t[0] - p.x, t[1] - p.y) < 60) r.i = (r.i | 0) + 1; if (r.i >= r.path.length) { r.path = null; r.i = 0; }
    r.stuck = hypot(p.x - r.x, p.y - r.y) > 60 ? ((r.x = p.x), (r.y = p.y), 0) : r.stuck + DT; if (r.stuck > 2) { r.stuck = 0; r.path = null; } const prey = [...s.people, ...s.guards].some((o) => o.hp > 0 && o.mode !== 'in' && hypot(o.x - p.x, o.y - p.y) < 90); if (prey && p.ground && !p.attack) inp.attack = true;
  }
  WW.mod.night = { step }; WW.finish = finish;
})(typeof globalThis !== 'undefined' ? globalThis : window);
