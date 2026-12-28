/* Pictures of the people of the lane close by, with the man for a measure, drawn on the processor (no graphics card).
 *   node look/tools/folk_shot.js <folder> <view,view...> [--q low|mid|high] [--size 1254x706] [--card]
 * In the lane, as the page draws it:
 *   open           the opening view, with the wolf
 *   by:wife        somebody from 2 m, the man beside him or her
 *   at:wife        somebody alone from 2 m, bust:wife from 1.1 m, all:wife from head to foot
 *   man            the man alone, from where `at` looks at people
 * On the stage of tools/people_stage.html, in even light:
 *   faces:a,b      heads and shoulders side by side (join more than one with +: faces:wife+baker)
 *   stand:a+b      whole, from the front; side:a+b, back:a+b, walk:a+b
 * time             milliseconds a picture of the opening view, for comparing two versions on the same machine (--look <folder>)
 * people           processor time of the people alone, by pass, in one picture of the opening view; other work on the machine hardly changes it
 * check            nobody stands in anybody for 90 seconds; the picture after a lost context
 * --card draws with the graphics card instead (then run it through gpu-run). Needs Playwright (NODE_PATH). */
'use strict';
const path = require('path'), fs = require('fs'), { spawn } = require('child_process'), { pathToFileURL } = require('url'), { chromium } = require('playwright');
const args = process.argv.slice(2), take = (k) => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; }, q = take('--q') || 'high', size = (take('--size') || '1254x706').split('x').map(Number), root = path.resolve(take('--look') || path.join(__dirname, '..'));
const card = args.includes('--card'); if (card) args.splice(args.indexOf('--card'), 1);
const out = path.resolve(args[0]), names = args[1].split(','); fs.mkdirSync(out, { recursive: true });
const env = { ...process.env }, errors = [], flags = ['--mute-audio', '--ignore-gpu-blocklist', '--use-gl=angle']; let x = null, browser = null;

/* How the eye stands to somebody: metres off, metres to his side, height looked at, how much longer the lens is. */
const EYE = { at: { off: 2.0, up: 1.32, side: 0 }, by: { off: 2.0, up: 1.36, side: 0.42 }, bust: { off: 1.85, up: 1.46, side: 0, zoom: 2.2 }, all: { off: 3.6, up: 0.98, side: 0 } };

(async () => {
  delete env.WAYLAND_DISPLAY; delete env.DISPLAY;
  if (card) { const n = ':' + (500 + (process.pid % 400)); x = spawn('Xvfb', [n, '-screen', '0', '1920x1080x24', '-nolisten', 'tcp', '-noreset'], { stdio: 'ignore' }); await new Promise((ok) => setTimeout(ok, 700)); env.DISPLAY = n; env.GALLIUM_DRIVER = 'd3d12'; flags.push('--ozone-platform=x11', '--use-angle=gl'); }
  else { env.LIBGL_ALWAYS_SOFTWARE = '1'; flags.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader'); }
  browser = await chromium.launch({ headless: true, env, args: flags });
  const pages = {}, open = async (key, url, w, h, k) => {
    if (pages[key]) return pages[key]; for (const o in pages) { await pages[o].close(); delete pages[o]; }
    const page = (pages[key] = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: k || 1 }));
    page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.location().url.endsWith('your-picture.jpg') || /GPU stall/.test(m.text())) return; if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 1500)); });
    await page.goto(url); return page;
  };
  const save = (name, url) => { const file = path.join(out, name.replace(/[:+]/g, '-') + '.png'); fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); return file; };
  for (const name of names) {
    const [kind, who] = name.split(':'), t0 = Date.now();
    if (['faces', 'stand', 'side', 'back', 'walk'].includes(kind)) {
      const page = await open('stage', pathToFileURL(path.join(root, 'tools/people_stage.html')).href, 1400, kind === 'faces' ? 700 : 900); await page.waitForFunction(() => window.LOOK && LOOK.stage && (!LOOK.folk.ready || LOOK.folk.ready()), null, { timeout: 60000 });
      const r = await page.evaluate(({ ids, kind }) => {
        const n = ids.length, faces = kind === 'faces', gap = faces ? Math.max(0.42, 0.42) : 1.25, turn = { faces: 0.42, stand: 0.25, side: -1.4, back: Math.PI - 0.4, walk: -1.0 }[kind], shape = innerWidth / innerHeight, wide = n * gap, tall = faces ? Math.max(0.50, wide / shape) : Math.max(2.0, wide / shape), fov = faces ? 9 : 12, far = tall / 2 / Math.tan((fov * Math.PI) / 360);
        const list = ids.map((id, i) => ({ id, at: [(i - (n - 1) / 2) * gap, faces ? -LOOK.folkData[id].face.at[1] / 1000 : 0, 0], turn, walk: kind === 'walk' ? 1 : 0, gait: 0.1 + 0.2 * i })), y = faces ? -0.06 : 0.92;
        const e = LOOK.stage.draw({ list, eye: [0, y, far], at: [0, y, 0], fov }); return { url: document.getElementById('view').toDataURL('image/png'), error: e.error };
      }, { ids: who.split('+'), kind });
      console.log(name, r.error ? 'GL ERROR ' + r.error : 'no GL error', save(name, r.url), Math.round((Date.now() - t0) / 100) / 10 + ' s'); continue;
    }
    const man = !['open', 'time', 'people', 'check'].includes(kind), page = await open(man ? 'man' : 'wolf', pathToFileURL(path.join(root, 'index.html')).href + '?q=' + q + (man ? '#man' : ''), size[0], size[1]);
    await page.waitForFunction(() => window.LOOK && (LOOK.app || !document.getElementById('error').hidden), null, { timeout: 90000 });
    const said = await page.evaluate(() => { if (!LOOK.app) return document.getElementById('error').textContent; LOOK.app.pause(); return ''; }); if (said) throw new Error(said);
    if (man) await page.waitForFunction(() => LOOK.man.ready(), null, { timeout: 60000 }); await page.waitForFunction(() => !LOOK.folk.ready || LOOK.folk.ready(), null, { timeout: 60000 });
    if (kind === 'check') {
      const c = await page.evaluate(async () => {
        const a = LOOK.app, gl = document.getElementById('view').getContext('webgl2'), bad = [], wait = (ms) => new Promise((ok) => setTimeout(ok, ms)); a.reset(); bad.push(...LOOK.folk.crowded()); for (let i = 0; i < 9; i++) { a.advance(10, {}); bad.push(...LOOK.folk.crowded()); }
        a.reset(); a.advance(2, {}); a.draw(); const one = a.levels(), x = gl.getExtension('WEBGL_lose_context'); x.loseContext(); await wait(300); x.restoreContext(); const t = performance.now(); while (gl.isContextLost() || !LOOK.folk.ready()) await wait(50); await wait(1500); a.pause(); a.reset(); a.advance(2, {}); a.draw(); a.draw(); return { bad, one, two: a.levels(), error: a.info().error, ms: performance.now() - t };
      });
      console.log('too close to somebody or something in 90 s:', c.bad.length ? JSON.stringify(c.bad.slice(0, 6)) : 'nobody', '| after a lost context:', c.error ? 'GL ERROR ' + c.error : 'no GL error', 'brightness', JSON.stringify(c.one), 'then', JSON.stringify(c.two)); save('check', await page.evaluate(() => { LOOK.app.draw(); return document.getElementById('view').toDataURL('image/png'); })); continue;
    }
    if (kind === 'people') { // a picture is broken off in the middle of a pass; the people are drawn there again and again, each time a hair nearer so that they are seen again
      const cdp = await browser.newBrowserCDPSession(), used = async () => (await cdp.send('SystemInfo.getProcessInfo')).processInfo.find((p) => p.type === 'GPU').cpuTime, times = 12, said = [];
      for (const pass of ['shadow', 'mirror', 'scene']) {
        const found = await page.evaluate((pass) => {
          const a = LOOK.app, f = LOOK.folk, gl = document.getElementById('view').getContext('webgl2'), draw = f.draw, px = new Uint8Array(4), one = gl.createFramebuffer(), dot = gl.createRenderbuffer(); let kept = null;
          gl.bindRenderbuffer(gl.RENDERBUFFER, dot); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, 1, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, one); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, dot);
          a.reset(); a.advance(2, {}); f.draw = (p, frame) => { draw(p, frame); if (p === pass) { kept = frame; throw new Error('enough'); } }; try { a.draw(); } catch (e) { if (e.message !== 'enough') throw e; } f.draw = draw;
          window.again = (n) => { for (let i = 1; i <= n; i++) { if (pass !== 'shadow') { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-i, -4 * i); } draw(pass, kept); const was = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, one); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, was); } gl.disable(gl.POLYGON_OFFSET_FILL); return gl.getError(); };
          window.again(1); return !!kept;
        }, pass);
        if (!found) { said.push(pass + ' none'); continue; } const t = await used(), e = await page.evaluate((n) => window.again(n), times); said.push(pass + ' ' + (((await used()) - t) * 1000 / times).toFixed(1) + (e ? ' GL ERROR ' + e : ''));
      }
      console.log('people, processor ms a picture:', said.join(', ')); await pages[Object.keys(pages)[0]].close(); delete pages[Object.keys(pages)[0]]; continue;
    }
    const r = await page.evaluate(({ kind, who, E }) => {
      const a = LOOK.app, man = LOOK.man, view = document.getElementById('view'), shot = (o) => { a.draw(); return Object.assign({ url: view.toDataURL('image/png'), error: a.info().error }, o); };
      a.reset(); if (kind === 'open') { a.advance(2, {}); return shot(); }
      if (kind === 'time') { a.advance(2, {}); a.draw(); return { ms: a.bench(3) }; }
      a.advance(2, {}); const w = kind === 'man' ? null : LOOK.folk.near.find((p) => p.p.is === who), keep = { draw: man.draw, air: man.drawAir, focus: man.focus };
      // the eye stands before that one, on the side the light comes from, and he looks past it
      const s = w || { x: 0, z: -3.0, turn: 0 }, e = E[kind === 'man' ? 'at' : kind], h = s.turn, ahead = [-Math.sin(h), Math.cos(h)], left = [Math.cos(h), Math.sin(h)], skew = 0.22, go = [ahead[0] + left[0] * skew, ahead[1] + left[1] * skew], l = Math.hypot(...go), dir = go.map((v) => v / l), rt = [dir[1], -dir[0]];
      const mid = LOOK.street.center ? LOOK.street.center(s.z) : 0, hand = (mid - s.x) * rt[0] < 0 ? -1 : 1; if (kind === 'by') rt.forEach((v, i) => { rt[i] = v * hand; }); // the man on the side that is free
      const beside = [s.x + rt[0] * 0.80 + dir[0] * 0.05, s.z + rt[1] * 0.80 + dir[1] * 0.05], him = kind === 'man' ? [s.x, s.z] : kind === 'by' ? beside : [s.x + dir[0] * 9, s.z + dir[1] * 9];
      man.place(him[0], him[1], Math.atan2(dir[0], -dir[1])); if (kind !== 'by' && kind !== 'man') { man.draw = () => {}; man.drawAir = () => {}; }
      if (w) { w.look = 0.12; w.nod = 0.02; }
      const at = [s.x + rt[0] * e.side, s.z + rt[1] * e.side]; man.focus = () => [at[0], e.up, at[1]];
      a.set({ yaw: Math.atan2(-dir[0], dir[1]), pitch: 0.02, dist: e.off, side: 0, lift: 0, zoom: e.zoom || 1 }); a.mode('look'); a.set({ yaw: Math.atan2(-dir[0], dir[1]), pitch: 0.02, dist: e.off, side: 0, lift: 0, zoom: e.zoom || 1 });
      const collide = LOOK.street.collide; LOOK.street.collide = (x, z) => [x, z]; a.draw(); a.advance(0.05, {}); const o = shot({ eye: a.info().eye }); LOOK.street.collide = collide; Object.assign(man, { draw: keep.draw, drawAir: keep.air, focus: keep.focus }); a.set({ zoom: 1 }); return o;
    }, { kind, who, E: EYE });
    console.log(name, r.ms ? r.ms.toFixed(0) + ' ms a picture' : (r.error ? 'GL ERROR ' + r.error : 'no GL error') + ' ' + save(name, r.url), r.eye ? 'eye ' + r.eye : '', Math.round((Date.now() - t0) / 100) / 10 + ' s');
  }
})().catch((e) => errors.push(String(e.message || e).slice(0, 3000))).finally(async () => {
  if (browser) await browser.close().catch(() => {}); if (x) x.kill();
  if (errors.length) { console.log('ERRORS:\n' + [...new Set(errors)].slice(0, 8).join('\n')); process.exitCode = 1; }
});
