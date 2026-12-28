/* Pictures of hunger as the player sees it, words and bars and all: node tests/hunger.look.js <folder> [name,name,...]
 * Q=low|mid|high, SIZE=1280x720, TOUCH=1: with the buttons of a phone, SOFT=1: on the processor (tests/card.js), HUNT=1: with the hunt switched on, STILL=1: with less movement.
 * Prints what it took, how dark the rim was, where his head went, and every complaint of the page. */
const start = require('./card.js'), fs = require('fs'), path = require('path'), { pathToFileURL } = require('url'), out = process.argv[2] || '/tmp/hunger', only = process.argv[3] ? process.argv[3].split(',') : null, [w, h] = (process.env.SIZE || '1280x720').split('x').map(Number), quality = process.env.Q || 'high', touch = !!process.env.TOUCH;

/* Runs in the page. Time only goes on in go(), so that every picture is the moment it is meant to be. */
function kit({ quality, touch, hunt, still, every }) {
  const V = WW.game.view, live = window.LIVE, geo = WW.geo; V.locked = true; if (!touch) V.resize(innerWidth, innerHeight, 1); V.G.setQuality(quality); WW.still = still;
  const K = (window.LOOK = {
    begin(hunger, starve, hp) { WW.game.bot = () => ({}); WW.game.begin('night'); const s = (K.s = WW.game.state), p = (K.p = s.player); if (p.form !== 'wolf') WW.become(s, 'wolf'); s.night.t = 300; for (const l of [s.guards, s.bosses, s.animals]) for (const o of l) o.mode = 'gone'; Object.assign(p, { hunger, starve: starve || 0, hp: hp || 100 }); s.voice.wait = 999; s.voice.quiet = 0; K.home(); },
    /* A long look down a street near the market, with a few people a good way off. */
    home() { const M = geo.world.spots.market, N = geo.world.streets.nodes.filter((n) => Math.hypot(n.x - M.x, n.y - M.y) < 2600); let b = { l: 0 }; for (const n of N) for (let i = 0; i < 32; i++) { const a = (i * Math.PI) / 16; let l = 0; while (l < 1500 && geo.sees(n.x, n.y, 50, n.x + Math.cos(a) * (l + 60), n.y + Math.sin(a) * (l + 60), 50) && geo.free(n.x + Math.cos(a) * (l + 60), n.y + Math.sin(a) * (l + 60))) l += 60; if (l > b.l) b = { x: n.x, y: n.y, a, l }; } K.at = b; const p = K.p; Object.assign(p, { x: b.x, y: b.y, px: b.x, py: b.y, heading: b.a, speed: 0, vx: 0, vy: 0, vz: 0, ground: true, state: 'free' }); p.z = p.pz = geo.world.ground(b.x, b.y); V.cam.yaw = b.a; V.cam.pitch = -0.06; V.cam.snap(K.s); },
    /* One person f ahead of him and r to his right, who stands there; everybody else is out of the way. */
    man(f, r, o) { const { x, y, a } = K.at, s = K.s, q = s.people.find((v) => !WW.kin(v) && v.hp > 0 && /^(walker|porter)$/.test(v.job || '')); for (const v of s.people) if (v !== q) v.mode = 'gone'; for (const c of s.carts) c.x = c.px = c.hx = -9000; const u = x + Math.cos(a) * f - Math.sin(a) * r, v = y + Math.sin(a) * f + Math.cos(a) * r; Object.assign(q, { x: u, y: v, px: u, py: v, z: geo.world.ground(u, v), mode: 'walk', act: 'wait', speed: 0, knows: 0 }, o); K.who = q; K.hold = { x: u, y: v }; return q; },
    go(input, secs) { for (let i = 0; i < Math.round(secs * 60); i++) { const o = typeof input === 'function' ? input(i / 60) : input; WW.game.bot = () => o; const hunger = K.p.hunger; WW.game.run(1 / 60); if (K.keep) K.p.hunger = hunger; if (K.hold) Object.assign(K.who, { x: K.hold.x, y: K.hold.y, px: K.hold.x, py: K.hold.y, mode: 'walk', speed: 0 }); if (i % every === 0) K.draw(every / 60); } K.done(); },
    done() { const gl = V.G.gl; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }, // waits until all of it is drawn
    draw(dt) { live.call(V, K.s, 1, dt, dt, false); },
    /* On to the next moment where his own heart is at u of its beat. */
    beat(u) { let was = WW.beat(K.p); for (let i = 0; i < 90; i++) { K.go({}, 1 / 60); const b = WW.beat(K.p); if (was < u ? b >= u : b < was && b >= u) break; was = b; } K.draw(1 / 60); K.done(); },
    tell() { const R = document.getElementById('rim'), p = K.p, F = V.F.beast; return { hunger: Math.round(p.hunger), starving: +WW.starving(p).toFixed(2), rim: R.style.opacity, health: Math.round(p.hp), heart: p.heart, head: F ? +(Math.atan2(F.D[11], F.D[9]) - p.heading).toFixed(2) : null, error: V.G.gl.getError() }; },
  });
  document.getElementById('title').hidden = true; if (hunt) K.hunt = () => K.go((t) => ({ hunt: t === 0 }), 0.8);
}

const S = (o) => `K.begin(${o});`, all = {
  title: null, // the page as it opens
  fed: `${S('20')} K.man(420, 60); K.go({}, 1); return K.tell();`,
  hungry: `${S('80')} K.man(420, 60); K.go({}, 1); return K.tell();`,
  begins: `${S('99.9')} K.man(420, 60); K.go({}, 3); K.beat(0.1); return K.tell();`,
  beat: `${S('100, 58, 80')} K.man(420, 60); K.go({}, 5); K.beat(0.1); return K.tell();`,
  between: `K.beat(0.85); return K.tell();`, // right after the one before
  deep: `${S('100, 140, 34')} K.man(420, 60); K.go({}, 5); K.beat(0.1); return K.tell();`,
  jaws: `${S('100, 30, 60')} const q = K.man(38, 0), g = K.s.guards.find((o) => o.kind === 'bill'), a = K.at.a, post = () => { const x = K.p.x + Math.cos(a) * 340, y = K.p.y + Math.sin(a) * 340; Object.assign(g, { x, y, px: x, py: y, z: K.p.z, pz: K.p.z, mode: 'chase', aware: 100, wind: 0, heading: a + Math.PI }); }; for (let i = 0; i < 60; i++) { if (i === 20) K.hold = null; post(); K.go({ use: i > 19 && i < 23 }, 1 / 60); } return Object.assign(K.tell(), { holds: K.p.hold, card: document.getElementById('hint').textContent });`, // somebody in his jaws, and one of the watch down the street
  voice: `${S('100, 40, 90')} K.man(420, 60); K.s.voice.wait = 0; K.go({}, 6.2); K.beat(0.4); return K.tell();`,
  right: `${S('100, 30, 90')} K.man(60, 330); K.go({}, 3); K.beat(0.6); return K.tell();`,
  left: `${S('100, 30, 90')} K.man(60, -330); K.go({}, 3); K.beat(0.6); return K.tell();`,
};
if (require.main === module) (async () => {
  fs.mkdirSync(out, { recursive: true }); const { b, card, stop } = await start(), ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), p = await ctx.newPage(), t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s', ...a); let bad = 0; await start.free(p); say(card);
  p.on('console', (m) => { if (!/GL Driver|ReadPixels/.test(m.text()) && ['error', 'warning'].includes(m.type())) { bad++; say('COMPLAINT ' + m.text().slice(0, 1500)); } }); p.on('pageerror', (e) => { bad++; say('PAGE ERROR ' + e.message + '\n' + e.stack); }); p.setDefaultNavigationTimeout(80000); p.setDefaultTimeout(80000);
  const shot = async (k) => { await p.waitForTimeout(600); /* what comes and goes softly has done so */ const f = path.join(out, [k, quality, w + 'x' + h].join('-') + (process.env.HUNT ? '-hunt' : '') + '.png'); await p.screenshot({ path: f }); return f; };
  try {
    await p.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href); await p.waitForFunction(() => WW.game.view.F.body.ready, null, { timeout: 80000, polling: 200 }); const list = only || Object.keys(all); if (list.includes('title')) { await p.waitForTimeout(600); say('title', await shot('title')); }
    if (touch) await p.touchscreen.tap(w / 2, h - 4); await p.evaluate(() => { const V = WW.game.view; window.LIVE = V.draw; V.draw = () => {}; }); await p.evaluate(kit, { quality, touch, hunt: !!process.env.HUNT, still: !!process.env.STILL, every: process.env.SOFT ? 12 : 2 }); say('page open');
    for (const k of list) if (all[k]) { const r = await p.evaluate(new Function('const K = LOOK; ' + (process.env.HUNT ? all[k].replace('K.go({}, ', 'K.hunt(); K.go({}, ') : all[k]))); say(await shot(k), JSON.stringify(r)); }
  } catch (e) { bad++; say('FAILED ' + e.message.slice(0, 1500)); }
  await stop(); process.exit(bad ? 1 : 0);
})();
