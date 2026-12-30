/* The look of the game and its one switch, ?look=old, which takes it away. No card is needed: a stand-in for WebGL writes down what it is given. Each case runs in a process of its own, because the switch is read once, when the files are loaded. */
const test = require('node:test'), assert = require('node:assert'), { execFileSync } = require('node:child_process');

/* Loads the drawing with this address, draws two pictures by night and tells what the browser was given. float: may the card draw into light without a ceiling? */
function inside(search, float) {
  globalThis.window = globalThis; globalThis.location = { search }; for (const f of ['config', 'geo', 'street_look', 'gfx', 'mood']) require('../js/' + f + '.js');
  const src = new Map(), made = [], listen = {}, asked = [], bound = new Set(), says = { made, asked }; let options = null, out = null, last = null, now = null, screen = 0; const { WW } = globalThis;
  const gl = new Proxy({}, { get(o, k) {
    if (/^[A-Z_0-9]+$/.test(String(k))) return k; if (k === 'createShader') return (t) => ({ t }); if (k === 'createProgram') return () => { const p = []; made.push(p); return p; };
    if (k === 'shaderSource') return (s, t) => { src.set(s, t); }; if (k === 'attachShader') return (p, s) => { p.push(src.get(s)); }; if (k === 'useProgram') return (p) => { now = p; };
    if (k === 'getProgramParameter') return (p, q) => (q === 'LINK_STATUS' ? true : 0); if (k === 'getParameter') return () => 4; if (k === 'getInternalformatParameter') return () => [4]; if (k === 'isContextLost') return () => false;
    if (k === 'getExtension') return (n) => { asked.push(n); return n === 'EXT_color_buffer_float' && float ? {} : null; }; if (k === 'bindFramebuffer') return (t, f) => { out = f; bound.add(f); }; if (/^draw(Arrays|Elements)/.test(k)) return () => { if (out === null) { screen++; last = now[1]; } };
    return () => ({});
  } });
  const G = WW.makeGfx({ width: 144, height: 90, getContext: (n, o) => { options = o; return gl; }, addEventListener: (k, f) => { listen[k] = f; } });
  let s = { mode: 'night', time: 10, player: { x: 8400, y: 6000, z: 0, px: 8400, py: 6000, pz: 0, form: 'wolf', might: 0 }, people: [], guards: [], bosses: [], animals: [], strays: [], night: { t: 150, length: 420, weather: { kind: 'rain', k: 0.6, wet: 1, flash: 0 } } };
  const paint = () => { let L; for (let i = 0; i < 40; i++) { s.time += 0.1; L = WW.moodOf(s); } L.lamps = []; screen = 0; G.clear(); G.camera([8600, 110, 6000], [8400, 60, 6000], 1.1, 144, 90); G.draw(L, [8400, 0, 6000]); return { L: JSON.parse(JSON.stringify(L)), screen, last }; };
  G.setWorld([{ data: new Int8Array(72), n: 3, x: 0, y: 0, z: 0, r: 1 }]); G.setQuality('mid'); says.first = paint(); says.memory = G.memory(); says.many = made.length; says.askedFirst = asked.length;
  listen.webglcontextlost({ preventDefault() {} }); listen.webglcontextrestored(); says.askedAgain = asked.slice(says.askedFirst); says.second = paint(); says.options = options; says.look = !!WW.look; says.on = !!(WW.look && WW.look.on);
  G.setQuality('low'); says.low = paint(); says.memoryLow = G.memory(); s = Object.assign({}, s, { mode: 'day', night: undefined }); says.day = paint(); return says;
}
if (process.argv[2] === 'inside') { process.stdout.write(JSON.stringify(inside(process.argv[3], process.argv[4] === 'float'))); return; }
const run = (search, float) => JSON.parse(execFileSync(process.execPath, [__filename, 'inside', search, float ? 'float' : ''], { maxBuffer: 1 << 28 }));
const old = run('?look=old', true), look = run('', true), poor = run('', false);

test('by day the dark is deepest right under a foot, by night and in the old look it is the one soft spot it was', () => {
  const night = look.first.L.feet, day = look.day.L.feet; assert.equal(night.length, 1); assert.equal(old.first.L.feet.length, 1); assert.equal(old.day.L.feet.length, 1); assert.deepEqual(night[0], old.first.L.feet[0]);
  assert.equal(day.length, 2); assert.ok(day[1].r < day[0].r * 0.6 && day[1].k > 0.3, 'a small dark one inside the wide one'); assert.equal(day[1].x, day[0].x);
});
test('a lamp lights walls and air at night as always, and nothing by day', () => {
  require('../js/config.js'); require('../js/geo.js'); require('../js/street_look.js'); const { burns } = globalThis.WW.look; for (const night of [0.7, 1]) assert.equal(burns(night), 1, 'the approved night'); for (const day of [0, 0.14, 0.16, 0.4]) assert.equal(burns(day), 0); assert.ok(burns(0.55) > 0.3 && burns(0.55) < 0.7, 'it comes with the dusk');
});
test('switched off there is nothing of it: no program, no target, no other light, and the browser smooths the edges as before', () => {
  assert.equal(old.look, false); assert.equal(old.options.antialias, true); assert.equal(old.memory.targets, undefined); assert.ok(!old.asked.includes('EXT_color_buffer_float'), 'it asks for nothing new');
  for (const [v, f] of old.made) assert.ok(!/#define LOOK|uniform Night/.test(v + f), 'a program of the new look'); assert.equal(old.first.L.look, undefined);
  for (const q of ['?look=new', '?quality=mid']) { const r = run(q, true); assert.equal(r.on, true, 'an old link and any other word change nothing: ' + q); assert.deepEqual(r.first.L, look.first.L); }
});

test('every picture ends in one pass to the screen, which hands the depth on to what the hunt paints over it', () => {
  assert.equal(look.on, true); assert.equal(look.options.antialias, false, 'the scene has edges of its own to smooth'); for (const p of [look.first, look.second, look.low, look.day]) { assert.equal(p.screen, 1); assert.ok(p.last.includes('gl_FragDepth')); }
});

test('no first half of a program of the new look reads a shadow map or the map of dark corners', () => {
  assert.ok(look.many > old.many); for (const [v, f] of look.made) { assert.ok(v && f); assert.ok(!/uniform\s+(\w+\s+)?sampler\w*Shadow|uDim/.test(v)); assert.ok(!/undefined|NaN/.test(v + f), 'a piece of text is missing'); }
});

test('after a lost picture everything is built again, and the browser is asked again for bright targets, or all stays black', () => {
  assert.ok(look.made.length >= look.many * 2 - 2); assert.ok(look.askedAgain.includes('EXT_color_buffer_float')); assert.equal(look.second.screen, 1);
});

test('the night is darker and wet', () => {
  assert.ok(look.first.L.sky[2] < old.first.L.sky[2]); assert.ok(look.first.L.wet > 0.6); assert.ok(look.first.L.look > 0.99); assert.equal(look.day.L.look, 0); assert.ok(look.first.L.cover[0] <= 1, 'the closed sky of the day has no business by night');
});

test('the day lies under a closed grey sky: a pale sun, light from all of the sky, nothing orange; the old look keeps its own', () => {
  const D = look.day.L, warm = (c) => c[0] / c[2]; assert.equal(D.cover[0], 2); assert.equal(old.day.L.cover[0], 0); assert.ok(D.sunC[0] < old.day.L.sunC[0] / 2); assert.ok(D.sky[1] > old.day.L.sky[1] * 2);
  assert.ok(warm(D.sunC) < 1.25, 'sun ' + warm(D.sunC)); for (const k of ['sky', 'fog', 'cloud']) assert.ok(warm(D[k]) < 0.95 && warm(D[k]) > 0.7, k + ' is grey with a little blue in it: ' + warm(D[k]));
});

test('the lowest quality has no mirror and needs far less room', () => { assert.ok(look.memoryLow.targets < look.memory.targets); });

test('a card that cannot draw into bright targets gets the game as it was', () => {
  assert.equal(poor.on, false); assert.equal(poor.memory.targets, undefined); for (const [v, f] of poor.made) assert.ok(!/#define LOOK/.test(v + f)); assert.deepEqual(poor.first.L.sky, old.first.L.sky);
});

test('every street inside the walls is paved, and the wood, the bridge and the village keep their ground', () => {
  const { WW } = require('./crowd.sim.js'), l = WW.geo.world.streets.edges, was = globalThis.location; globalThis.window = globalThis; globalThis.location = { search: '' }; require('../js/street_look.js'); globalThis.location = was;
  const { BARE } = WW.look; for (const n of BARE) assert.ok(l.some((e) => e.name === n), 'there is no ' + n + ' any more'); const bare = l.filter((e) => e.village || BARE.includes(e.name)), rest = l.filter((e) => !bare.includes(e)); assert.ok(new Set(rest.map((e) => e.name)).size >= 25);
  const N = WW.geo.world.streets.nodes; for (const e of rest) for (const k of [e.a, e.b]) assert.ok(N[k].x > 5900 && N[k].y < 10700, e.name + ' lies outside');
});
