/* The drawing programs, as they are handed to the browser. No card is needed: a stand-in for WebGL writes down what it is given. */
const test = require('node:test'), assert = require('node:assert');
globalThis.window = globalThis; require('../js/config.js'); require('../js/geo.js'); require('../js/gfx.js'); require('../js/mood.js');

/* Every program the game builds: [first half, second half]. ran: which of them filled a whole picture, in order. drew: which of them drew fixed things. ready: is the browser done with a program? */
function programs(quality, ready) {
  const src = new Map(), made = [], listen = {}, ran = [], drew = []; let now = null; const gl = new Proxy({}, { get(o, k) {
    if (k in o) return o[k]; if (/^[A-Z_0-9]+$/.test(String(k))) return k;
    if (k === 'createShader') return (t) => ({ t }); if (k === 'createProgram') return () => { const p = []; made.push(p); return p; };
    if (k === 'shaderSource') return (s, t) => { src.set(s, t); }; if (k === 'attachShader') return (p, s) => { p.push(src.get(s)); };
    if (k === 'useProgram') return (p) => { now = p; }; if (k === 'drawArrays') return () => { ran.push(now[1]); }; if (k === 'drawElements') return () => { drew.push(now[1]); };
    if (k === 'getProgramParameter') return (p, q) => (q === 'LINK_STATUS' ? true : q === 'DONE' ? ready() : 0); if (k === 'getParameter') return () => ''; if (k === 'getExtension') return (n) => (ready && n === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: 'DONE' } : null); if (k === 'isContextLost') return () => false;
    return () => ({});
  } });
  const G = WW.makeGfx({ width: 10, height: 10, getContext: () => gl, addEventListener: (k, f) => { listen[k] = f; } }); if (quality) G.setQuality(quality); return { made, G, listen, ran, drew };
}

test('no first half of a program reads a shadow map: Windows browsers cannot build one, and the whole picture turns white', () => {
  for (const q of ['low', 'mid', 'high']) { const { made } = programs(q); assert.ok(made.length >= 14, q + ': ' + made.length + ' programs'); for (const [v, f] of made) { assert.ok(v && f, 'two halves'); assert.ok(!/uniform\s+(\w+\s+)?sampler\w*Shadow/.test(v), 'reads a shadow map:\n' + v.slice(-700)); } }
});

test('when the browser loses the picture the game is told, and told again when it is back', () => {
  const { G, listen, made } = programs(), said = []; G.onLost = () => said.push('lost'); G.onBack = () => said.push('back'); let kept = false; const n = made.length;
  listen.webglcontextlost({ preventDefault: () => { kept = true; } }); assert.ok(kept, 'or the browser never brings it back'); assert.deepEqual(said, ['lost']); listen.webglcontextrestored(); assert.deepEqual(said, ['lost', 'back']); assert.ok(made.length > n, 'everything is built again');
});

test('the map of dark corners is read in second halves only, by everything that has a surface', () => {
  for (const q of ['low', 'mid', 'high']) { const { made } = programs(q), read = made.filter(([, f]) => f.includes('uDim')); for (const [v] of made) assert.ok(!v.includes('uDim'), 'a first half reads it'); assert.ok(read.length >= 6, q + ': near and far ground, melting trees, bodies, boxes: ' + read.length); assert.ok(read.some(([, f]) => f.includes('#define PLAIN')), q + ': the far one too, or there is an edge where it takes over'); }
});

test('the far drawing reads the wide shadow map wherever that still reaches, or shadows end in a straight line that jumps as you run', () => {
  for (const q of ['low', 'mid', 'high']) { const far = programs(q).made.map(([, f]) => f).filter((f) => f.includes('#define PLAIN')); assert.equal(far.length, 1); assert.ok(/uniform sampler2DShadow uShadowFar/.test(far[0]) && /#ifdef PLAIN[^#]*textureLod\(uShadowFar/.test(far[0]), q); }
});

test('the wide shadow map knows the real shapes round you and plain boxes only far off, or half the market stalls stand there without a shadow', () => {
  const tri = (n, x) => { const f = new Float32Array(n * 18), b = new Int8Array(f.buffer); for (let i = 0; i < n * 3; i++) { f.set([x + [0, 90, 0][i % 3], 0, [0, 0, 90][i % 3]], i * 6); b[i * 24 + 13] = 127; b[i * 24 + 15] = 1; } return b; };
  const shadows = (x) => { const { G } = programs('mid'); G.setWorld([{ data: tri(1, x), n: 3, far: { data: tri(5, x), n: 15 } }]); G.clear(); G.camera([0, 60, 200], [0, 0, 0], 1, 100, 60); G.draw(copy(WW.moodOf(state('day'))), [0, 0, 0]); return G.counts.shadow; };
  assert.ok(shadows(900) < 3, 'its real shape: ' + shadows(900)); assert.equal(shadows(2300), 5, 'its plain boxes');
});

test('every quality darkens the foot of walls, or the picture gets paler when the game turns it down', () => {
  const f = programs('low').made.map(([, t]) => t).find((t) => t.includes('dirt at the foot of walls')), to = f.slice(f.indexOf('vec4 x = texture(uTex, vec3(vT'), f.indexOf('dirt at the foot of walls')); assert.equal(to.match(/#if/g).length, to.match(/#endif/g).length, 'it depends on the quality');
});

test('the map of dark corners is made once when the world comes, and again when the browser had lost the picture', () => {
  const { G, listen, ran } = programs(), made = () => ran.filter((f) => /uniform sampler2D uPic; uniform vec2 uBox/.test(f)).length, evened = () => ran.filter((f) => f.includes('ivec2 p = ivec2(gl_FragCoord.xy), top')).length, list = [{ data: new Int8Array(72), n: 3, x: 0, y: 0, z: 0, r: 1 }];
  assert.equal(made(), 0, 'nothing to look at yet'); G.setWorld(list); assert.equal(made(), 1); assert.equal(evened(), 1, 'and smoothed, or narrow alleys get stripes'); G.setQuality('low'); G.setQuality('high'); assert.equal(made(), 1, 'another quality keeps it');
  listen.webglcontextlost({ preventDefault() {} }); listen.webglcontextrestored(); assert.equal(made(), 2); assert.equal(evened(), 2);
});

// ---- The light (js/mood.js) ------------------------------------------------------------
const state = (mode, more) => Object.assign({ mode, time: 10, player: { x: 8000, y: 6000, z: 0, px: 8000, py: 6000, pz: 0, form: 'man', might: 0 }, people: [], guards: [], bosses: [], animals: [], strays: [], night: mode === 'night' ? { t: 150, length: 420, weather: { kind: 'fog', k: 0, flash: 0 } } : undefined }, more), copy = (o) => JSON.parse(JSON.stringify(o));
/* Seconds go by, a tenth at a time. */
const pass = (s, seconds, each) => { let L; for (let i = 0; i < Math.round(seconds * 10); i++) { s.time += 0.1; L = WW.moodOf(s); if (each) each(L); } return L; };

test('every hour of the day says the same things about the light, or a change from one to the next gives nonsense', () => {
  const all = Object.entries(WW.MOOD), keys = Object.keys(WW.MOOD.day).sort(); for (const [name, m] of all) { assert.deepEqual(Object.keys(m).sort(), keys, name); for (const k of keys) { assert.equal(m[k].length, WW.MOOD.day[k].length, name + ' ' + k); for (const v of m[k]) assert.ok(Number.isFinite(v), name + ' ' + k); } }
});

test('by day the sun stands at about 42 degrees, is warm, and is far stronger than the cool light of the sky: shade is dark', () => {
  const L = WW.moodOf(state('day')), up = Math.asin(L.sun[1]) * 180 / Math.PI, sum = (c) => c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15; assert.ok(up > 40 && up < 45, 'at ' + up.toFixed(1)); assert.ok(L.sunC[0] > L.sunC[2] * 1.4, 'warm'); assert.ok(L.sky[2] > L.sky[0] * 1.6, 'cool');
  const ratio = (sum(L.sunC) * L.sun[1] + sum(L.sky)) / sum(L.sky); assert.ok(ratio > 5.5, 'ground in the sun against ground in the shade, ' + ratio.toFixed(1) + ' to 1'); assert.equal(L.dark[0], 1);
});

test('plain rain has no lightning and only a thin veil; a storm has both', () => {
  const at = (kind, flash) => { const s = state('night'); WW.moodOf(state('day')); s.night.weather = { kind, k: kind ? 1 : 0, wet: 0, flash }; return copy(pass(s, 12)); }, dry = at('', 0), rain = at('rain', 0), bolt = at('rain', 1), storm = at('storm', 0), flash = at('storm', 1), fog = at('fog', 0);
  assert.deepEqual(bolt.sky, rain.sky); assert.deepEqual(bolt.fog, rain.fog); assert.ok(flash.sky[0] > storm.sky[0] + 0.5, 'a storm does flash');
  assert.ok(rain.fogD[0] > dry.fogD[0] && rain.fogD[0] < storm.fogD[0] * 0.5 && storm.fogD[0] < fog.fogD[0], 'how thick the air is'); assert.ok(rain.sunC[1] > dry.sunC[1] * 0.6 && rain.sunC[1] > storm.sunC[1] * 1.4, 'the moon is still there'); assert.equal(rain.rain, 1); assert.equal(fog.rain, 0);
});

test('the ground is as wet as the rules say, and never from one moment to the next', () => {
  WW.moodOf(state('day')); const s = state('night'); pass(s, 4); s.night.weather = { kind: 'rain', k: 1, wet: 0.8, flash: 0 }; let was = WW.moodOf(s).wet, most = 0; assert.ok(was < 0.05); const see = (L) => { most = Math.max(most, Math.abs(L.wet - was)); was = L.wet; };
  assert.ok(Math.abs(pass(s, 8, see).wet - 0.8) < 1e-6); s.night.weather.k = 0; s.night.weather.wet = 0.5; const L = pass(s, 8, see); assert.ok(Math.abs(L.wet - 0.5) < 1e-6, 'wet stones after the rain'); assert.equal(L.rain, 0, 'but no drops'); s.night.weather.wet = 0; assert.equal(pass(s, 8, see).wet, 0); assert.ok(most < 0.05, 'in a tenth of a second at most ' + most);
  s.night.weather = { kind: 'storm', k: 1, flash: 0 }; assert.equal(pass(s, 8).wet, 1, 'where the rules say nothing, rain makes it wet');
});

test('only wet ground is drawn with the programs for rain: nobody waits for them, they are tried out before the first drop, and dry ground never pays for them', () => {
  let done = false; const { G, drew, listen } = programs('mid', () => done), L = copy(WW.moodOf(state('day'))), wet = (w, r, n) => { L.wet = w; L.rain = r; const l = []; for (let i = 0; i < (n || 1); i++) { drew.length = 0; G.clear(); G.camera([0, 60, 200], [0, 0, 0], 1, 100, 60); G.draw(L, [0, 0, 0]); const f = drew.filter((t) => t.includes('uDim')); assert.equal(f.length, 1, 'the one square is drawn once'); l.push(f[0].includes('#define WET')); } return l; };
  G.setWorld([{ data: new Int8Array(72), n: 3, x: 0, y: 0, z: 0, r: 50 }]); assert.deepEqual(wet(0, 0, 3), [false, false, false], 'not ready: drawn dry, not waited for'); assert.deepEqual(wet(0.5, 1), [false]); done = true;
  const first = wet(0, 0, 6); assert.ok(first[0], 'tried out while it is dry'); assert.deepEqual(first.slice(3), [false, false, false], 'and then left alone'); assert.deepEqual(wet(0, 0.1), [true], 'the first drops'); assert.deepEqual(wet(0.3, 0), [true], 'still wet after the rain'); assert.deepEqual(wet(0, 0), [false]);
  wet(0.3, 1); done = false; G.setQuality('low'); assert.deepEqual(wet(0.3, 1), [true], 'another quality in the middle of the rain keeps the ground wet'); listen.webglcontextlost({ preventDefault() {} }); listen.webglcontextrestored(); assert.deepEqual(wet(0.3, 1), [true], 'and so does a lost picture');
});

test('a dark spot lies under everybody near, moves with them between two steps, and fades far away', () => {
  const at = (x, more) => Object.assign({ x: 8000 + x, y: 6000, z: 0, px: 8000 + x - 4, py: 6000, pz: 0, r: 12, mode: 'walk' }, more), spots = (l, a) => copy(WW.moodOf(state('day', { people: l }), a).feet).slice(1); // the first is your own
  const [q] = spots([at(100)], 0.5); assert.equal(q.x, 8098); assert.ok(q.r > 20 && q.k > 0.4); assert.equal(spots([at(100)])[0].x, 8100); assert.equal(spots([at(100, { mode: 'gone' }), at(100, { mode: 'in' }), at(100, { sunk: 1 }), at(2000)]).length, 0); assert.ok(spots([at(990)])[0].k < 0.02, 'nearly gone before it is left out');
});

test('the spot stays on the floor and pales as somebody is lifted, thrown or takes wing, and never goes from one moment to the next', () => {
  const geo = WW.geo; geo.use({ W: 12000, H: 12000, parts: [geo.part({ kind: 'box', x: 8000, y: 6000, hw: 100, hd: 100, base: 0, top: 200 })], ground: () => 0, water: () => null });
  const spot = (x, z, more) => copy(WW.moodOf(state('day', { people: [Object.assign({ x, y: 6000, z, px: x, py: 6000, pz: z, r: 12, mode: 'down' }, more)] })).feet)[1], flat = spot(8300, 0).k;
  assert.equal(spot(8300, 0, { held: 1, dragged: 1 }).k, flat, 'dragged along the ground he keeps his'); let last = flat; for (let z = 5; z <= 80; z += 5) { const q = spot(8300, z, { held: 1 }), k = q ? q.k : 0; if (q) assert.equal(q.z, 0, 'it lies on the ground, not at his feet'); assert.ok(k <= last && last - k < 0.05, z + ' up: ' + last + ' to ' + k); last = k; } assert.equal(last, 0, 'too high for one');
  for (const mode of ['fly', 'up', 'land', 'idle']) assert.equal(spot(8300, 0, { mode }).z, 0, mode); assert.equal(spot(8000, 200).z, 200, 'on a roof it lies on the roof'); assert.equal(spot(8000, 230).z, 200, 'and a leap from there is over the roof');
});

test('your own spot is as wide as you are: the man, the wolf, no wider for the strongest wolf, and smoothly from one to the other', () => {
  const mine = (more) => { const s = state('day'); Object.assign(s.player, more); return copy(WW.moodOf(s).feet)[0]; }, man = mine(), wolf = mine({ form: 'wolf' }), strong = mine({ form: 'wolf', might: WW.CONFIG.wolf.hp.length - 1 });
  assert.ok(wolf.r > man.r * 1.4, [man.r, wolf.r].join(' ')); assert.deepEqual(strong, wolf); let last = man.r; for (let k = 0; k <= 1.001; k += 0.05) { const r = mine({ state: 'change', form: 'wolf', change: k }).r; assert.ok(Math.abs(r - last) < 1.5, k + ': ' + last + ' to ' + r); last = r; }
  assert.equal(mine({ form: 'wolf', x: 8300, px: 8300, z: 90, pz: 90 }), undefined, 'none in the middle of a high leap');
});

// ---- The light in the houses ----------------------------------------------------------
/* One house with a hearth and two doors, and you stand in it or out of it. */
const house = (x) => ({ id: 'r' + x, x, y: 6000, a: 0, hw: 100, hd: 80, floor: 0, ceil: 114, doors: [{ x, y: 6080, a: Math.PI / 2, w: 60, open: true }, { x, y: 5920, a: -Math.PI / 2, w: 56, open: true }], lamps: [{ x: x - 60, y: 6000, z: 30, r: 260 }, { x: x + 60, y: 6000, z: 50, r: 120 }] });
const houses = (l) => WW.geo.use({ W: 12000, H: 12000, parts: [], rooms: l, ground: () => 0, water: () => null });
const bright = (c) => c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15;

test('the houses round you have their own light: the day or the moon at the doors, hearth and candles, and a light out of the door at night only', () => {
  houses([house(8000), house(8600), house(9000), house(9300), house(11800)]);
  const day = copy(WW.moodOf(state('day'))), night = copy(pass(state('night'), 8));
  for (const L of [day, night]) { assert.deepEqual(L.rooms.map((r) => r.id), ['r8000', 'r8600', 'r9000'], 'the three nearest'); assert.equal(L.rooms[0].doors.length, 2); assert.equal(L.rooms[0].lamps.length, 2); }
  assert.ok(bright(day.open) > bright(night.open) * 3 && bright(night.open) > 0, 'the day comes in, at night only the moon');
  assert.ok(bright(night.rooms[0].lamps[0].c) > bright(day.rooms[0].lamps[0].c) * 1.5 && bright(day.rooms[0].lamps[0].c) > 0.2, 'the hearth burns by day too, and counts for more at night');
  assert.ok(bright(night.rooms[0].spill) > 0.3 && bright(day.rooms[0].spill) === 0, 'out of the door');
  WW.geo.use({ W: 12000, H: 12000, parts: [], ground: () => 0, water: () => null }); assert.equal(WW.moodOf(state('day')).rooms.length, 0, 'no houses, nothing to do');
});

test('hearth and candles flicker slowly and only a little', () => {
  houses([house(8000)]); const s = state('night'); pass(s, 8); let low = 9, high = 0, last = null, step = 0;
  for (let i = 0; i < 600; i++) { s.time += 1 / 60; const v = bright(WW.moodOf(s).rooms[0].lamps[0].c); low = Math.min(low, v); high = Math.max(high, v); if (last !== null) step = Math.max(step, Math.abs(v - last)); last = v; }
  assert.ok(high > low * 1.02 && high < low * 1.25, low + ' to ' + high); assert.ok(step < high * 0.01, 'from one picture to the next ' + step);
});

test('the eye gets used to the dark of a house in about a second, and to the light again outside; outside the picture is as it was', () => {
  houses([house(8000)]); const s = state('day'); assert.equal(pass(s, 3).exposure, 1); s.player.room = 'r8000';
  const soon = pass(s, 0.3).exposure, done = pass(s, 1).exposure; assert.ok(soon > 1 && soon < done - 0.2, soon + ' then ' + done); assert.ok(done > 1.4 && done < 1.9, 'by day ' + done); assert.equal(pass(s, 2).exposure, done);
  s.player.room = null; const back = pass(s, 0.3).exposure; assert.ok(back > 1 && back < done, String(back)); assert.equal(pass(s, 1).exposure, 1);
});

test('the drawing programs know the rooms, and what is handed to them is as long as they expect', () => {
  const { made } = programs('mid'), all = made.map((p) => p.join('\n')); assert.ok(all.filter((t) => t.includes('findRoom(vP)')).length >= 3, 'fixed things and figures');
  const block = all.find((t) => t.includes('uniform Frame')).match(/uniform Frame \{([^}]*)\}/)[1]; let floats = 0;
  for (const [, type, names] of block.matchAll(/\s*(mat4|vec4) ([^;]+);/g)) for (const name of names.split(',')) floats += (type === 'mat4' ? 16 : 4) * Number((name.match(/\[(\d+)\]/) || [0, 1])[1]);
  assert.equal(floats, 440);
});
