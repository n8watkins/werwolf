/* How he moves in the air: single jumps in the real town by the real rules, each as two film strips of twelve pictures (from his right side, and from the camera's place behind him) and as numbers.
 *   node tests/air.look.js <folder> [name,name,...]     on the graphics card, with his fur
 *   BONES=1 node tests/air.look.js <folder> [...]       without a browser and without the card, in seconds: his bones only, left warm, right cool, and the same numbers
 * tap: Space at a trot. tapfast: at full gallop. leap: held, from standing. street: held, at full gallop over a street to the next roof. drop: off a roof of three floors. over: over a cart or a stall. edge: up to the edge of a roof. spring: a sprint up a house, to its first hold.
 * tree: at a trunk. man: the leap at a man. hop, hopback: Q. Q=low|mid|high, SIZE=480x360 (one picture), SOFT=1: on the processor (tests/card.js). <name>.json has every step.
 * The numbers: t from the moment he leaves the ground, high: him over what is under him, up: how fast he rises, way: how steep his way is, body: how steep hips to neck, back: under 0 arched, over 0 hollow, head: how steep his nose.
 * A leg is its three angles, then [how far ahead of its joint, how far below it] and ^ how high the paw is over what is under it. Hind: hip (90 straight down from his back, more is back), knee, hock (180 is straight). Fore: shoulder (90 straight down, more is ahead), elbow (180 is straight),
 * wrist (under 0 folded back under the arm, over 0 bent up as on the ground). In the sums at the end: when each paw let go and took hold, and how far each front paw points beside the place where he comes down. */
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url'), { kit } = require('./hero.look.js'), out = process.argv[2] || '/tmp/air', only = process.argv[3] ? process.argv[3].split(',') : null, [w, h] = (process.env.SIZE || '480x360').split('x').map(Number);

/* Runs after kit(), in the page or here. */
function air() {
  const K = HERO, { geo } = WW, W = WW.world, R = WW.game.view.F.beast, { sin, cos, atan2, acos, hypot, abs, max, min, round, PI } = Math, DEG = 180 / PI, E = (a, o) => ({ x: cos(a), y: sin(a), ...o }), PORTER = WW.sim.newGame(1, { mode: 'day' }).people.find((o) => o.kind === 'porter' && o.mode !== 'in');
  /* A straight level way with room for him, and for a camera on his right. */
  const ways = {}, lane = (long) => ways[long] || (ways[long] = way(long));
  function way(long) {
    K.begin('day'); /* carts and beasts where they begin, so that it is the same way whatever was filmed before */ const S = W.spots, L = [K.open(), S.farm, S.clearing, S.village, S.gate, S.north, { x: 5500, y: 4400 }].filter(Boolean); for (const m of L) for (let r = 0; r <= 640; r += 80) for (let i = 0; i < (r ? 8 : 1); i++) for (let k = 0; k < 16; k++) {
      const a = (k * PI) / 8, x0 = m.x + r * cos((i * PI) / 4) - (cos(a) * long) / 2, y0 = m.y + r * sin((i * PI) / 4) - (sin(a) * long) / 2, g = W.ground(x0, y0); let ok = true;
      for (let d = 0; ok && d <= long; d += 30) { const x = x0 + cos(a) * d, y = y0 + sin(a) * d; ok = W.water(x, y) === null && abs(W.ground(x, y) - g) < 2 && geo.clear(x, y, 45, g, 70) && geo.clear(x - sin(a) * 120, y + cos(a) * 120, 20, g, 70) && geo.clear(x - sin(a) * 230, y + cos(a) * 230, 10, g, 70); } if (ok) return { x: x0 + cos(a) * 40, y: y0 + sin(a) * 40, a, z: g }; }
    throw new Error('no free way of ' + long);
  }
  /* Before the street side of a house, that far off, looking at it. */
  function before(h, d) { const [ox, oy] = h.out, q = h.deep / 2 + d, x = h.x + ox * q, y = h.y + oy * q; return geo.clear(x, y, 24, W.ground(x, y), 70) ? { x, y, a: atan2(-oy, -ox), z: W.ground(x, y) } : null; }
  /* The first of these takes that goes the way it is meant to, tried by the rules of moving alone. */
  function first(l, make, good) { K.begin('day'); const s = K.s, p = K.p; for (const q of l) { const o = make(q); if (!o) continue; K.put(o.x, o.y, o.a, o.z); Object.assign(p, { stamina: 100, tired: false, charge: 0, leap: null, reach: null, sprint: 0, jumpT: 0 }); if (o.start) o.start(p, s); const log = []; for (let i = 0; i < o.secs * 60; i++) { const inp = { x: 0, y: 0, ...o.inp(i / 60, p, s) }; s.frame++; s.fx.length = 0; p.px = p.x; p.py = p.y; p.pz = p.z; WW.mod.body.step(s, inp); s.prev = { jump: !!inp.jump }; log.push(facts(i)); } if (good(log)) return o; } throw new Error('no place for it in this town'); }
  const ended = (log) => log[span(log)[1]] || {}, houses = (n) => W.houses.filter((h) => h.out && h.front >= 0 && h.floors === n && !h.gallery && !h.tower);
  const flat = (o) => ({ secs: 4, ...o }), dash = (p, a) => { p.speed = 460; p.vx = cos(a) * 460; p.vy = sin(a) * 460; p.sprint = 1; };
  const TAKES = {
    tap() { const L = lane(620); return flat({ ...L, secs: 1.9, inp: (t) => E(L.a, { jump: t > 0.7 && t < 0.76 }) }); },
    tapfast() { const L = lane(1050); return flat({ ...L, secs: 2.4, inp: (t) => E(L.a, { run: true, jump: t > 1.1 && t < 1.16 }) }); },
    leap() { const L = lane(760); return flat({ ...L, secs: 3.4, inp: (t) => ({ ...(t > 0.3 && t < 2.9 ? E(L.a) : {}), jump: t > 0.2 && t < 1.2 }) }); },
    /* House 136 is known to do, which saves the search as long as the town is the same. */
    street() { return first([W.houses[136]].concat(W.houses).filter((h) => h && h.floors > 2 && !h.tower && !h.gallery).flatMap((h) => [0, 1, 2, 3].map((k) => [h, k])), ([h, k]) => { const a = h.a + (k * PI) / 2, r = (k % 2 ? h.hd : h.hw) - 24, x = h.x - cos(a) * r, y = h.y - sin(a) * r; return { x, y, a, z: geo.floorAt(x, y, 900), secs: 3.4, start: (p) => dash(p, a), inp: (t) => E(a, { run: true, jump: t > 0.02 && t < 1.2 }) }; },
      (g) => { const [i, j] = span(g), f = g[i], l = g[j]; if (!l || j - i < 50 || !l.ground || l.z < 120 || f.vz < 650 || f.v < 430 || abs(l.z - f.z) > 90) return false; let gap = 0; for (let k = i; k < j; k++) if (g[k].floor < 30) gap++; return gap > 12 && g.slice(i, j).every((q) => q.floor < f.z + 15); }); },
    drop() { return first(houses(3).filter((h) => !h.end), (h) => { const [ox, oy] = h.out, a = atan2(oy, ox), x = h.x + ox * (h.deep / 2 - 75), y = h.y + oy * (h.deep / 2 - 75); return { x, y, a, z: geo.floorAt(x, y, 900), secs: 2.4, inp: (t) => (t > 0.2 && t < 1.8 ? E(a) : {}) }; }, (g) => { const [i, j] = span(g); return j && g[j].ground && g[i].z - g[j].z > 230 && g[j].floor < 20 && i > 10 && g.slice(0, i).every((q) => q.h < 3); }); },
    /* Over a cart, a stall or a heap of hay that stands in his way, at full gallop and with a tap. */
    over() { return first(geo.world.parts.filter((q) => /^(cart|stall|hay|bench|crates|cask|barrel|logs|well)$/.test(q.kind) && q.top - q.base > 28).flatMap((q) => [1, -1, 0, 2].map((k) => [q, k])), ([q, k]) => { const a = q.a + (k * PI) / 2, x = q.x - cos(a) * 330, y = q.y - sin(a) * 330, z = W.ground(x, y); for (let d = 0; d < 640; d += 30) if (abs(d - 330) > 70 && !geo.clear(x + cos(a) * d, y + sin(a) * d, 24, z, 70)) return null; return { x, y, a, z, secs: 1.9, start: (p) => dash(p, a), inp: (t, p) => { const d = hypot(p.x - q.x, p.y - q.y); return E(a, { run: true, jump: t < 1 && d < 185 && d > 155 }); } }; },
      (g) => { const [i, j] = span(g); return j - i > 34 && g[j].ground && g[j].h < 1 && g.slice(i, j).some((q) => q.floor > g[j].z + 27); }); },
    edge() { return first(houses(2).filter((h) => !h.end), (h) => { const q = before(h, 130); return q && { ...q, secs: 2.6, inp: (t) => E(q.a, { jump: t > 0.2 && t < 0.75 }) }; }, (g) => { const [i, j] = span(g); return j && g[j].state === 'pull' && g[i].kind === 'edge' && g[j].z > 60; }); },
    spring() { return first(houses(4), (h) => { const q = before(h, 250); return q && { ...q, secs: 2.2, inp: () => E(q.a, { run: true }) }; }, (g) => { const [i, j] = span(g); return j && g[j].state === 'pull' && j - i > 12 && i > 20; }); },
    tree() { return first(W.trees.filter((t) => t.r > 9 && t.kind !== 'pine').slice(0, 400), (t) => { const x = t.x - 190, y = t.y; return geo.clear(x, y, 30, W.ground(x, y), 80) && geo.clear(x + 80, y + 160, 20, W.ground(x, y), 80) && { x, y, a: 0, z: W.ground(x, y), secs: 2.6, inp: (t) => E(0, { jump: t > 0.2 && t < 0.8 }) }; }, (g) => ended(g).state === 'climb' && g[span(g)[0]].kind === 'wall'); },
    /* He is kept where he stands until the wolf leaps, or he takes fright and runs, each time another way. */
    man() { const L = lane(900), at = { x: L.x + cos(L.a) * 560, y: L.y + sin(L.a) * 560, z: L.z, heading: L.a, mode: 'walk', path: null }; return { ...L, secs: 2.4, start(p, s) { s.people = [structuredClone(PORTER)]; }, inp(t, p, s) { if (t < 1.25) Object.assign(s.people[0], at); return t < 1.25 ? E(L.a, { run: true }) : { attack: t < 1.26, aim: L.a, ...(t < 1.75 ? E(L.a) : {}) }; } }; },
    hop() { const L = lane(420); return { ...L, secs: 1.2, inp: (t) => (t > 0.3 && t < 0.42 ? { ...E(L.a + PI / 2), dodge: t < 0.32 } : {}) }; },
    hopback() { const L = lane(420); return { ...L, secs: 1.2, x: L.x + cos(L.a) * 180, y: L.y + sin(L.a) * 180, inp: (t) => (t > 0.3 && t < 0.42 ? { ...E(L.a + PI), dodge: t < 0.32 } : {}) }; },
  };

  // ---- Numbers ---------------------------------------------------------------------
  const steep = (F, i) => atan2(F[i + 1], hypot(F[i], F[i + 2])) * DEG;
  /* The angle at the middle one of three joints of a limb; with a sign, how far the last bone is bent out of the line of the one before, up and ahead being more. */
  function bent(J, i, a, sign) { const u = [J[i] - J[i - 3], J[i + 1] - J[i - 2], J[i + 2] - J[i - 1]], v = [J[i + 3] - J[i], J[i + 4] - J[i + 1], J[i + 5] - J[i + 2]], q = acos(max(-1, min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (hypot(...u) * hypot(...v))))) * DEG; if (!sign) return 180 - q; const c = (o) => o[0] * cos(a) + o[2] * sin(a); return c(u) * v[1] - u[1] * c(v) < 0 ? -q : q; }
  /* A limb's first bone against the line of the back: 90 is straight down from it, more is toward the head for an arm and toward the tail for a thigh. */
  function hung(J, F, fr) { const v = [J[3] - J[0], J[4] - J[1], J[5] - J[2]], l = hypot(...v), f = (v[0] * F[9] + v[1] * F[10] + v[2] * F[11]) / l; return fr ? 180 - acos(max(-1, min(1, f))) * DEG : acos(max(-1, min(1, f))) * DEG; }
  /* What the rules know, and with it what the body does. */
  function facts(i) { const p = K.p, floor = geo.floorAt(p.x, p.y, p.z); return { i, x: p.x, y: p.y, z: p.z, a: p.heading, floor, h: p.z - floor, v: hypot(p.vx, p.vy), vz: p.vz, state: p.state, ground: p.ground, hopping: !!p.hop && p.t < WW.CONFIG.hop.time, kind: p.leap ? p.leap.kind || (p.leap.n ? 'hold' : 'low') : '', end: p.leap && p.leap.end ? [...p.leap.end] : null, reach: p.reach ? { ...p.reach } : null, blow: p.attack ? p.attack.k : '', charge: p.charge || 0 }; }
  function measure(i) {
    const p = K.p, a = p.heading, T = [0, R.N[0] - R.H[0], R.N[1] - R.H[1], R.N[2] - R.H[2]];
    return { ...facts(i),
      way: atan2(p.vz, hypot(p.vx, p.vy)) * DEG, body: steep(T, 1), back: steep(R.C, 9) - steep(R.H, 9), head: steep(R.D, 9), nose: [...R.mouth],
      legs: R.J.map((J, n) => ({ q: n > 1 ? [hung(J, R.C, 1), bent(J, 3, a), bent(J, 6, a, 1)] : [hung(J, R.H, 0), bent(J, 3, a), bent(J, 6, a)], ahead: (J[9] - J[0]) * cos(a) + (J[11] - J[2]) * sin(a), down: J[1] - J[10], high: J[10] - geo.floorAt(J[9], J[11], max(J[10], p.z)), J: [...J] })) };
  }
  const flies = (q) => (q.state === 'free' && !q.ground) || (q.state === 'dodge' && q.hopping);
  /* The longest time off the ground: its first step, and the first after it. */
  function span(log) { let best = [0, 0]; for (let i = 0; i < log.length; i++) if (flies(log[i])) { let j = i; while (j < log.length && flies(log[j])) j++; if (j < log.length && j - i > best[1] - best[0]) best = [i, j]; i = j; } return best; }
  /* One take from the start, always in the same stride, so that two runs can be laid side by side. */
  function play(o, each) { K.begin('day', o); K.s.rng = 1; if (o.start) o.start(K.p, K.s); Object.assign(R, { ph: 0, lead: 1, side: 1, time: 0, br: 0 }); R.reset(); const log = []; for (let i = 0; i < o.secs * 60; i++) { K.go(o.inp(i / 60, K.p, K.s), 1 / 60); log.push(measure(i)); if (each) each(i, log[i]); } return log; }
  /* Twelve moments: two before he leaves the ground, six on the way, four once he is down. */
  const pick = ([i, j]) => [max(0, i - 7), i - 1, ...[0, 1, 2, 3, 4, 5].map((k) => round(i + 1 + (k * (j - i - 2)) / 5)), j, j + 4, j + 9, j + 18];

  function table(log, at, [i, j]) {
    const n = (x, w, d) => (x === undefined || x === null ? '' : x.toFixed(d || 0)).padStart(w), leg = (l) => `${l.q.map((x) => n(x, 4)).join('')} [${n(l.ahead, 3)},${n(l.down, 4)}]^${n(l.high, 3)}`, rows = ['  #      t  high speed    up   way  body  back  head |  left hind: hip knee hock |          right hind          |  left fore: shoulder elbow wrist |          right fore'];
    at.forEach((k, m) => { const q = log[k]; if (q) rows.push(`${n(m + 1, 3)} ${n((k - i) / 60, 6, 2)} ${n(q.h, 5)} ${n(q.v, 5)} ${n(q.vz, 5)} ${n(q.way, 5)} ${n(q.body, 5)} ${n(q.back, 5)} ${n(q.head, 5)} | ${q.legs.map(leg).join(' | ')}  ${flies(q) ? q.blow || q.kind || 'air' : q.state === 'free' ? 'ground' : q.state}`); });
    const on = (n, k) => log[k] && log[k].legs[n].high < 1.5, let0 = [0, 1, 2, 3].map((n) => { let k = i + 6; while (k > i - 40 && !on(n, k)) k--; return ((k - i) / 60).toFixed(2); }), took = [0, 1, 2, 3].map((n) => { let k = max(i + 3, j - 8); while (k < log.length && !on(n, k)) k++; return k < log.length ? ((k - j) / 60).toFixed(2) : 'never'; });
    const l = log[j], c = l && [l.x + cos(l.a) * 20, l.z, l.y + sin(l.a) * 20], aim = l && [0.5, 0.3, 0.2, 0.1, 0.05, 0].map((s) => { const q = log[max(i, j - round(s * 60) - 1)]; return `${s}: ` + [2, 3].map((n) => { const J = q.legs[n].J, u = [J[9] - J[0], J[10] - J[1], J[11] - J[2]], v = [c[0] - J[0], c[1] - J[1], c[2] - J[2]]; return round(acos((u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (hypot(...u) * hypot(...v))) * DEG); }).join('/'); });
    rows.push(`  in the air ${((j - i) / 60).toFixed(2)} s, ${round(hypot(l.x - log[i].x, l.y - log[i].y))} far, ${round(max(...log.slice(i, j).map((q) => q.z)) - log[i].z)} up, ${round(log[i].z - l.z)} down, ${l.ground ? 'comes down' : l.state + ', meets it'} at ${round(-log[j - 1].vz)}`, `  last on the ground, seconds from take-off: hind ${let0[0]} ${let0[1]}, fore ${let0[2]} ${let0[3]}`); if (l.ground) rows.push(`  first on it again, seconds from landing: hind ${took[0]} ${took[1]}, fore ${took[2]} ${took[3]}`, `  front paws, degrees beside the place he comes down on, seconds before it: ${aim.join(', ')}`); return rows.join('\n');
  }
  /* From behind him, steeper and nearer as long as a roof is in the way. */
  function behind(a) { const p = K.p, free = ([far, up]) => { for (let d = 25; d <= far; d += 10) if (geo.floorAt(p.x - cos(a) * cos(up) * d, p.y - sin(a) * cos(up) * d, 3000) > p.z + 30 + sin(up) * d) return false; return true; }, [far, up] = [[250, 0.24], [250, 0.45], [230, 0.7], [210, 0.95], [190, 1.2], [180, 1.4]].find(free) || [250, 0.24]; return [0, far, up, 36, 0.56]; }
  const same = (s, log) => { const q = span(log); if (q[0] !== s[0] || q[1] !== s[1]) throw new Error(`he flew from step ${s} the first time and ${q} the second`); };
  window.AIR = { TAKES, play, span, pick, same, table, K, R,
    /* Both strips of one take. Played twice: once to know when he flies, once to take the pictures. */
    film(name, w, h) {
      const o = TAKES[name](), s = span(play(o)), at = pick(s), C = document.getElementById('game'), sheet = () => Object.assign(document.createElement('canvas'), { width: 4 * w, height: 3 * h }), side = sheet(), back = sheet();
      const log = play(o, (i, q) => { at.forEach((k, m) => { if (k !== i) return; for (const [to, view] of [[side, [-PI / 2, 235, 0.06, 30, 0.62]], [back, behind(o.a)]]) { K.turned = o.a; K.paint(view); const g = to.getContext('2d'), x = (m % 4) * w, y = Math.floor(m / 4) * h; g.drawImage(C, x, y, w, h); g.font = '600 15px sans-serif'; g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 3; const say = `${m + 1}   ${((k - s[0]) / 60).toFixed(2)} s   ${round(q.h)} high${flies(q) ? '' : '   ' + (q.state === 'free' ? 'ground' : q.state)}`; g.strokeText(say, x + 8, y + 18); g.fillText(say, x + 8, y + 18); if (to === side) bones(g, x + 56, y + 76, 0.74, o.a); g.strokeStyle = '#111'; g.lineWidth = 1; g.strokeRect(x, y, w, h); } }); }); K.turned = undefined; same(s, log);
      return { table: table(log, at, s), log, side: side.toDataURL('image/png'), back: back.toDataURL('image/png') };
    } };
  /* His bones, small, from the same side: left warm, right cool, and the ground when it is near. */
  function bones(g, x, y, k, a) { const p = K.p, at = (J, i) => [x + ((J[i] - p.x) * cos(a) + (J[i + 2] - p.y) * sin(a)) * k, y - (J[i + 1] - p.z - 14) * k], line = (pts, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.stroke(); }; g.fillStyle = 'rgba(235,235,230,.8)'; g.fillRect(x - 52, y - 50, 108, 82); const f = p.z - geo.floorAt(p.x, p.y, p.z); if (f < 26) line([[x - 52, y + (14 + f) * k], [x + 56, y + (14 + f) * k]], '#555', 1); R.J.forEach((J, i) => line([0, 3, 6, 9, 12].map((o) => at(J, o)), i % 2 ? '#1769c2' : '#d2601a', 2.4)); line([at(R.H, 0), at(R.C, 0), at(R.N, 0), at(R.D, 0), at(R.mouth, 0)], '#111', 3); }
}

/* The town without a browser: the kit of hero.look.js on the rules alone, painted by bodies_pic.js. */
function bare() {
  const { WW, G, shot, rods, flesh } = require('./bodies_pic.js'); for (const f of ['names', 'talks']) require('../js/' + f + '.js'); WW.buildWorld(7); WW.CONFIG.climb.ledges = 1; const F = WW.makeFigures(G); flesh(F); let bot = () => ({}), s = null; G.setQuality = () => {};
  WW.game = { view: { G, F, cam: {}, draw() {} }, get state() { return s; }, set bot(f) { bot = f; }, begin(mode) { s = WW.sim.newGame(1, mode === 'day' ? { mode: 'day', form: 'man', at: 'home' } : {}); }, run(secs) { for (let i = 0; i < Math.round(secs * 60); i++) WW.sim.step(s, bot(s)); } }; kit('high'); air();
  return (name) => {
    const A = globalThis.AIR, o = A.TAKES[name](), sp = A.span(A.play(o)), at = A.pick(sp), side = [], back = [], tint = { L: [0.62, 0.22, 0.05], R: [0.04, 0.2, 0.55] };
    const log = A.play(o, (i) => { if (!at.includes(i)) return; const p = A.K.p, l = rods(F), B = F.body.data.K.bones, caps = l.map((c, k) => { const q = [...c]; q[8] = tint[B[k].name.slice(-1)] || c[8]; return q; }), ground = WW.geo.floorAt(p.x, p.y, p.z); for (const m of A.K.s.people) caps.push([m.x, (m.z || 0) + 8, m.y, m.x, (m.z || 0) + 60, m.y, 8, 7, [0.3, 0.3, 0.3], 0]); if (p.reach) caps.push([p.reach.x - 9 * Math.sin(o.a), p.reach.z, p.reach.y + 9 * Math.cos(o.a), p.reach.x + 9 * Math.sin(o.a), p.reach.z, p.reach.y - 9 * Math.cos(o.a), 2, 2, [0.05, 0.4, 0.05], 0]); side.push({ caps, ground, cam: { x: p.x, y: p.y, z: p.z, yaw: o.a - Math.PI / 2, v: 0.72 } }); back.push({ caps, ground, cam: { x: p.x, y: p.y, z: p.z, yaw: o.a, tilt: 0.24, v: 0.72 } }); });
    A.same(sp, log); shot(side, path.join(out, name + '-side.png'), { cols: 4, w, h, scale: h / 142 }); shot(back, path.join(out, name + '-back.png'), { cols: 4, w, h, scale: h / 142 }); return { table: A.table(log, at, sp), log };
  };
}
module.exports = { air, bare };
if (require.main === module) (async () => {
  fs.mkdirSync(out, { recursive: true }); const keep = (name, r) => { console.log(`\n${name}\n${r.table}`); fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify(r.log)); }, all = (l) => only || l; let bad = 0;
  if (process.env.BONES) { const film = bare(); for (const k of all(Object.keys(globalThis.AIR.TAKES))) try { keep(k, film(k)); } catch (e) { bad++; console.log('FAILED ' + k + ': ' + e.stack.slice(0, 900)); } process.exit(bad ? 1 : 0); }
  const start = require('./card.js'), { b, card, stop } = await start(), p = await b.newPage({ viewport: { width: w, height: h } }), t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s', ...a); await start.free(p); say(card);
  p.on('console', (m) => { if (!/GL Driver|ReadPixels/.test(m.text()) && ['error', 'warning'].includes(m.type())) { bad++; say('COMPLAINT ' + m.text().slice(0, 900)); } }); p.on('pageerror', (e) => { bad++; say('PAGE ERROR ' + e.message + '\n' + e.stack); });
  try {
    await p.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href, { timeout: 70000 }); await p.evaluate(kit, process.env.Q || 'high'); await p.evaluate(() => { for (const id of ['title', 'hud', 'over', 'hint']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } }); await p.waitForFunction(() => WW.game.view.F.body.ready, null, { timeout: 60000, polling: 50 }); await p.waitForTimeout(500); await p.evaluate(air); say('he is ready');
    for (const k of all(await p.evaluate(() => Object.keys(AIR.TAKES)))) try { const r = await p.evaluate(([k, w, h]) => AIR.film(k, w, h), [k, w, h]); for (const v of ['side', 'back']) fs.writeFileSync(path.join(out, `${k}-${v}.png`), Buffer.from(r[v].split(',')[1], 'base64')); keep(k, r); say(k); } catch (e) { bad++; say('FAILED ' + k + ': ' + e.message.slice(0, 900)); }
  } catch (e) { bad++; say('FAILED ' + e.message.slice(0, 1200)); }
  await stop(); process.exit(bad ? 1 : 0);
})();
