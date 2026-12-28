/* Pictures and film strips of the wolf in the real game, by its real rules: node tests/hero.look.js <folder> [name,name,...]
 * Q=low|mid|high, SIZE=480x400 (one picture of a strip), SOFT=1: on the processor (tests/card.js), TIME=1: measures instead of taking pictures.
 * Each strip is one sheet; the tool prints what it took and every complaint of the page. */
const start = require('./card.js'), fs = require('fs'), path = require('path'), { pathToFileURL } = require('url'), out = process.argv[2] || '/tmp/hero', only = process.argv[3] ? process.argv[3].split(',') : null, [w, h] = (process.env.SIZE || '480x400').split('x').map(Number), quality = process.env.Q || 'high';

/* Runs in the page. View: [from where: 0 behind him, half a turn in front, a quarter turn his right; how far; how high, radians; what height is in the middle; how wide the lens]. */
function kit(quality) {
  const V = WW.game.view, G = V.G, F = V.F, cam = V.cam, live = V.draw, at = (o) => ({ x: o.x, y: o.y, z: o.z || 0 }); V.draw = () => {}; G.setQuality(quality); V.locked = true;
  const K = (window.HERO = {
    n: 0, s: null, p: null, sheet: null, near: 0,
    /* Alone in an open place (or where you say), as the wolf. */
    begin(mode, o) { o = o || {}; WW.game.bot = () => ({}); WW.game.begin(mode); K.s = WW.game.state; K.p = K.s.player; if (K.p.form !== 'wolf') WW.become(K.s, 'wolf'); const M = WW.world.spots.market; K.put(o.x === undefined ? M.x - 40 : o.x, o.y === undefined ? M.y + 90 : o.y, o.a || 0, o.z); K.alone(); K.near = 0; F.reset(); K.go({}, 0.5); },
    alone() { const s = K.s; for (const k of ['people', 'guards', 'animals', 'carts', 'nets', 'traps', 'bolts', 'bosses', 'said']) if (Array.isArray(s[k])) s[k].length = 0; },
    put(x, y, a, z) { const p = K.p; Object.assign(p, { x, y, px: x, py: y, heading: a, speed: 0, vx: 0, vy: 0, vz: 0, ground: true, state: 'free', attack: null, climb: null, eat: null }); p.z = p.pz = z === undefined ? WW.geo.floorAt ? WW.geo.floorAt(x, y, 20) : 0 : z; },
    /* Plays on by secs with these keys held; each picture in between is worked out, though not drawn. */
    go(input, secs, each) { const n = Math.round(secs * 60); for (let i = 0; i < n; i++) { const o = typeof input === 'function' ? input(i / 60) : input; WW.game.bot = () => o; WW.game.run(1 / 60); if (each) each(i / 60); G.clear(); F.player(K.s, at(K.p), 1 / 60, K.near); } },
    page(cols, rows, view) { K.view = view; K.n = 0; K.cols = cols; const C = document.getElementById('game'); K.sheet = Object.assign(document.createElement('canvas'), { width: cols * C.width, height: rows * C.height }); },
    paint(view) {
      const p = K.p, [yaw, far, up, mid, fov] = view || K.view, a = (K.turned === undefined ? F.P.a : K.turned) + yaw, c = [p.x, p.z + mid, p.y], e = [c[0] - Math.cos(a) * far * Math.cos(up), c[1] + far * Math.sin(up), c[2] - Math.sin(a) * far * Math.cos(up)], G0 = G.camera, u0 = cam.update;
      G.camera = (q, l, f, w1, h1) => G0.call(G, e, c, fov || 0.6, w1, h1); cam.update = () => {}; cam.x = p.x; cam.y = p.y; cam.yaw = a; cam.near = K.near; for (let i = 0; i < 3; i++) cam.eye[i] = e[i]; live.call(V, K.s, 1, 0, 0, true); G.camera = G0; cam.update = u0;
    },
    snap(view) { K.paint(view); const C = document.getElementById('game'), i = K.n++; K.sheet.getContext('2d').drawImage(C, (i % K.cols) * C.width, Math.floor(i / K.cols) * C.height); },
    png() { return K.sheet.toDataURL('image/png'); },
  });
}
const SIDE = '[Math.PI / 2, 190, 0.12, 34]', film = (mode, view, before, input, step, n, cols) => new Function(`const K = HERO; K.begin('${mode}'); ${before || ''}; K.page(${cols || 4}, ${Math.ceil(n / (cols || 4))}, ${view}); for (let i = 0; i < ${n}; i++) { K.go(${input}, ${step}); K.snap(); }`);
const round = (mode, before) => new Function(`const K = HERO; K.begin('${mode}'${before || ''}); K.page(4, 2, null); for (const a of [2.6, 1.57, 0.5, 3.6]) K.snap([a, 190, 0.12, 40]); K.snap([2.5, 62, 0.05, 66]); K.snap([1.57, 62, 0.05, 66]); K.snap([2.9, 90, 0.10, 30]); K.snap([0, 250, 0.25, 40, 1.08]);`);
const WALL = `const h = WW.world.houses.find((o) => o.floors >= 2 && Math.hypot(o.x - K.p.x, o.y - K.p.y) < 2500), a = (h.a || 0) + Math.PI / 2, d = h.hd + 90; K.put(h.x + Math.cos(a) * d, h.y + Math.sin(a) * d, a + Math.PI); const inward = { x: -Math.cos(a), y: -Math.sin(a), run: true }`;
const all = {
  day: round('day'), night: round('night'),
  room: new Function(`const K = HERO; K.begin('night'); const r = WW.world.rooms.filter((q) => q.lamps && q.lamps.length > 1).sort((a, b) => b.hw * b.hd - a.hw * a.hd)[0]; K.put(r.x, r.y, r.a || 0, r.floor); K.go({}, 0.6); K.alone(); K.page(4, 1, null); for (const a of [2.6, 1.57, 0.5, 3.6]) K.snap([a, 100, 0.12, 36, 0.95]);`),
  walk: film('day', SIDE, '', '{ x: 1, y: 0 }', 0.12, 8), run: film('day', SIDE, 'K.go({ x: 1, y: 0, run: true }, 1)', '{ x: 1, y: 0, run: true }', 0.05, 8), runfront: film('night', '[2.7, 200, 0.12, 30]', 'K.go({ x: 1, y: 0, run: true }, 1)', '{ x: 1, y: 0, run: true }', 0.05, 8),
  jump: film('day', '[Math.PI / 2, 240, 0.12, 34]', 'K.go({ x: 1, y: 0, run: true }, 0.7)', '(t) => ({ x: 1, y: 0, run: true, jump: true, leap: true })', 0.1, 8),
  climb: new Function(`const K = HERO; K.begin('day'); ${WALL}; K.page(4, 2, [0.7, 210, 0.1, 40]); K.turned = a + Math.PI; for (let i = 0; i < 8; i++) { K.go(inward, 0.22); K.snap(); } K.turned = undefined;`),
  claw: film('night', '[2.4, 170, 0.12, 40]', '', '(t) => ({ x: 0, y: 0, attack: t === 0, aim: 0 })', 0.08, 8), bite: film('night', '[2.4, 170, 0.12, 40]', '', '(t) => ({ heavy: t === 0, aim: 0 })', 0.07, 8),
  howl: film('night', '[2.2, 190, 0.1, 44]', '', '(t) => ({ howl: true })', 0.3, 4), charge: film('night', '[2.4, 170, 0.12, 40]', '', '{ claw: true, attack: false }', 0.25, 4),
  looks: new Function(`const K = HERO; K.begin('night'); K.page(4, 1, [2.6, 90, 0.05, 56]); K.snap(); K.p.hurt = 0.4; K.go({}, 1 / 60); K.p.hurt = 0.4; K.snap(); K.p.hurt = 0; K.p.rush = 5; K.go({}, 0.4, () => { K.p.rush = 5; }); K.p.rush = 5; K.snap(); K.p.rush = 0; K.near = 0.5; K.go({}, 0.1); K.snap();`),
};
module.exports = { kit, all };
if (require.main === module) (async () => {
  fs.mkdirSync(out, { recursive: true }); const { b, card, stop } = await start(), p = await b.newPage({ viewport: { width: w, height: h } }), t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s', ...a); let bad = 0; await start.free(p); say(card);
  p.on('console', (m) => { if (!/GL Driver|ReadPixels/.test(m.text()) && ['error', 'warning'].includes(m.type())) { bad++; say('COMPLAINT ' + m.text().slice(0, 1500)); } }); p.on('pageerror', (e) => { bad++; say('PAGE ERROR ' + e.message + '\n' + e.stack); });
  await p.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href); say('page open'); await p.evaluate(kit, quality); await p.evaluate(() => { for (const id of ['title', 'hud', 'over', 'hint']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } });
  try { await p.waitForFunction(() => WW.game.view.F.body.ready, null, { timeout: 60000, polling: 50 }); say('he is ready'); for (const k of only || Object.keys(all)) { await p.evaluate(all[k]); fs.writeFileSync(path.join(out, k + '.png'), Buffer.from((await p.evaluate(() => HERO.png())).split(',')[1], 'base64')); say(k); } } catch (e) { bad++; say('FAILED ' + e.message.slice(0, 1200)); }
  await stop(); process.exit(bad ? 1 : 0);
})();
