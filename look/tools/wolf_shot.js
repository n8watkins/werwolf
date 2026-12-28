/* Pictures of the wolf, alone on the stage (tools/wolf_stage.html) or in the lane (--lane), with time per picture.
 *   node look/tools/wolf_shot.js <folder> [view,view...] [--lane] [--q low|mid|high]
 * Needs Playwright (NODE_PATH) and, on WSL, Xvfb for the card. Run it under the machine's limits.
 * SOFT=1 draws on the processor, at half the size, SOFT=2 at the full size: slow, for a look without the card. */
const path = require('path'), fs = require('fs'), { spawn } = require('child_process'), { pathToFileURL } = require('url'), { chromium } = require('playwright');

/* set: camera and posture. run: pieces of play before the picture, [seconds, input]. */
const C = (yaw, dist, extra) => Object.assign({ yaw, dist, side: 0, pitch: 0.06, upright: false }, extra);
const VIEWS = {
  'side4': { set: C(-1.57, 3.2), run: [[2, {}]], flat: true },
  'front4': { set: C(2.75, 3.0), run: [[2, {}]], flat: true },
  'back4': { set: C(-0.5, 3.2), run: [[2, {}]], flat: true },
  'side2': { set: C(-1.57, 3.9, { upright: true }), run: [[2.5, {}]], flat: true },
  'front2': { set: C(3.14, 3.9, { upright: true }), run: [[2.5, {}]], flat: true },
  'back2': { set: C(0.3, 3.9, { upright: true }), run: [[2.5, {}]], flat: true },
  'face': { set: C(2.2, 1.45, { at: 1 }), run: [[2, {}]], flat: true },
  'cine': { set: C(-0.62, 2.7, { side: 0.75, pitch: 0.03 }), run: [[2, {}]] },
  'night4': { set: C(-0.75, 2.9), run: [[2, {}]] },
  'night4f': { set: C(2.5, 2.8), run: [[2, {}]] },
  'night2': { set: C(-0.6, 3.6, { upright: true }), run: [[2.5, {}]] },
  'walk': { set: C(-1.57, 3.4), run: [[1.35, { move: [0, -1] }]] },
  'run1': { set: C(-1.57, 4.0), run: [[1.6, { move: [0, -1], run: true }]] },
  'run2': { set: C(-1.57, 4.0), run: [[1.75, { move: [0, -1], run: true }]] },
  'walk2': { set: C(-1.57, 4.0, { upright: true }), run: [[2.0, { move: [0, -1] }]] },
  'rise': { set: C(-1.57, 4.0, { upright: true }), run: [[0.22, {}]] },
  // before a dark backdrop, large: to lay beside the character sheet and the two pictures of him on all fours
  'sheet': { set: C(2.45, 2.95, { upright: true, pitch: -0.03 }), run: [[2.5, {}]], dark: true },
  'sheetf': { set: C(3.14, 2.95, { upright: true, pitch: -0.03 }), run: [[2.5, {}]], dark: true },
  'sheets': { set: C(1.57, 2.95, { upright: true, pitch: -0.03 }), run: [[2.5, {}]], dark: true },
  'sheetb': { set: C(0, 2.95, { upright: true, pitch: -0.03 }), run: [[2.5, {}]], dark: true },
  'roof': { set: C(-0.95, 2.5, { pitch: 0.16 }), run: [[2, {}]], dark: true },
  'rump': { set: C(-0.25, 2.4, { pitch: 0.10 }), run: [[2, {}]], dark: true },
  'flank': { set: C(-1.57, 2.4), run: [[2, {}]], dark: true },
  'headon': { set: C(2.75, 2.4), run: [[2, {}]], dark: true },
  // for --lane: the opening view as the page shows it, and from behind as he walks and runs down the lane
  'open': { set: {}, run: [[2, {}]] },
  'behind': { set: {}, walk: true, run: [[1.6, { move: [0, -1] }]] },
  'behind2': { set: {}, walk: true, run: [[0.8, { upright: true }], [1.6, { move: [0, -1], upright: true }]] },
};
/* His head by itself: hs from the side, hq from three quarters, hf from the front, hb from behind; o: the mouth wide
 * open; f in even light, d before a dark backdrop, b as a flat black outline, nothing: among the lamps, or in the lane. */
for (const [side, yaw] of [['hs', -1.57], ['hq', -2.25], ['hf', 3.14], ['hb', -0.75]]) for (const jaw of ['', 'o']) for (const light of ['', 'f', 'd', 'b']) {
  VIEWS[side + jaw + light] = { set: C(yaw, 0.98, { upright: true, pitch: 0, lift: -0.05, head: true, jaw: jaw ? 0.66 : 0.12 }), run: [[2.5, {}]], flat: light === 'f', dark: light === 'd', black: light === 'b' };
}
/* His head close, from the side, from three quarters and from the front, in one picture: head as he stands there
 * snarling, headr roaring; the same with d before a dark backdrop. */
for (const [name, jaw, face] of [['head', 0.34, 'snarl'], ['headr', 0.70, 'roar'], ['headc', 0.10, 'calm']]) for (const dark of [false, true]) {
  VIEWS[name + (dark ? 'd' : '')] = { set: C(0, 0.98, { upright: true, pitch: 0, lift: -0.05, head: true, jaw, face, three: [-1.57, -2.25, 3.14] }), run: [[2.5, {}]], dark };
}
/* Film strips: eight pictures, `step` seconds apart, side on, over a floor with a line every metre. */
const GO = { move: [0, -1] }, RUN = { move: [0, -1], run: true }, UP = { upright: true }, S = (run, step, input, extra) => Object.assign({ set: C(-1.57, 3.3), run, step, input, marks: true }, extra);
const STRIPS = {
  'trot': S([[2, GO]], 0.0667, GO), 'gallop': S([[2, RUN]], 0.05, RUN), 'start': S([[1, {}]], 0.1167, RUN), 'stop': S([[2, RUN]], 0.15, {}),
  'walkup': S([[2.5, UP]], 0.0833, { upright: true, move: [0, -1] }, { set: C(-1.57, 3.6, UP) }), 'runup': S([[1.5, UP], [1.5, Object.assign({}, RUN, UP)]], 0.0667, Object.assign({}, RUN, UP), { set: C(-1.57, 3.6, UP) }),
  'hipsup': S([[1, UP], [1.5, { upright: true, move: [0, -1] }]], 0.09, { upright: true, move: [0, -1] }, { set: C(-1.57, 2.2, UP) }), 'hipsup2': S([[1, UP], [1.5, { upright: true, move: [0, -1] }]], 0.09, { upright: true, move: [0, -1] }, { set: C(2.6, 2.2, UP) }), // a whole stride near by: does the cloth hang flat
  'risen': S([[1, {}]], 0.1, UP, { set: C(-1.57, 3.6) }), 'turn': S([[2, GO]], 0.15, { move: [1, 0] }, { set: C(-0.6, 3.6) }), 'gallopb': S([[2, RUN]], 0.05, RUN, { set: C(-0.5, 3.3, { pitch: 0.08 }) }), 'gallopf': S([[2, RUN]], 0.05, RUN, { set: C(2.5, 3.3) }),
  'stopb': S([[2, RUN], [0.4, {}]], 0.05, {}, { set: C(-0.7, 2.2, { pitch: 0.08 }) }), 'settle': S([[2, RUN], [0.9, {}]], 0.15, {}),
};
const args = process.argv.slice(2), lane = args.includes('--lane'); if (lane) args.splice(args.indexOf('--lane'), 1);
const qi = args.indexOf('--q'), q = qi >= 0 ? args.splice(qi, 2)[1] : 'high';
const out = path.resolve(args[0]), names = (args[1] || 'side4,front4,side2,front2').split(',');
fs.mkdirSync(out, { recursive: true });
const soft = /^[12]$/.test(process.env.SOFT || ''), small = process.env.SOFT === '1', env = { ...process.env }, errors = [], flags = ['--mute-audio', '--ignore-gpu-blocklist'];
let x = null, browser = null;
(async () => {
  if (!soft) {
    const n = ':' + (500 + (process.pid % 400)); x = spawn('Xvfb', [n, '-screen', '0', '1920x1080x24', '-nolisten', 'tcp', '-noreset'], { stdio: 'ignore' });
    await new Promise((ok) => setTimeout(ok, 700)); env.DISPLAY = n; env.GALLIUM_DRIVER = 'd3d12'; delete env.WAYLAND_DISPLAY; flags.push('--ozone-platform=x11', '--use-gl=angle', '--use-angle=gl');
  } else { flags.push('--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'); env.LIBGL_ALWAYS_SOFTWARE = '1'; } // never the card, whatever the machine has
  browser = await chromium.launch({ headless: true, env, args: flags });
  let page = null, at = '';
  for (const name of names) {
    const view = VIEWS[name] || STRIPS[name]; if (!view) throw new Error('no view ' + name + '; there are ' + [...Object.keys(VIEWS), ...Object.keys(STRIPS)].join(' '));
    const url = pathToFileURL(lane ? path.join(__dirname, '..', 'index.html') : path.join(__dirname, 'wolf_stage.html')).href + '?q=' + q + (lane ? '' : ['flat', 'dark', 'marks', 'black'].filter((k) => view[k]).map((k) => '&' + k + '=1').join(''));
    if (url !== at) {
      if (page) await page.close();
      page = await browser.newPage({ viewport: small ? { width: 836, height: 470 } : { width: 1672, height: 941 } }); at = url;
      page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.location().url.endsWith('your-picture.jpg')) return; if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 900)); });
      await page.goto(url, soft ? { waitUntil: 'commit', timeout: 120000 } : {});
      await page.waitForFunction(() => window.LOOK && (LOOK.app || (document.getElementById('error') && !document.getElementById('error').hidden)), null, { timeout: soft ? 120000 : 30000 });
      const failed = await page.evaluate(() => (LOOK.app ? '' : document.getElementById('error').textContent));
      if (failed) throw new Error(failed);
      const card = await page.evaluate(() => { LOOK.app.pause(); return LOOK.app.info().card; });
      if (soft !== /llvmpipe|swiftshader/i.test(card) || /unknown/i.test(card)) throw new Error((soft ? 'not on the processor: ' : 'not on the graphics card: ') + card);
      if (soft) console.log('drawn by', card);
    }
    if (view.step) { // eight moments in one picture, four to a row
      const png = await page.evaluate(({ set, run, step, input }) => {
        const a = LOOK.app, from = document.getElementById('view'), W = 640, H = 460, to = Object.assign(document.createElement('canvas'), { width: W * 4, height: H * 2 }), c = to.getContext('2d'), said = [];
        a.reset(); a.set(set); for (const [s, inp] of run) a.advance(s, inp);
        for (let i = 0; i < 8; i++) {
          a.draw(); const k = from.width / 1672;
          c.drawImage(from, 316 * k, 160 * k, 1040 * k, 747 * k, (i % 4) * W, (i >> 2) * H, W - 2, H - 2); said.push(LOOK.wolf.state.speed.toFixed(1));
          a.advance(step, input);
        }
        return { url: to.toDataURL('image/png'), said, error: a.info().error };
      }, view);
      fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(png.url.split(',')[1], 'base64'));
      console.log(name, 'm/s:', png.said.join(' '), png.error ? 'GL ERROR ' + png.error : 'no GL error', path.join(out, name + '.png'));
      continue;
    }
    const r = await page.evaluate(({ set, run, soft, walk }) => {
      const a = LOOK.app, bench = () => (soft ? 0 : a.bench(10)); LOOK.wolf.state.jaw = set.jaw; LOOK.wolf.state.face = set.face; a.reset(); if (walk) a.mode('walk'); else a.set(set); for (const [s, inp] of run) a.advance(s, inp);
      if (set.head) { // the camera looks at the middle of his head, wherever the posture has put it
        const focus = LOOK.wolf.focus, { rig } = LOOK.wolf.inside(), { skin: q, t } = rig.bones[rig.index.head], v = [rig.J.head[0], rig.J.head[1] + 0.03, rig.J.head[2] - 0.05];
        const c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], r = c(q, c(q, v).map((n, i) => n + q[3] * v[i])), at = v.map((n, i) => n + 2 * r[i] + t[i]);
        const from = (yaw) => a.set({ yaw: yaw + Math.atan2(-2 * (q[0] * q[2] + q[3] * q[1]), 1 - 2 * (q[0] * q[0] + q[1] * q[1])) }); // from the side he looks to, not the one he stands to
        LOOK.wolf.focus = () => at.slice(); from(set.yaw); let url = null;
        if (set.three) { // three pictures of him in one, the middle two thirds of each
          const view = document.getElementById('view'), W = view.width, H = view.height, wide = Math.round(H * 0.95), to = Object.assign(document.createElement('canvas'), { width: wide * 3, height: H }), pen = to.getContext('2d');
          set.three.forEach((yaw, i) => { from(yaw); a.draw(); a.draw(); pen.drawImage(view, (W - wide) / 2, 0, wide, H, i * wide, 0, wide - 2, H); }); url = to.toDataURL('image/png');
        }
        a.draw(); const said = { ms: bench(), info: a.info(), url }; a.draw(); if (soft && !url) said.url = document.getElementById('view').toDataURL('image/png'); LOOK.wolf.focus = focus; return said;
      }
      if (set.at) { const f = LOOK.wolf.focus; const keep = f; LOOK.wolf.focus = () => [LOOK.wolf.state.x + 0.05, 1.02, LOOK.wolf.state.z - 0.55]; a.draw(); const r = { ms: bench(), info: a.info() }; a.draw(); LOOK.wolf.focus = keep; return r; }
      a.draw(); const ms = bench(); a.draw(); return { ms, info: a.info(), url: soft ? document.getElementById('view').toDataURL('image/png') : null }; // the browser's own picture of the page takes too long there
    }, { set: view.set, run: view.run, soft, walk: !!view.walk });
    if (r.url) fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.url.split(',')[1], 'base64')); else await page.screenshot({ path: path.join(out, name + '.png') });
    console.log(name, r.ms.toFixed(1) + ' ms/picture', r.info.error ? 'GL ERROR ' + r.info.error : 'no GL error', path.join(out, name + '.png'));
  }
})().catch((e) => { errors.push(String(e.message || e).slice(0, 3000)); }).finally(async () => {
  if (browser) await browser.close().catch(() => {}); if (x) x.kill();
  if (errors.length) { console.log('ERRORS:\n' + [...new Set(errors)].slice(0, 8).join('\n')); process.exitCode = 1; }
});
