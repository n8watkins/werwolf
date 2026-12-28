/* The same five places from the camera's own place, to hold two states of the town side by side: NODE_PATH=... node tests/start.look.js <folder> [names, with commas]
 * A narrow lane, the high street, the market, the church and a roof, all at night and with nobody else about, so that only the houses are looked at. More places are there by name. */
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url'), card = require('./card.js'), [, , out, which] = process.argv;
/* x, y, the way he and the camera look, and how far up (minus) it looks. z: he stands on whatever is there, up to that height. */
const PLACES = {
  lane: { edge: (e) => !e.village && !e.wild && e.w < 80, long: 420 }, high: { edge: (e) => !e.village && !e.wild && e.w >= 240, long: 700 },
  market: { spot: 'market', off: [-260, 330], look: -0.7 }, church: { spot: 'church', off: [-760, 420], look: -0.5 }, roof: { house: (h) => h.floors === 2 && !h.flat, near: 'market' },
  lane2: { edge: (e) => !e.village && !e.wild && e.w >= 108 && e.w < 125, long: 500 }, village: { edge: (e) => e.village, long: 300 }, home: { spot: 'start', off: [0, 0] },
};
const stand = (p) => {
  const W = WW.world, geo = WW.geo, g = W.streets, s = WW.game.state, q = s.player; let x, y, a = p.look || 0, z = 40;
  if (p.edge) { const f = new Function('return (' + p.edge + ')')(), n = g.nodes, L = (e) => Math.hypot(n[e.a].x - n[e.b].x, n[e.a].y - n[e.b].y), M = W.spots.market, far = (e) => Math.hypot((n[e.a].x + n[e.b].x) / 2 - M.x, (n[e.a].y + n[e.b].y) / 2 - M.y), l = g.edges.filter((e) => f(e) && L(e) > p.long).sort((c, d) => far(c) - far(d))[0], A = n[l.a], B = n[l.b]; a = Math.atan2(B.y - A.y, B.x - A.x); const d = Math.min(300, L(l) * 0.4); x = A.x + Math.cos(a) * d; y = A.y + Math.sin(a) * d; }
  if (p.spot) { const S = W.spots[p.spot]; x = S.x + p.off[0]; y = S.y + p.off[1]; if (p.look === undefined) a = S.a || 0; }
  if (p.house) { const f = new Function('return (' + p.house + ')')(), M = W.spots[p.near], h = W.houses.filter((o) => f(o) && !o.tower && Math.hypot(o.x - M.x, o.y - M.y) > 500).sort((c, d) => Math.hypot(c.x - M.x, c.y - M.y) - Math.hypot(d.x - M.x, d.y - M.y))[0]; x = h.x; y = h.y; z = 3000; a = Math.atan2(M.y - y, M.x - x); }
  for (const k of ['people', 'guards', 'animals', 'carts', 'strays']) s[k] = []; geo.moving = []; q.x = q.px = x; q.y = q.py = y; q.z = q.pz = q.airFrom = geo.floorAt(x, y, z); q.vx = q.vy = q.vz = q.speed = 0; q.heading = a; q.hunger = 5; q.ground = true; q.state = 'free'; s.night.t = 40; s.night.weather.k = 0; s.night.weather.rain = null; s.night.weather.sky = ''; WW.game.view.cam.snap(s); return [x | 0, y | 0, q.z | 0, +a.toFixed(2)];
};
(async () => {
  fs.mkdirSync(out, { recursive: true }); const errors = [], { b, stop } = await card(); try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await card.free(p); p.on('pageerror', (e) => errors.push(String(e))); await p.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href); await p.waitForFunction(() => window.WW && WW.game && WW.world, null, { timeout: 40000, polling: 100 });
    await p.evaluate(() => { WW.game.begin('night'); WW.game.run(0.2); WW.game.bot = () => ({}); }); await p.waitForFunction(() => WW.game.view.F.body.ready, null, { timeout: 40000, polling: 100 }); let wait = 3000; // his body is unpacked after the page
    for (const [name, q] of Object.entries(PLACES)) { if (which && !which.split(',').includes(name) || !which && Object.keys(PLACES).indexOf(name) > 4) continue; const at = await p.evaluate(stand1, [stand.toString(), JSON.stringify(q, (k, v) => (typeof v === 'function' ? v.toString() : v))]); await p.waitForTimeout(wait); wait = 900; await p.screenshot({ path: path.join(out, name + '.png') }); console.log(name, at.join(' ')); }
  } catch (e) { errors.push(String(e).split('\n')[0]); process.exitCode = 1; } finally { await stop(); } if (errors.length) { console.log(errors.join('\n')); process.exitCode = 1; }
})();
function stand1([f, q]) { return new Function('return (' + f + ')')()(JSON.parse(q)); }
