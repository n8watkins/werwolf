/* Pictures of the man, alone on his stage (tools/man_stage.html) or in the lane (--lane), with time per picture.
 *   node look/tools/man_shot.js <folder> [view,view...] [--lane] [--q low|mid|high] [--soft]
 * --soft draws on the processor alone, without the graphics card: the same picture, slower, and no time per picture.
 * A view is a place (front, q, side, qb, back, sidel; face, faceq, faces, facel, faceb; likeb and likec from where two of the owner's
 * pictures see him; hand, handb, chest, belt, boots;
 * walk, run, strip names) and, on the stage, a letter for the light: none = as on a character sheet, c = grey clay
 * without colour, n = among lamps at night. Needs Playwright (NODE_PATH) and, on WSL, Xvfb for the card. */
const path = require('path'), fs = require('fs'), { spawn } = require('child_process'), { pathToFileURL } = require('url'), { chromium } = require('playwright');

/* yaw: from where he is seen: 0 in front, minus a quarter turn from his left side, plus from his right. at: the height
 * looked at, or bone and to: a place on him. tall: metres the picture is high. */
const V = (yaw, at, tall, extra) => Object.assign({ yaw, at, tall, run: [[2, {}]] }, extra), P = Math.PI, WHOLE = [0.93, 2.02], HEAD = { bone: 'head', to: [0, 0.055, -0.03], away: 1.6 }; // away: seen from so many metres through a longer lens, as a portrait is
const VIEWS = {
  front: V(0, ...WHOLE), q: V(-P / 4, ...WHOLE), ql: V(P / 4, ...WHOLE), side: V(-P / 2, ...WHOLE), sidel: V(P / 2, ...WHOLE), qb: V(-P * 0.75, ...WHOLE), back: V(P, ...WHOLE),
  face: V(0, 0, 0.40, HEAD), faceq: V(-0.62, 0, 0.40, HEAD), faceql: V(0.62, 0, 0.40, HEAD), faces: V(-P / 2, 0, 0.40, HEAD), facel: V(P / 2, 0, 0.40, HEAD), faceb: V(P * 0.8, 0, 0.44, HEAD), likeb: V(1.22, 0, 0.36, HEAD), likec: V(0.80, 0, 0.40, HEAD), eyes: V(0, 0, 0.13, { bone: 'head', to: [0, 0.075, -0.09], away: 1 }),
  striding: V(-P / 2, 0.62, 0.95, { run: [[2.09, { move: [0, -1], run: true }]] }), stridef: V(-0.5, 0.62, 0.95, { run: [[2.09, { move: [0, -1], run: true }]] }), strideb: V(P - 0.7, 0.62, 0.95, { run: [[2.18, { move: [0, -1], run: true }]] }),
  bust: V(-0.45, 1.50, 0.85), chest: V(0, 1.30, 0.70), belt: V(-0.3, 1.0, 0.50), boots: V(-0.7, 0.24, 0.62), bootsb: V(2.6, 0.24, 0.62), hand: V(P / 2, 0, 0.30, { bone: 'handR', to: [0, -0.06, 0] }), handb: V(-0.1, 0, 0.30, { bone: 'handR', to: [0, -0.06, 0] }), handi: V(-P / 2, 0, 0.30, { bone: 'handR', to: [0, -0.06, 0] }), arm: V(-0.7, 1.15, 0.62),
};
/* The lane: the page's own camera. */
const C = (o, run, more) => Object.assign({ cam: Object.assign({ side: 0, pitch: 0.04, lift: 0 }, o), run: run || [[2, {}]] }, more), GO = { move: [0, -1] }, RUN = { move: [0, -1], run: true };
const LANE = {
  open: { run: [[1.5, {}]] }, lane: C({ yaw: 2.4, dist: 2.6, side: 0.4 }), laneb: C({ yaw: -0.35, dist: 3.0, side: 0.6 }), near: C({ yaw: -0.3, dist: 1.25, side: 0.18 }, [[2.6, {}]]), nearl: C({ yaw: 0.55, dist: 1.2, side: 0.15 }, [[2.6, {}]]), hero: C({ yaw: -0.62, dist: 2.4, side: 0.6, pitch: 0 }, [[1, {}]]),
  walk: C({ yaw: 0, dist: 2.9, side: 0.6, lift: 0.12 }, [[2.2, GO]], { walk: true }), walkf: C({ yaw: 2.6, dist: 2.8 }, [[2.2, GO]], { walk: true }), walks: C({ yaw: 1.5, dist: 2.6 }, [[2.2, GO]], { walk: true }), run: C({ yaw: 0.5, dist: 3.2, side: 0.4 }, [[2.0, RUN]], { walk: true }),
};
/* Film strips: eight pictures, `step` seconds apart, over a floor with a line every metre. */
const S = (run, step, input, yaw) => ({ yaw: yaw === undefined ? -P / 2 : yaw, at: 0.95, tall: 2.1, run, step, input, marks: true });
const STRIPS = { stroll: S([[2, GO]], 0.14, GO), strollf: S([[2, GO]], 0.14, GO, -0.5), strollb: S([[2, GO]], 0.14, GO, P - 0.6), jog: S([[2, RUN]], 0.09, RUN), jogf: S([[2, RUN]], 0.09, RUN, -0.5), stop: S([[2, RUN]], 0.12, {}), start: S([[1, {}]], 0.12, GO), turn: S([[1.5, GO]], 0.14, { move: [1, 0] }, -0.6), idle: S([[1, {}]], 1.1, {}, -0.3) };

const args = process.argv.slice(2), lane = args.includes('--lane'); if (lane) args.splice(args.indexOf('--lane'), 1);
const soft = args.includes('--soft'); if (soft) args.splice(args.indexOf('--soft'), 1);
const qi = args.indexOf('--q'), q = qi >= 0 ? args.splice(qi, 2)[1] : 'high', out = path.resolve(args[0]), names = (args[1] || 'front,q,side,back').split(',');
fs.mkdirSync(out, { recursive: true });
const env = { ...process.env }, errors = []; let x = null, browser = null;
(async () => {
  const n = ':' + (500 + (process.pid % 400)); if (!soft) x = spawn('Xvfb', [n, '-screen', '0', '1920x1080x24', '-nolisten', 'tcp', '-noreset'], { stdio: 'ignore' });
  delete env.WAYLAND_DISPLAY; delete env.DISPLAY; if (!soft) { await new Promise((ok) => setTimeout(ok, 700)); env.DISPLAY = n; env.GALLIUM_DRIVER = 'd3d12'; }
  browser = await chromium.launch({ headless: true, env, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-gl=angle', ...(soft ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--ozone-platform=x11', '--use-angle=gl'])] });
  let page = null, at = '';
  for (const name of names) {
    let base = name, light = lane ? '' : 'sheet', view = lane ? LANE[name] : VIEWS[name] || STRIPS[name];
    if (!view && !lane) { base = name.slice(0, -1); light = { c: 'clay', n: 'night' }[name.slice(-1)]; view = light && (VIEWS[base] || STRIPS[base]); }
    if (!view) throw new Error('no view ' + name + '; there are ' + (lane ? Object.keys(LANE) : [...Object.keys(VIEWS), ...Object.keys(STRIPS)]).join(' '));
    const url = pathToFileURL(lane ? path.join(__dirname, '..', 'index.html') : path.join(__dirname, 'man_stage.html')).href + '?q=' + q + (lane ? '#man' : '&light=' + light + (view.marks ? '&marks=1' : ''));
    if (url !== at) {
      if (page) await page.close();
      page = await browser.newPage({ viewport: lane || view.step ? { width: 1672, height: 941 } : { width: 1000, height: 1200 } }); at = url;
      page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.location().url.endsWith('your-picture.jpg')) return; if ((m.type() === 'error' || m.type() === 'warning') && !(soft && /GPU stall/.test(m.text()))) errors.push(m.text().slice(0, 900)); });
      await page.goto(url);
      await page.waitForFunction(() => window.LOOK && (LOOK.app || (document.getElementById('error') && !document.getElementById('error').hidden)), null, { timeout: 30000 });
      const failed = await page.evaluate(() => (LOOK.app ? '' : document.getElementById('error').textContent)); if (failed) throw new Error(failed);
      await page.waitForFunction(() => LOOK.man.ready(), null, { timeout: 10000 });
      const card = await page.evaluate(() => { LOOK.app.pause(); return LOOK.app.info().card; });
      if (/llvmpipe|swiftshader|unknown/i.test(card) !== soft) throw new Error((soft ? 'on the graphics card: ' : 'not on the graphics card: ') + card);
      if (!lane) await page.evaluate(() => { window.LAMP0 = LAMPS.map((l) => ({ ...l })); });
    }
    const r = await page.evaluate(({ view, grey, lane, soft }) => {
      const a = LOOK.app, bench = () => { if (soft) return 0; const ms = a.bench(10); a.draw(); return ms; }, still = () => (soft ? (a.draw(), document.getElementById('view').toDataURL('image/png')) : ''), man = LOOK.man; a.reset(); man.inside().grey = grey;
      if (lane) { if (view.walk) { man.place(0, 0, 0); a.mode('walk'); } if (view.cam) a.set(view.cam); for (const [s, i] of view.run) a.advance(s, i); a.draw(); return { ms: bench(), url: still(), info: a.info() }; }
      /* On the stage he stands at the origin and looks to -z; the lamps go with the eye, as in a photographer's room.
       * The numbers are the page's own lens (LOOK.md, "Camera"), turned round: how far for a picture so many metres high. */
      man.place(0, 0, 0); a.mode('look'); for (const [s, i] of view.run) a.advance(s, i);
      const from = document.getElementById('view'), focus = man.focus, look = () => {
        const yaw = view.yaw, s = man.state, b = view.bone && man.inside(), p = b ? b.carry(view.bone, b.rig[view.bone].a.map((v, i) => v + view.to[i])) : [s.x, view.at, s.z], c = Math.cos(yaw), d = Math.sin(yaw);
        LAMPS.forEach((l, i) => { const o = LAMP0[i]; l.x = s.x + o.x * c - o.z * d; l.z = s.z + o.x * d + o.z * c; });
        const shape = from.width / from.height, lens = Math.min(74, Math.max(46, (360 / Math.PI) * Math.atan(Math.tan((23 * Math.PI) / 180) / shape))), tall = 2 * Math.tan((lens * Math.PI) / 360);
        man.focus = () => p.slice(); const near = view.tall / tall / (shape < 1 ? 1.12 : 1), zoom = view.away ? view.away / near : 1; a.set({ yaw: yaw + Math.PI, pitch: 0, dist: near * zoom, zoom, side: 0, lift: -view.tall * (shape < 1 ? 0.05 : 0.10) }); a.draw();
      };
      if (!view.step) { if (view.bone === 'head') man.inside().face(); look(); const ms = bench(), url = still(); man.focus = focus; return { ms, url, info: a.info() }; }
      const W = 500, H = 640, to = Object.assign(document.createElement('canvas'), { width: W * 4, height: H * 2 }), c = to.getContext('2d'), said = [];
      for (let i = 0; i < 8; i++) { look(); const w = (from.height * W) / H; c.drawImage(from, (from.width - w) / 2, 0, w, from.height, (i % 4) * W, (i >> 2) * H, W - 2, H - 2); man.focus = focus; said.push(man.state.speed.toFixed(1)); a.advance(view.step, view.input); }
      return { url: to.toDataURL('image/png'), said, info: a.info(), ms: 0 };
    }, { view, grey: light === 'clay', lane, soft });
    const file = path.join(out, name + '.png'); if (r.url) fs.writeFileSync(file, Buffer.from(r.url.split(',')[1], 'base64')); else await page.screenshot({ path: file });
    console.log(name, r.said ? 'm/s: ' + r.said.join(' ') : r.ms.toFixed(1) + ' ms/picture', r.info.error ? 'GL ERROR ' + r.info.error : 'no GL error', file);
  }
})().catch((e) => { errors.push(String(e.message || e).slice(0, 3000)); }).finally(async () => {
  if (browser) await browser.close().catch(() => {}); if (x) x.kill();
  if (errors.length) { console.log('ERRORS:\n' + [...new Set(errors)].slice(0, 8).join('\n')); process.exitCode = 1; }
});
