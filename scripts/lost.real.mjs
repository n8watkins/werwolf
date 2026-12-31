/* What happens when a part of the game is lost on its way: the built page in a real browser, with a line that loses things.
 * CARD=<game>/sandbox/tests/card.js node scripts/lost.real.mjs [address] [which ...]   (without an address: dist/, served from here) */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

const start = createRequire(import.meta.url)(process.env.CARD); // sandbox/tests/card.js of a checkout of the game: a browser on the graphics card
const [address, ...only] = process.argv.slice(2);
const dist = new URL('../dist/', import.meta.url).pathname;
const KINDS = { '.html': 'text/html', '.js': 'text/javascript', '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
let missing = null; // what fits this is "not found", and that answer may be kept for a year, as just after a release
const server = createServer(async (q, r) => {
  const path = new URL(q.url, 'http://x').pathname;
  if (missing?.test(path)) { r.writeHead(404, { 'cache-control': 'public, max-age=31536000, immutable' }).end(); return; }
  try { let b = await readFile(join(dist, path.endsWith('/') ? path + 'index.html' : path)); if (path === '/') b = String(b).replace('</body>', '<script defer src="https://static.cloudflareinsights.com/beacon.min.js"></script></body>'); /* n8builds.dev puts it into every page */ r.writeHead(200, { 'content-type': KINDS[extname(path) || '.html'] || 'text/plain' }).end(b); } catch { r.writeHead(404).end(); }
});
await new Promise((go) => server.listen(0, '127.0.0.1', go));
const url = address?.startsWith('http') ? address : `http://127.0.0.1:${server.address().port}/`;
if (address && !address.startsWith('http')) only.unshift(address);

const part = (n) => new RegExp(`/part${n}\\.js`);
/** The first `times` answers for what fits `re` are lost in the way `how`. */
const lose = (re, times, how) => (p) => { const n = {}; return p.route(re, async (route) => { const k = route.request().url().split('?')[0]; n[k] = (n[k] || 0) + 1; return n[k] <= times ? how(route) : route.continue(); }); };
const gone = (r) => r.abort('connectionreset');
const shut = (r) => r.fulfill({ status: 429, body: 'too many' });
const half = async (r) => { const a = await r.fetch(); const t = await a.text(); return r.fulfill({ response: a, body: t.slice(0, t.length / 2) }); };
const T0 = { at: 0 };
/** Somebody comes while the release is on its way, and once more when it is there. Only with dist/ served from here. */
const early = async (p) => { missing = part(2); await p.goto(url, { waitUntil: 'commit' }); await p.waitForTimeout(6000); missing = null; };
const CASES = {
  'nothing is lost': [() => {}, 0],
  'one part is lost once': [lose(part(3), 1, gone), 0],
  'the first part is lost twice': [lose(part(1), 2, gone), 0],
  'the last part comes only in half': [lose(part(6), 1, half), 0],
  'every part is lost once': [lose(/\/part\d\.js/, 1, gone), 0],
  'the door is shut for 11 s': [(p) => { T0.at = 0; return p.route(/\.js/, (r) => { T0.at ||= Date.now(); return Date.now() - T0.at < 11000 ? shut(r) : r.continue(); }); }, 0],
  'a body is lost four times': [lose(/wolf_mesh\.js/, 4, gone), 0],
  'the first part comes last': [(p) => p.route(part(1), async (r) => { await new Promise((go) => setTimeout(go, 3000)); return r.continue(); }), 0],
  'he came while the release was on its way': [early, 0],
  'an ad blocker holds back the counter of visitors': [(p) => p.route(/cloudflareinsights/, (r) => r.abort('blockedbyclient')), 0],
  'a part never comes': [(p) => p.route(part(4), gone), 2],
};

const { b: browser, card, stop } = await start();
console.log(card);
let bad = 0;
const names = Object.keys(CASES).filter((n) => !only.length || only.some((o) => n.includes(o)));
for (const name of names) {
  const [rule, reloads] = CASES[name];
  const c = await browser.newContext({ viewport: { width: 844, height: 390 } }), p = await c.newPage();
  const errors = [], asked = []; let pages = 0;
  p.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  p.on('request', (r) => { if (r.isNavigationRequest()) pages++; else if (/part|_mesh/.test(r.url())) asked.push(r.url().split('/').pop()); });
  await rule(p); pages = 0;
  const t = Date.now();
  await p.goto(url, { waitUntil: 'commit' });
  const say = () => p.evaluate(() => ({ menu: !document.getElementById('menu').hidden && document.getElementById('menu').getClientRects().length > 0, whole: window.WW && WW.load ? WW.load.whole() : 0, why: document.getElementById('loadfail').hidden ? '' : document.getElementById('loadwhy').textContent })).catch(() => ({}));
  let q = {}, ok = false, menu = 0;
  while (Date.now() - t < (reloads ? 80000 : 45000)) {
    q = await say(); if (q.menu && !menu) menu = Date.now() - t;
    if (reloads ? /part4\.js/.test(q.why) : q.whole > 0.999) { ok = true; break; }
    if (!reloads && q.why) break;
    await p.waitForTimeout(100);
  }
  if (/half/.test(name)) errors.splice(0, errors.length, ...errors.filter((e) => !/SyntaxError/.test(e))); // half a script is no script
  ok = ok && !errors.length && (reloads ? pages === 1 + reloads : pages === 1);
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'BAD ', name, `menu ${menu} ms, end ${Date.now() - t} ms, pages ${pages}, asked again ${asked.filter((a) => a.includes('again')).length}`, ok ? '' : JSON.stringify({ q, errors }));
  await c.close();
}
await stop(); server.close();
console.log(bad ? `${bad} FAILED` : 'all well');
process.exit(bad ? 1 : 0);
