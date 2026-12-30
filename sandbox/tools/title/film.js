/* node film.js <out folder> sheet <shot> <t,t,t>   : pictures of the title scene at those seconds, side by side
 * node film.js <out folder> take <shot> <from> <to>  : its frames, 30 a second, as JPEG files named by number
 * The scene is the game itself (stage.js holds the camera and the figures). SIZE= Q= SOFT=1 LIMIT= */
const path = require('path'), ROOT = path.join(__dirname, '../..'), start = require(ROOT + '/tests/card.js'), fs = require('fs'), { pathToFileURL } = require('url');
const [, , out, mode, shot, a1, a2] = process.argv, [w, h] = (process.env.SIZE || (mode === 'take' ? '1600x900' : '960x540')).split('x').map(Number); fs.mkdirSync(out, { recursive: true });
const { stageKit } = require('./stage.js');
(async () => {
  const { b, card, stop } = await start(), errs = []; setTimeout(async () => { console.log('FAILED took too long', errs.slice(0, 5)); await stop(); process.exit(1); }, Number(process.env.LIMIT || 80) * 1000).unref();
  try {
    const ctx = await b.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage(); await start.free(p);
    p.on('console', (m) => { const t = m.text(); if (t.startsWith('>')) console.log(t); else if (!/GL Driver|GPU stall/.test(t) && ['error', 'warning'].includes(m.type())) errs.push(t.slice(0, 900)); }); p.on('pageerror', (e) => errs.push('PAGE ' + (e.stack || e.message).slice(0, 1200)));
    // only for the film: the clouds drift faster than in the game, by a factor the shot sets
    await p.addInitScript((k) => { const P = WebGL2RenderingContext.prototype, f = P.shaderSource; P.shaderSource = function (sh, t) { if (t.includes('float moonlid')) t = t.replaceAll('uEye.w * vec2(.0011, .0004)', `uEye.w * ${k} * vec2(.0011, .0004)`).replaceAll('uEye.w * vec2(.0019, .0011)', `uEye.w * ${k} * vec2(.0019, .0011)`); if (t.includes('float moonlid')) t = t.replace('float moonlid = min(uFog.w, 1.)', 'float moonlid = min(uFog.w, 1.) * .5').replace('c + m * (1. - k)', 'c + m * .72 * (1. - k)'); return f.call(this, sh, t); }; }, process.env.DRIFT || '14.');
    await p.goto(pathToFileURL(ROOT + '/index.html') + '', { timeout: 60000, waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.WW && WW.game, null, { timeout: 60000 });
    await p.addStyleTag({ content: 'body>*:not(#game):not(script){visibility:hidden!important}' });
    await p.evaluate(stageKit, process.env.Q || 'high'); await p.evaluate(fs.readFileSync(path.join(__dirname, 'scene.js'), 'utf8'));
    const t0 = Date.now(); while (!(await p.evaluate(() => K.ready()))) { if (Date.now() - t0 > 60000) throw new Error('bodies never came ' + errs[0]); await p.waitForTimeout(40); }
    console.log(card, w + 'x' + h, 'ready after', Date.now() - t0, 'ms');
    if (mode === 'sheet') {
      const url = await p.evaluate(([n, ts]) => T.sheet(n, ts), [shot, a1.split(',').map(Number)]); fs.writeFileSync(`${out}/${shot}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
    } else {
      const from = Math.round(a1 * 30), to = Math.round(a2 * 30); await p.evaluate(([n, f]) => T.go(n, f), [shot, from]);
      for (let i = from; i < to; i += 6) { const l = await p.evaluate((n) => T.take(n), Math.min(6, to - i)); l.forEach((u, k) => fs.writeFileSync(`${out}/${String(i + k).padStart(5, '0')}.jpg`, Buffer.from(u.split(',')[1], 'base64'))); }
    }
    console.log('done after', Date.now() - t0, 'ms');
  } catch (e) { errs.push(String(e.stack || e).slice(0, 1200)); process.exitCode = 1; } console.log('ERRORS', JSON.stringify([...new Set(errs)].slice(0, 6))); await stop(); process.exit();
})();
