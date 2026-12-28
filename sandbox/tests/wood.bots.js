/* A middling player for tests: it sees everything 0.2 s late, keeps its eyes on one bird, runs toward it and jumps when the mark on it says so. A mark with a why is only a hint and is left alone.
 * stats: leaps, hits (leaps that got at least one), catches (second ones in a leap count too). */
const WW = globalThis.WW, { geo, sim } = WW, { hypot, atan2, cos, sin } = Math;
exports.put = (s, x, y, a, z) => Object.assign(s.player, { x, y, z: z === undefined ? geo.world.ground(x, y) : z, px: x, py: y, heading: a || 0, vx: 0, vy: 0, vz: 0, state: 'free', ground: true, speed: 0, climb: null, stamina: 100 });
exports.hunter = function (o) {
  const q = Object.assign({ late: 12, slack: 0.14, roof: false, kinds: null }, o), past = []; let press = 0, n = 0, id = 0; const eyes = [], st = { leaps: 0, held: 0, catches: 0, hits: 0, double: 0, ready: 0 };
  const f = (s) => {
    const p = s.player, inp = { x: 0, y: 0 }; n++;
    // the eyes follow a little faster than the thumbs
    { const up = (o) => o.hp > 0 && (o.mode === 'fly' || o.kind === 'owl' && o.mode === 'idle') && (!q.kinds || q.kinds.includes(o.kind)); let o = s.animals.find((v) => v.id === id); const far = (v) => hypot(v.x - p.x, v.y - p.y), side = (v) => Math.abs(WW.m.wrap(atan2(v.y - p.y, v.x - p.x) - p.heading)); if (!o || !up(o) || far(o) > 640 || (press === 0 && n % 30 === 0 && (side(o) > 1.4 || (s.ring && s.ring.why)))) { o = null; let bd = 640; for (const v of s.animals) if (up(v) && v.id !== id) { const d = far(v) * (1 + side(v)) + Math.max(0, v.z - p.z - 330) * 9; if (d < bd) { bd = d; o = v; } } } id = o ? o.id : 0; eyes.push(o ? { yaw: atan2(o.y - p.y, o.x - p.x), pitch: atan2(o.z + 6 - p.z - p.tall * 0.8, far(o)) } : null); if (eyes.length > Math.ceil(q.late / 2)) eyes.shift(); if (eyes[0]) inp.look = Object.assign({}, eyes[0], { yaw: eyes[0].yaw + Math.sin(n * 0.05) * q.slack * 0.5 }); }
    past.push(s.ring ? Object.assign({}, s.ring) : null); if (past.length > q.late) past.shift(); const m = past[0];
    if (m && !m.air && !m.why && (!q.kinds || q.kinds.includes(m.kind))) { const d = hypot(m.x - p.x, m.y - p.y), a = atan2(m.y - p.y, m.x - p.x) + Math.sin(n * 0.05) * q.slack; if (d > 30 && !q.roof) { inp.x = cos(a); inp.y = sin(a); inp.run = true; } else if (q.roof && d > 30) { inp.x = cos(a) * 0.8; inp.y = sin(a) * 0.8; }
      if (press === 0 && p.ground && p.stamina > 25 && (m.ready || (m.hold && d < 330))) press = 1; if (press > 0) { const hold = m.hold && !m.ready && p.stamina > 4 && press < 75; inp.jump = hold || press < 4; press = inp.jump ? press + 1 : -18; if (press === -18) { st.leaps++; if (m.hold) st.held++; } } }
    else { if (press > 0) { press = -10; st.leaps++; } let b = null, bd = 1400; for (const o of s.animals) if (o.hp > 0 && o.mode !== 'gone' && (q.kinds || ['bird', 'crow', 'pigeon']).includes(o.kind)) { const d = hypot(o.x - p.x, o.y - p.y); if (d < bd) { bd = d; b = o; } } if (b && !q.roof) { const a = atan2(b.y - p.y, b.x - p.x); inp.x = cos(a); inp.y = sin(a); inp.run = bd > 420; inp.drop = bd < 260 && b.mode === 'idle'; } }
    if (press < 0) press++; return inp;
  };
  f.stats = st; f.after = (s) => { for (const e of s.fx) if (e.k === 'hunt') { st.catches++; if (e.leap > 1) st.double++; else st.hits++; } if (s.ring && s.ring.ready) st.ready++; }; return f;
};
