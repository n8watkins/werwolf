// node senses.perf.js <copy folder> [w] [h] : what a frame costs in the busiest places. No graphics card here, so only the RATIO between two versions says something.
const { chromium } = require('playwright'), path = require('path'), dir = path.resolve(process.argv[2] || '.'), W = +(process.argv[3] || 960), H = +(process.argv[4] || 540), quality = process.argv[5];
const PLACES = {
  market_day: () => { WW.game.begin('day'); const m = WW.world.spots.market; put(m.x - 500, m.y - 300, 0.5); WW.game.run(1); },
  roof_night: () => { WW.game.begin('night'); const h = WW.world.houses[40]; put(h.x, h.y, 0.4, WW.geo.floorAt(h.x, h.y, 900)); },
  street_night: () => { WW.game.begin('night'); WW.game.run(0.5); },
  wood_night: () => { put(4300, 6400, 3); },
};
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: W, height: H } }); p.on('pageerror', (e) => console.log('PAGE ERROR', e.stack.split('\n').slice(0, 3).join(' | '))); p.on('console', (m) => { if (!/GL Driver/.test(m.text())) console.log('console', m.text()); });
  await p.addInitScript(() => { const P = WebGL2RenderingContext.prototype, N = (window.CALLS = { draws: 0, tris: 0, up: 0, upB: 0 }); for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) { const f = P[k]; P[k] = function (...a) { const inst = /Instanced/.test(k) ? a[a.length - 1] : 1, n = /Elements/.test(k) ? a[1] : a[2]; N.draws++; N.tris += (n / 3) * inst; return f.apply(this, a); }; } const g = P.bufferSubData; P.bufferSubData = function (...a) { N.up++; return g.apply(this, a); }; });
  await p.goto('file://' + dir + '/index.html'); await p.waitForFunction(() => window.WW && WW.game, null, { timeout: 120000, polling: 100 }); await p.waitForTimeout(400);
  await p.evaluate((q) => { WW.game.view.locked = true; if (q && WW.game.view.G.setQuality) WW.game.view.G.setQuality(q); window.put = (x, y, a, z) => { const s = WW.game.state, o = s.player; o.x = o.px = x; o.y = o.py = y; o.z = o.pz = z || 0; o.vx = o.vy = o.vz = 0; o.heading = a; o.state = 'free'; o.speed = 0; o.on = 0; o.ground = true; WW.game.view.cam.snap(s); }; }, quality);
  for (const [name, f] of Object.entries(PLACES)) { await p.evaluate(f); await p.waitForTimeout(150);
    const r = await p.evaluate(() => { window.requestAnimationFrame = () => 0; const V = WW.game.view, s = WW.game.state, gl = V.G.gl, px = new Uint8Array(4), N = window.CALLS, one = () => { V.draw(s, 1, 1 / 60, 1 / 60, true); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; one(); one(); N.draws = N.tris = N.up = 0; const t = performance.now(); let n = 0, ms = 1e9; while (performance.now() - t < 2500) { const a = performance.now(); one(); n++; ms = Math.min(ms, performance.now() - a); } const d = V.G.draw; V.G.draw = () => {}; const j = performance.now(); for (let i = 0; i < 60; i++) V.draw(s, 1, 1 / 60, 1 / 60, true); const js = (performance.now() - j) / 60; V.G.draw = d; return { ms: +ms.toFixed(1), jsBuild: +js.toFixed(2), draws: Math.round(N.draws / n), tris: Math.round(N.tris / n), uploads: +(N.up / n).toFixed(1), ...V.G.counts }; });
    console.log(name.padEnd(13), JSON.stringify(r)); }
  await b.close();
})();
