/* The trail that leads him. Somebody gave him a thing of the one he follows (lead.js, s.lead.thing 2): from then on, as long as he hunts, their scent is in the streets wherever he is, and goes from close beside him to them.
 * Before they have set out it goes to the door they will come from, and after that it goes after them. It keeps to the streets, so it never goes through a wall. hunt_look.js draws it, hunt.js makes him faster on it, and what he smells on the way the voice in his head says (tempt.js).
 * s.trail is null or plain data: { l: [[x, y], ...] a point every T.step, n: the running number of the first of them, k: which of them he is nearest to, off: how far he is from it, went: how far he has followed it, age: seconds since it was laid like this, left: how far it still is, to: where it ends, at: when he last smelled something }.
 * How many places he has found is s.lead.smelt, 0 to 3: that goes with him from night to night (lead.js). No dice are thrown, and without a thing nothing here does anything. */
(function (root) {
  const WW = root.WW, geo = WW.geo, DT = WW.DT, { wrap } = WW.m, { hypot, min, max, atan2, cos, round, abs } = Math;
  /* step: from point to point. foot: nearer than this it does not keep to the streets. off: so far from it a new one is laid. look: every so many steps it is seen where he and they are. again: seconds until it is asked whether there is a shorter way. near: so close he is on it. finds: after these shares of the way he smells what happened there, and never two of them within `gap` seconds. least: and only after so much of it. */
  const T = { step: 80, foot: 1500, off: 420, look: 10, again: 6, near: 130, finds: [0.2, 0.45, 0.7], gap: 12.5, least: 500 };

  // ---- The streets -----------------------------------------------------------------
  let net = { w: null };
  function graph() {
    const w = geo.world; if (net.w === w) return net; const E = WW.mod.crowd.plan().edges, N = w.streets.nodes, to = N.map(() => []), l = [];
    for (const e of E) { const a = N[e.a], b = N[e.b]; if (!geo.walkable(a.x, a.y, b.x, b.y)) continue; l.push(e); to[e.a].push([e.b, e.L]); to[e.b].push([e.a, e.L]); } return (net = { w, l, to, N });
  }
  /* The place in a street that is nearest: { e, t, x, y, d }. Rather one he can walk to straight away. */
  function onto(x, y) {
    const l = graph().l.map((e) => { const t = max(0, min(e.L, (x - e.ax) * e.ux + (y - e.ay) * e.uy)), u = e.ax + e.ux * t, v = e.ay + e.uy * t; return { e, t, x: u, y: v, d: hypot(x - u, y - v) }; }).sort((a, b) => a.d - b.d).slice(0, 4);
    return l.find((q) => q.d < 260 && geo.walkable(x, y, q.x, q.y)) || l[0] || null;
  }
  /* From one place to another, or null: near by the way on foot, through alleys and yards; further off along the streets. */
  function way(ax, ay, bx, by) {
    if (hypot(bx - ax, by - ay) < T.foot) { const l = geo.route(ax, ay, bx, by, 3000), e = l && l[l.length - 1]; if (e && hypot(e[0] - bx, e[1] - by) < 60) return hypot(l[0][0] - ax, l[0][1] - ay) > 1 ? [[ax, ay], ...l] : l; }
    const { to, N } = graph(), A = onto(ax, ay), B = onto(bx, by); if (!A || !B) return null; let mid = null;
    if (A.e === B.e) mid = []; else {
      const cost = N.map(() => 1e9), from = N.map(() => -1), done = new Set(); cost[A.e.a] = A.t; cost[A.e.b] = A.e.L - A.t;
      for (;;) { let c = -1; for (let i = 0; i < N.length; i++) if (!done.has(i) && cost[i] < 1e9 && (c < 0 || cost[i] < cost[c])) c = i; if (c < 0) break; done.add(c); for (const [q, d] of to[c]) if (cost[c] + d < cost[q]) { cost[q] = cost[c] + d; from[q] = c; } }
      const last = cost[B.e.a] + B.t < cost[B.e.b] + B.e.L - B.t ? B.e.a : B.e.b; if (cost[last] >= 1e9) return null; mid = []; for (let c = last; c >= 0; c = from[c]) mid.unshift([N[c].x, N[c].y]);
    }
    const l = [...(A.d > 60 ? geo.walkable(ax, ay, A.x, A.y) ? [[ax, ay]] : [[ax, ay], ...(geo.route(ax, ay, A.x, A.y, 1500) || [])] : []), [A.x, A.y], ...mid, [B.x, B.y]]; /* from a square or a yard first to the street */ if (B.d > 6) { if (geo.walkable(B.x, B.y, bx, by)) l.push([bx, by]); else l.push(...(geo.route(B.x, B.y, bx, by, 1500) || [])); } return l;
  }
  /* A point every T.step along it. */
  function even(l) {
    const out = [l[0].slice(0, 2).map(round)]; let rest = T.step; for (let i = 1; i < l.length; i++) { const [ax, ay] = l[i - 1], [bx, by] = l[i], L = hypot(bx - ax, by - ay); let t = rest; while (t <= L) { out.push([round(ax + ((bx - ax) * t) / L), round(ay + ((by - ay) * t) / L)]); t += T.step; } rest = t - L; }
    const e = l[l.length - 1], z = out[out.length - 1]; if (hypot(e[0] - z[0], e[1] - z[1]) > 20) out.push([round(e[0]), round(e[1])]); return out;
  }

  // ---- Step by step ------------------------------------------------------------------
  /* Where it goes to: the door they come from, or themselves. null: there is nobody to go to. */
  function target(s) {
    const L = s.lead, p = s.player; if (s.mode !== 'night' || s.story || s.lane || !L || L.thing !== 2 || p.form !== 'wolf' || L.state === 'over' || L.state === 'held') return null;
    if (L.state === 'known') { const W = WW.MARKS[L.mark].walk[0], q = geo.world.spots[W.at] || geo.world.rooms.find((r) => r.kind === W.at); return q ? [q.x, q.y] : null; } const o = WW.marks.where(s); return o ? [o.x, o.y] : null;
  }
  function lay(s, R, to) {
    const p = s.player, l = way(p.x, p.y, to[0], to[1]); if (!l) return R; const e = even(l), left = e.length * T.step; if (R && R.off < T.off && left > R.left * 0.8 - 150) { R.age = 0; return R; } // the old one still does
    return { l: e, n: R ? R.n + R.l.length + 2 : 0, k: 0, off: 0, went: R ? R.went : 0, age: 0, left, to: s.lead.state, at: R ? R.at : -99, since: s.time };
  }
  function follow(s, R, to) {
    const p = s.player, l = R.l, z = l[l.length - 1], d = hypot(to[0] - z[0], to[1] - z[1]), was = R.k; let b = 1e9; for (let i = 0; i < l.length; i++) { const e = hypot(l[i][0] - p.x, l[i][1] - p.y); if (e < b) { b = e; R.k = i; } } R.off = b;
    if (R.k > was && b < T.near * 2) R.went += (R.k - was) * T.step; if (R.k > 4) { const n = R.k - 4; l.splice(0, n); R.n += n; R.k -= n; }
    if (d > T.step) { if (d < T.step * 3 && geo.walkable(z[0], z[1], to[0], to[1])) l.push([round(to[0]), round(to[1])]); else return null; } R.left = (l.length - 1 - R.k) * T.step; return R;
  }
  const hunts = (s) => !!s.sense && s.sense.k > 0.3, age = (s) => WW.tempt.stage(s), NAME = { clerk: 'ingram', carter: 'wilkin', kitchen: 'alwin' };
  const id = (g, i, s) => { const k = `head-${g}-${i}`, a = age(s); return a ? k + 'bc'[a - 1] : k; };
  /* What the voice says of it: at first whose it is, and then what lies on the way. */
  function speaks(s, R) {
    const L = s.lead; if (!L.heard) { L.heard = 1; R.at = s.time; WW.tempt.tell(s, id('scent', 1, s)); return; } if (L.heard === 1 && s.time > R.at + T.gap) { L.heard = 2; if (!age(s)) { R.at = s.time; WW.tempt.tell(s, 'head-scent-' + { clerk: 2, carter: 3, kitchen: 4 }[L.mark]); return; } }
    const n = L.smelt || 0; if (n >= T.finds.length || R.off > T.near || R.went < T.least || s.time < R.at + T.gap || R.went / (R.went + R.left) < T.finds[n]) return;
    L.smelt = n + 1; R.at = s.time; WW.tempt.tell(s, id('find-' + NAME[L.mark], n + 1, s)); WW.sim.emit(s, 'find', { x: s.player.x, y: s.player.y, z: s.player.z, n: n + 1 });
  }
  /* Is he running along it, the right way? */
  function on(s) { const R = s.trail, p = s.player; if (!R || p.speed < 120 || R.off > T.near) return false; const q = R.l[min(R.l.length - 1, R.k + 2)]; return hypot(q[0] - p.x, q[1] - p.y) > 20 && cos(wrap(atan2(q[1] - p.y, q[0] - p.x) - p.heading)) > 0.4; }
  /* How strong it hangs in the air: more, the nearer they are. */
  const strength = (R) => 0.5 + 0.6 * (1 - min(1, R.left / 5200));

  WW.mod.scent = {
    init(s) { s.trail = null; },
    step(s) {
      let R = s.trail; if (R) R.age += DT; if (s.frame % T.look) return; const to = target(s); if (!to) { s.trail = null; return; }
      if (R) R = follow(s, R, to); if (!R) R = lay(s, null, to) && Object.assign(lay(s, null, to), s.trail ? { went: s.trail.went, at: s.trail.at, n: s.trail.n + s.trail.l.length + 2 } : {}); else if (R.off > T.off && R.age > 1 || R.age > T.again) R = lay(s, R, to);
      s.trail = R; if (R && hunts(s)) speaks(s, R);
    },
  };
  WW.scent = { T, way, on, strength, NAME };
})(typeof window !== 'undefined' ? window : globalThis);
