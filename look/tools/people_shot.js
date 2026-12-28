/* Pictures of the people of the lane: on a stage in even light (tools/people_stage.html) and in the lane itself.
 *   node look/tools/people_shot.js <folder> [view,view...] [--q low|mid|high] [--only id,id]
 * Stage views: front side back walk faces far. Lane views: open (the opening view without the wolf), lane1..lane6 (standing in
 * the lane at eye height, looking down it), room (the drinkers), and check (no picture: who stands in whom, for three minutes).
 * Needs Playwright (NODE_PATH) and, on WSL, Xvfb for the card. Run it under the machine's limits. */
const path = require('path'), fs = require('fs'), { spawn } = require('child_process'), { pathToFileURL } = require('url'), { chromium } = require('playwright');

const args = process.argv.slice(2), take = (k) => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; }, q = take('--q') || 'high', only = take('--only');
const out = path.resolve(args[0]), names = (args[1] || 'front,side').split(',');
const STAGE = { front: { turn: 0 }, side: { turn: -1.4 }, back: { turn: Math.PI - 0.3 }, walk: { turn: -1.2, walk: true }, faces: { faces: true }, far: { turn: 0.3, far: true } };
/* at: where one stands [x, z], turn: where one looks (0 down the lane), up: eye height. t: seconds in. */
const LANE = {
  lane1: { at: [0.5, -2.2], look: [0.0, 1.25, -12], t: 2 }, lane2: { at: [0.2, -5.8], look: [-0.9, 1.3, -14], t: 3 }, lane3: { at: [0.9, -8.5], look: [0.1, 1.3, -20], t: 5 },
  lane4: { at: [-0.6, -13.0], look: [-1.9, 1.3, -18], t: 5 }, lane5: { at: [0.9, -20.0], look: [0.9, 1.3, -32], t: 8 }, lane6: { at: [0.2, -5.0], look: [-3.0, 1.2, -7.5], t: 4 },
  left: { at: [-0.4, 0.6], look: [-2.7, 1.25, -1.7], t: 3 }, room: { at: [1.9, -2.9], look: [4.0, 1.42, -3.9], t: 2, up: 1.62 }, inn: { at: [-0.6, -3.4], look: [1.5, 1.2, -5.6], t: 3 },
};
fs.mkdirSync(out, { recursive: true });
const env = { ...process.env }, errors = []; let x = null, browser = null;
(async () => {
  const n = ':' + (500 + (process.pid % 400)); x = spawn('Xvfb', [n, '-screen', '0', '1920x1080x24', '-nolisten', 'tcp', '-noreset'], { stdio: 'ignore' });
  await new Promise((ok) => setTimeout(ok, 700)); env.DISPLAY = n; env.GALLIUM_DRIVER = 'd3d12'; delete env.WAYLAND_DISPLAY;
  browser = await chromium.launch({ headless: true, env, args: ['--mute-audio', '--ignore-gpu-blocklist', '--ozone-platform=x11', '--use-gl=angle', '--use-angle=gl'] });
  const watch = (page) => { page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.location().url.endsWith('your-picture.jpg')) return; if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 1500)); }); };
  let stage = null, lane = null;
  for (const name of names) {
    const file = path.join(out, name + '.png');
    if (STAGE[name]) {
      const v = STAGE[name]; if (!stage) { stage = await browser.newPage({ viewport: { width: 1840, height: 1000 } }); watch(stage); await stage.goto(pathToFileURL(path.join(__dirname, 'people_stage.html')).href); await stage.waitForFunction(() => window.LOOK && LOOK.stage, null, { timeout: 30000 }); }
      const r = await stage.evaluate(({ v, only }) => {
        const S = LOOK.stage, all = only ? only.split(',') : S.ids.filter((id) => !LOOK.folkData[id].inside);
        if (v.faces) { const per = Math.min(8, all.length), rows = Math.ceil(all.length / per), list = all.map((id, i) => ({ id, at: [((i % per) - (per - 1) / 2) * 0.52, -LOOK.folkData[id].face.at[1] / 1000 - (Math.floor(i / per) - (rows - 1) / 2) * 0.60, 0], turn: 0.32, look: 0 })); return S.draw({ list, eye: [0, 0, 9], at: [0, 0, 0], fov: rows > 1 ? 7.6 * rows / 2 : 5.2 }); }
        const per = Math.ceil(all.length / (all.length > 12 ? 2 : 1)), rows = Math.ceil(all.length / per), gap = v.walk ? 1.42 : 1.30, list = all.map((id, i) => ({ id, at: [((i % per) - (per - 1) / 2) * gap, (rows - 1 - Math.floor(i / per)) * 2.45, 0], turn: v.turn, walk: v.walk ? 1 : 0, gait: (i * 0.23) % 1 }));
        const tall = rows * 2.45, wide = per * gap / 1.84, fov = 9, need = Math.max(tall, wide); return S.draw({ list, eye: [0, tall / 2 - 0.12, need / 2 / Math.tan(fov * Math.PI / 360)], at: [0, tall / 2 - 0.12, 0], fov, far: v.far });
      }, { v, only });
      await stage.screenshot({ path: file }); console.log(name, r.error ? 'GL ERROR ' + r.error : 'no GL error', file); continue;
    }
    if (!lane) {
      lane = await browser.newPage({ viewport: { width: 1672, height: 941 } }); watch(lane); await lane.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href + '?q=' + q);
      await lane.waitForFunction(() => window.LOOK && (LOOK.app || !document.getElementById('error').hidden), null, { timeout: 40000 });
      const card = await lane.evaluate(() => { if (!LOOK.app) throw new Error(document.getElementById('error').textContent); LOOK.app.pause(); return LOOK.app.info().card; }); if (/llvmpipe|swiftshader|unknown/i.test(card)) throw new Error('not on the graphics card: ' + card);
    }
    if (name === 'check') { // everybody's way for three minutes: into each other, into things, into walls
      const r = await lane.evaluate(() => { const a = LOOK.app; a.reset(); const worst = {}, now = []; for (let i = 0; i < 180 * 4; i++) { a.advance(0.25, {}); for (const m of LOOK.folk.crowded()) { const k = m[0]; if (!worst[k] || m[1] < worst[k]) worst[k] = +m[1].toFixed(2); if (i === 7) now.push(m[0] + ' ' + m[1].toFixed(2)); } } return { worst, now }; });
      console.log('too close two seconds in:', r.now.join(', ') || 'nobody'); console.log('least distance in three minutes, of those that came too close:', JSON.stringify(r.worst)); continue;
    }
    const v = LANE[name]; if (!v && name !== 'open') throw new Error('no view ' + name);
    const r = await lane.evaluate((v) => {
      const a = LOOK.app, wolf = LOOK.wolf, keep = { draw: wolf.draw, air: wolf.drawAir, focus: wolf.focus }; a.reset(); wolf.draw = () => {}; wolf.drawAir = () => {};
      if (v) { // the eye stands where the wolf would be, and they look at it
        const up = v.up || 1.55, dx = v.look[0] - v.at[0], dz = v.look[2] - v.at[1]; wolf.focus = () => [v.at[0], up, v.at[1]];
        a.set({ yaw: Math.atan2(dx, -dz), pitch: Math.atan2(up - v.look[1], Math.hypot(dx, dz)) + 0.10, dist: 0.05, side: 0, lift: 0 });
      }
      a.draw(); a.advance(v ? v.t : 2, {}); a.draw(); const ms = a.bench(10); a.draw(); const e = a.info().error; Object.assign(wolf, { draw: keep.draw, drawAir: keep.air, focus: keep.focus }); return { ms, e };
    }, v || null);
    await lane.screenshot({ path: file }); console.log(name, r.ms.toFixed(1), 'ms/picture', r.e ? 'GL ERROR ' + r.e : 'no GL error', file);
  }
})().catch((e) => errors.push(String(e.message || e).slice(0, 3000))).finally(async () => {
  if (browser) await browser.close().catch(() => {}); if (x) x.kill();
  if (errors.length) { console.log('ERRORS:\n' + [...new Set(errors)].slice(0, 12).join('\n')); process.exitCode = 1; }
});
