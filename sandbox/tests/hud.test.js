/* What is on the screen while he plays (js/hud.js) and on the pause page (js/pause.js): when a bar comes and goes, that hunger speaks once, that only true things are said, and that no key stands there but where one key matters. Without a browser: the drawing itself is looked at in pictures. */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
globalThis.window = globalThis; /* view.js wants one, and a way to read a colour */ if (!globalThis.WW) globalThis.WW = {}; if (!WW.hex) WW.hex = () => [0.5, 0.5, 0.5]; for (const f of ['config', 'geo', 'city', 'sim', 'night', 'body', 'fight', 'wary', 'moves', 'crowd', 'guards', 'boss', 'animals', 'tempt', 'wood', 'instincts', 'story', 'lead', 'forge', 'hud', 'pause', 'view']) require('../js/' + f + '.js');
const { sim, geo } = WW; if (!geo.world || !geo.world.houses) WW.buildWorld(7);
const DT = 1 / 60, K = { attack: 'LMB', use: 'E' }, read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
/* A quiet night: nobody about, only what the test puts there. */
const quiet = (o) => { const s = sim.newGame(5, Object.assign({ mode: 'night', form: 'wolf' }, o)); s.guards = []; s.bosses = []; s.animals = []; s.strays = []; s.carts = []; s.people = []; s.player.hunger = 20; return s; };
/* The signs with the bars that belong to them, as makeHud runs them. go(secs, f) steps the picture and not the game. */
function screen(s) { const signs = WW.makeSigns(), bars = WW.makeBars(), H = { signs, st: null, go(secs, f) { for (let i = 0; i < secs * 60; i++) { if (f) f(i); H.st = signs.step(s, DT, bars(s, DT, false), { K, thumb: false, inset: [0, 0, 0, 0], bare: false, map: null, place: null }); } return H.st; } }; return H; }

test('a bar comes when it matters and goes again, and walking about unseen shows none', () => {
  const s = quiet(), p = s.player, H = screen(s); let st = H.go(9); assert.deepEqual([st.M.hp, st.M.br, st.belly.a, st.moon, st.boss, st.choice, st.prompt, st.scent, st.inst], [0, 0, 0, 0, null, null, null, null, null]);
  p.stamina = 40; st = H.go(0.5); assert.deepEqual([st.M.hp, st.M.br], [0, 1], 'only his breath'); p.stamina = 100; st = H.go(1); assert.equal(st.M.br, 1, 'it stays a moment'); st = H.go(2); assert.equal(st.M.br, 0);
  p.hp *= 0.9; st = H.go(0.5); assert.equal(st.M.hp, 1); assert.ok(st.was.hp > p.hp / WW.maxHp(p) + 0.05, 'the pale end shows what was there'); st = H.go(2); assert.ok(Math.abs(st.was.hp - p.hp / WW.maxHp(p)) < 0.01, 'and follows'); st = H.go(4); assert.equal(st.M.hp, 0);
  p.hp = WW.maxHp(p) * 0.4; st = H.go(12); assert.equal(st.M.hp, 1, 'badly hurt it does not go');
});
test('hunger speaks once when it gets worse, and is then only a picture', () => {
  const s = quiet(), p = s.player, H = screen(s); H.go(9); let said = 0, was = 0; const count = () => { const v = H.st && H.st.belly.say > 0; if (v && !was) said++; was = v; };
  p.hunger = 60; s.player.starve = 0; for (let i = 0; i < 60; i++) { sim.step(s, {}); for (const f of s.fx) H.signs.hear(f, s); H.go(DT, count); } assert.equal(H.st.belly.name, 'Hungry'); assert.ok(H.st.belly.say > 0.9 && H.st.belly.a > 0.9);
  H.go(20, count); assert.equal(said, 1, 'once'); assert.deepEqual([H.st.belly.say, H.st.belly.a], [0, 0], 'then nothing'); H.go(60, count); assert.equal(said, 1, 'and not again');
  p.hunger = 100; p.starve = 0.5; for (let i = 0; i < 10; i++) { sim.step(s, {}); for (const f of s.fx) H.signs.hear(f, s); H.go(DT, count); } H.go(1, count); assert.equal(H.st.belly.name, 'Starving'); assert.equal(said, 2); H.go(20, count); assert.equal(H.st.belly.say, 0); assert.equal(H.st.belly.a, 1, 'starving the picture stays'); assert.ok(H.st.starve);
});
test('the moon shows itself at the start and at every full minute, and stays from the warning on', () => {
  const s = quiet(), H = screen(s); assert.ok(H.go(2).moon > 0.9); assert.equal(H.go(10).moon, 0); s.night.t = Math.ceil(s.night.t / 60 + 1) * 60 + 0.1; assert.ok(H.go(1).moon > 0.9); assert.equal(H.go(8).moon, 0);
  s.night.t = s.night.length - WW.CONFIG.night.warn + 1; assert.ok(H.go(20).moon > 0.9 && H.st.soon);
});
test('the bar of a great one is there while he fights and falls to nothing when he does', () => {
  const s = quiet(), H = screen(s), b = sim.newGame(5, { form: 'wolf' }).bosses[0]; s.bosses = [b]; assert.equal(H.go(9).boss, null); b.mode = 'fight'; assert.equal(H.go(1).boss.name, b.name); b.hp = 0; b.mode = 'dead'; assert.equal(H.go(0.2).boss.hp, 0); assert.equal(H.go(4).boss, null);
});
test('whoever is in his jaws: three things to do with one of the town, two with a guard, and the line says how long he can be held', () => {
  const s = quiet(), p = s.player, all = sim.newGame(5, { form: 'wolf' }), o = all.people.find((q) => !q.wild && q.look !== 'child'), g = all.guards.find((q) => q.kind === 'bill'), H = screen(s);
  s.people = [o]; p.hold = { id: o.id, t: 0, arms: 4, kicks: 1 }; let c = H.go(0.5).choice; assert.equal(c.list.length, 3); assert.deepEqual(c.list.map((l) => l[0]), ['Still', K.attack, K.use]); assert.equal(c.left, 0.75); assert.equal(c.i, -1);
  s.lead = { id: o.id, state: 'out', mark: 'clerk' }; assert.match(H.go(0.1).choice.list[0][1], /talk$/); s.lead = null; p.pin = { id: o.id }; assert.equal(H.go(0.1).choice.i, 0); p.pin = null;
  p.hold = null; assert.equal(H.go(1).choice, null); g.un = g.held = 1; s.guards = [g]; p.hold = { id: g.id, t: 1.6 }; c = H.go(0.5).choice; assert.deepEqual(c.list.map((l) => l[0]), [K.attack, K.use]); assert.ok(Math.abs(c.left - 0.5) < 0.01, 'half of the time he can be held');
  p.hold.bit = 1; assert.equal(H.go(1).choice, null, 'he has chosen');
});
test('a guard tears himself loose exactly when the line on the screen is empty, whether he saw the wolf come or not', () => {
  for (const [un, from, to] of [[1, 180, 200], [0, 30, 60]]) {
    const s = quiet(), p = s.player, all = sim.newGame(5, { form: 'wolf' }), g = all.guards.find((q) => q.kind === 'bill'), H = screen(s); s.guards = [g]; Object.assign(g, { x: p.x + 30, y: p.y, z: p.z, mode: 'down', t: 0, path: null, stagger: 0.3, held: 1, un }); p.hold = { id: g.id, t: 0 };
    let left = 1, n = 0; while (p.hold && n++ < 600) { const c = H.go(DT).choice; if (c) left = c.left; sim.step(s, {}); } assert.ok(n > from && n < to, 'he gets loose after ' + n); assert.ok(left < 0.05, 'left ' + left);
  }
});
test('in a scene of the story and in the lane neither moon nor map is there, and after the end only the end', () => {
  const s = quiet(), signs = WW.makeSigns(), o = { K, bare: true, map: () => ({}), place: null, inset: [0, 0, 0, 0] }; s.sense = Object.assign(s.sense || {}, { on: true }); let st; for (let i = 0; i < 60; i++) st = signs.step(s, DT, { health: false, breath: false }, o); assert.deepEqual([st.moon, st.map], [0, null]);
  o.bare = false; for (let i = 0; i < 60; i++) st = signs.step(s, DT, { health: true, breath: true }, o); assert.ok(st.map && st.moon > 0.9 && st.M.hp > 0.9); s.over = { why: 'dead', how: 'Killed by the watch.', t: 2 }; for (let i = 0; i < 90; i++) st = signs.step(s, DT, { health: true, breath: true }, o); assert.deepEqual([st.end.kind, st.end.sub, st.M.hp, st.M.br, st.moon], ['death', 'Killed by the watch.', 0, 0, 0]);
});
test('what to press stands on the pause page: the hunt first, and every line of it is one of the list', () => {
  const src = read('js/main.js'), press = (n) => { const m = src.match(new RegExp("\\['" + n.replace(/[^\w ]/g, '.') + "', '([^']+)'")); return m ? m[1] : ''; }, s = quiet(), l = WW.pause.keys(s, press); assert.deepEqual(l[0], ['Hunt: see who is near, their hearts and the scent they leave', 'G']); assert.equal(l.length, 17, 'all of them are found: ' + l); assert.deepEqual(l.find((k) => k[0] === 'Lock on'), ['Lock on', 'Middle mouse']);
  s.player.form = 'man'; assert.equal(WW.pause.keys(s, press).length, 7); assert.deepEqual(WW.pause.keys(s, () => ''), [], 'nothing for a finger');
});
test('the pause page says what is true, and only that', () => {
  const P = WW.pause, names = (s) => P.holds(s).map((h) => h.name), s = quiet(), p = s.player; p.hp = WW.maxHp(p); assert.deepEqual(names(s), [], 'nothing: one calm line'); assert.ok(P.WELL.length > 10);
  p.hunted = 1; assert.deepEqual(names(s), ['Hunted']); p.hunted = 0; p.tired = true; assert.deepEqual(names(s), ['Winded']); p.tired = false; p.hunger = 60; assert.deepEqual(names(s), ['Hungry']); p.hunger = 85; assert.deepEqual(names(s), ['Very hungry']); p.hunger = 100; p.starve = 0.5; assert.deepEqual(names(s), ['Starving']); p.hunger = 20; p.starve = 0;
  s.strays = [{ kind: 'dog', mode: 'idle' }, { kind: 'cat', mode: 'kin' }]; assert.deepEqual(names(s), []); s.strays[0].mode = 'kin'; assert.deepEqual(names(s), ['Dogs follow him']); s.strays = []; p.hp *= 0.4; assert.deepEqual(names(s), ['Hurt']);
  s.mode = 'day'; p.hunger = 90; p.hp = WW.maxHp(p); assert.deepEqual(names(s), [], 'hunger is of the night'); assert.equal(P.until(s), 'By day'); s.mode = 'night'; s.night.t = s.night.length - 65; assert.equal(P.until(s), '1:05 to dawn');
  s.lane = {}; assert.deepEqual(names(s), []); assert.equal(P.until(s), '');
});
test('every sign the page and the screen ask for is drawn somewhere', () => {
  const have = WW.forge.SIGNS, src = read('js/pause.js') + read('js/hud.js'); for (const q of WW.instincts.LIST) assert.ok(have[q.id], q.id); for (const m of src.matchAll(/put\('(\w+)'/g)) if (m[1] !== 'belly') assert.ok(have[m[1]], m[1]);
});
/* A canvas that draws nothing, but like a real one will have no circle with a radius below nothing. */
const blank = (w, h) => { const round = (i) => (...a) => { if (!(a[i] >= 0)) throw new RangeError('radius ' + a[i]); }, data = (W, H) => ({ data: new Uint8ClampedArray(W * H * 4) }), stops = () => ({ addColorStop() {} }), own = { measureText: (s) => ({ width: String(s).length * 8 }), createImageData: data, getImageData: (x, y, W, H) => data(W, H), createLinearGradient: stops, createPattern: stops, createRadialGradient: (...a) => { round(2)(...a); round(5)(...a); return stops(); }, arc: round(2), arcTo: round(4), ellipse: (...a) => { round(2)(...a); round(3)(...a); } }; const c = { width: w || 1, height: h || 1, getContext: () => g, toDataURL: () => '' }, g = new Proxy(own, { get: (o, k) => (k === 'canvas' ? c : k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } }); return c; };
test('every piece can be made for every phone, held upright too, and the bar of a great one stays on the screen', () => {
  const was = [globalThis.document, globalThis.Path2D], put = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true }); put('document', { createElement: () => blank() }); put('Path2D', class {});
  try {
    for (const [w, h, thumb] of [[1280, 720], [844, 390, true], [667, 375, true], [568, 320, true], [390, 844, true], [320, 568, true]]) {
      const look = WW.makeLook(blank(w, h).getContext('2d')), at = w + 'x' + h; look.size(w, h, 1); look.ahead({ max: 100, step: 0, thumb, inset: null, bosses: ['The Black Knight', 'The other'], signs: ['man', 'jaws'], choices: WW.makeSigns().lists(K), use: 'E' }); assert.doesNotThrow(() => look.warm(true), at); assert.equal(look.waits, 0);
      const s = quiet(), signs = WW.makeSigns(), b = sim.newGame(5, { mode: 'night', form: 'wolf' }).bosses[0]; s.bosses = [b]; b.mode = 'fight'; let st; for (let i = 0; i < 90; i++) st = signs.step(s, DT, { health: true, breath: true }, { K, thumb }); assert.ok(st.boss, at); look.still(st, DT); const q = look.X.log.find((e) => e.s === 'boss'); assert.ok(q && q.w >= 120 && q.x >= 0 && q.x + q.w <= w && q.y >= 0 && q.y + q.h <= h, at + ' ' + JSON.stringify(q));
    }
  } finally { put('document', was[0]); put('Path2D', was[1]); }
});
/* The whole picture (WW.makeView) over a world that is not drawn: only what is painted on the canvas over it counts. */
test('no ring closes over whoever strikes and no gold bar says how his guard stands, unless signs in a fight are on', () => {
  const any = new Proxy(function () {}, { get: (o, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? undefined : any), set: () => true, apply: () => any }), rings = [], gold = [], put = (o, k, v) => { const d = Object.getOwnPropertyDescriptor(o, k); Object.defineProperty(o, k, { value: v, configurable: true, writable: true }); return () => { if (d) Object.defineProperty(o, k, d); else delete o[k]; }; };
  const paper = (w, h) => { const c = blank(w, h), g = c.getContext('2d'), fade = g.createLinearGradient, round = g.ellipse; let at = 0; g.createLinearGradient = (...a) => Object.assign(fade(...a), { addColorStop: (k, v) => { if (v === '#e0913a' || v === '#ffb04a' || v === '#fff3cf') gold.push(v); } }); g.beginPath = () => { at = 0; }; g.ellipse = (...a) => { round(...a); at = a[2]; }; g.stroke = () => { if (at && g.strokeStyle === '#ff5a3c') rings.push(at); }; return c; };
  const L = { sky: [0, 0, 0], sunC: [0, 0, 0], sun: [0, 1, 0] }, G = Object.assign(Object.create(null), { project: () => ({ on: true, x: 640, y: 300, w: 300 }) }), card = new Proxy(G, { get: (o, k) => (k in o ? o[k] : any), set: (o, k, v) => { o[k] = v; return true; } }), look = () => { const l = WW.makeLook(paper(1280, 720).getContext('2d')); l.size(1280, 720, 1); return l; }, el = { style: { setProperty() {} }, classList: { toggle() {}, contains: () => false }, closest: () => null, getBoundingClientRect: () => ({ width: 0 }) };
  const back = [put(globalThis, 'document', { createElement: () => paper(), getElementById: () => el, querySelector: () => el, querySelectorAll: () => [], documentElement: el, body: el }), put(globalThis, 'Path2D', class {}), put(globalThis, 'getComputedStyle', () => ({})), put(WW, 'makeGfx', () => card), put(WW, 'makeFigures', () => any), put(WW, 'buildMeshes', () => null), put(WW, 'moodOf', () => L), put(WW, 'aim', { draw() {} }), ...['lanterns', 'lantern', 'boards'].map((k) => put(WW, k, () => {})), put(WW, 'makeCamera', () => ({ yaw: 0, eye: [0, 0, 0], at: [1, 0, 0], fov: 60, near: 1, kick() {}, update() {} })), put(WW, 'makeHud', () => ({ look: look(), hear() {}, update() {}, fit() {}, reset() {}, foe: 0, prey: 0 }))], was = WW.signs;
  try {
    const V = WW.makeView(paper(), paper(1280, 720)); V.resize(1280, 720, 1); const all = sim.newGame(5, { mode: 'night', form: 'wolf' }), seen = (on, who, o) => { WW.signs = on; rings.length = gold.length = 0; const s = quiet(), p = s.player; Object.assign(o, { x: p.x + 90, y: p.y, px: p.x + 90, py: p.y, z: p.z, pz: p.z }); s[who] = [o]; V.fresh(); V.hud.foe = o.id; for (let i = 0; i < 6; i++) V.draw(s, 1, DT, DT); return [rings.length > 0, gold.length > 0]; };
    const man = Object.assign(all.guards.find((o) => o.kind === 'bill'), { mode: 'attack', move: 'stab', aware: 100, full: 0.55, wind: 0.4, wear: 72 }), knight = all.bosses.find((o) => o.kind === 'knight'); WW.mod.boss.begin(all, knight, 'sweep'); knight.wind *= 0.6;
    for (const [who, o] of [['guards', man], ['bosses', knight]]) { assert.equal(seen(true, who, o)[0], true, who + ': the ring is there with signs'); assert.equal(seen(false, who, o)[0], false, who + ': and without them it is not'); }
    const open = Object.assign({}, man, { mode: 'chase', wind: 0, open: 1.2, wear: 100 }); assert.equal(seen(true, 'guards', open)[1], true, 'the gold bar'); assert.equal(seen(false, 'guards', open)[1], false, 'his body says it');
  } finally { back.reverse().forEach((f) => f()); WW.signs = was; }
});
test('no key stands on the screen but for the three choices, for dragging somebody down and for the bell', () => {
  const html = read('index.html'), at = html.indexOf('<div id="hud"'), hud = html.slice(at, html.indexOf('<section', at)); assert.ok(at > 0); assert.ok(!/<kbd/.test(hud), 'none in what stands there always'); assert.ok(!/\bchip\(/.test(read('js/view.js')), 'and none drawn over the picture');
  const s = quiet(), H = screen(s); s.tip = { key: 'E', text: 'Hold to climb', act: 'use' }; assert.equal(H.go(0.5).prompt, null); s.tip = { key: 'E', text: 'Hold to grab him', act: 'use' }; assert.deepEqual([H.go(0.5).prompt.key, H.st.prompt.word], ['E', 'Drag him down']); s.tip = null; assert.equal(H.go(1).prompt, null);
  const p = s.player, o = sim.newGame(5, { form: 'wolf' }).people.find((q) => !q.wild && q.look !== 'child'); Object.assign(o, { x: p.x + 40, y: p.y, z: p.z, mode: 'walk', held: 0 }); s.people = [o]; s.mark = o.id; assert.match(H.go(0.5).prompt.word, /^Drag h(im|er) down$/); o.x = p.x + 120; assert.equal(H.go(1).prompt, null, 'too far off'); o.x = p.x + 40; o.look = 'child'; assert.equal(H.go(1).prompt, null, 'never a child');
  assert.match(read('js/moves.js'), /\bgrab: 34,/); assert.match(read('js/hud.js'), /GRAB = 34\b/);
});
test('each lesson and each line about what helps goes for good once it has been read', () => {
  const T = WW.makeTeach({ device: 'key' }); T.again(); assert.equal(T.told('~x', 2, 6), false); assert.equal(T.told('~x', 2, 6), false); assert.equal(T.told('~x', 2, 6), true); assert.equal(T.told('~x', 0, 6), true); assert.equal(T.told('~y', 0), false); T.again(); assert.equal(T.told('~x', 0, 6), false, 'until he asks to be taught again');
});
test('when he dies there is a moment before the page with the names, and only after the first second can it be pressed away', () => {
  const P = require('./page.js')(), end = () => !P.all.end.hidden, tap = (k) => { P.press(k); P.release(k); P.frames(2); }, dies = () => { P.s.over = { why: 'dead', t: 0, how: 'Killed by the watch.' }; }; P.frames(20); tap('Enter'); P.frames(60);
  dies(); P.frames(30); tap('Enter'); assert.ok(!end(), 'whoever strikes as he falls does not press it away'); assert.ok(P.s.over); P.frames(90); assert.ok(!end(), 'two seconds'); P.frames(70); assert.ok(end(), 'by itself after three'); assert.ok(P.s.over, 'and nothing has begun anew');
  P.frames(60); tap('Enter'); P.frames(60); assert.ok(!P.s.over, 'another night'); dies(); P.frames(90); assert.ok(!end()); tap('Enter'); assert.ok(end(), 'after a second and a half any key goes on'); assert.ok(P.s.over, 'to the page and no further');
});
test('the game asks nobody else for anything: letters and pictures lie in the repository', () => {
  const css = read('index.html'); for (const m of css.matchAll(/url\(["']?([^"')]+)/g)) { assert.ok(!/^(https?:)?\/\//.test(m[1]), m[1]); if (!/^(data:|#)/.test(m[1])) assert.ok(fs.existsSync(path.join(__dirname, '..', m[1])), m[1]); } assert.ok(!/<link[^>]+https?:/.test(css) && !/<script[^>]+https?:/.test(css));
  for (const q of WW.instincts.LIST) for (const f of ['.jpg', '-s.jpg']) assert.ok(fs.existsSync(path.join(__dirname, '../art/instincts', q.id + f)), q.id + f);
});
