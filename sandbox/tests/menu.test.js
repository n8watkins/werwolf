/* The menu and the free hunt without a browser: what a free hunt gives him, and that nothing of it is kept. How the menu looks and how it is pressed: tests/menu.real.js. */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'); globalThis.window = globalThis;
for (const f of ['config', 'geo', 'city', 'sim', 'night', 'body', 'fight', 'wary', 'moves', 'crowd', 'guards', 'boss', 'animals', 'tempt', 'wood', 'names', 'instincts', 'marks', 'lead', 'story', 'evening', 'lane', 'menu']) require('../js/' + f + '.js');
const WW = globalThis.WW, { sim } = WW, I = WW.instincts, K = WW.keep, C = WW.CONFIG, RUN = 'werwolf-kept', PICK = 'werwolf-free', last = C.wolf.grow.length - 1; WW.buildWorld(7);

/* The page with the menu, and a finger on one of its buttons. */
function page(o) {
  const P = require('./page.js')(Object.assign({ menu: 1 }, o)); P.click = (panel, data) => { const b = { dataset: data, blur() {}, tagName: 'BUTTON' }; for (const f of P.all[panel].l.click) f({ stopPropagation() {}, currentTarget: P.all[panel], target: { closest: (q) => (q === 'button' ? b : null) } }); P.frames(5); };
  P.hunt = () => { P.click('title', { menu: 'free' }); assert.equal(P.all.free.hidden, false, 'the page of the wolf is up'); P.frames(10); P.click('free', { menu: 'hunt' }); P.frames(10); assert.ok(WW.game.started); }; P.ends = (why) => { WW.finish(P.s, why); P.frames(420); }; P.frames(20); return P;
}
const kept = (o) => ({ [RUN]: JSON.stringify(Object.assign(K.blank(), { n: 4, lost: 3, might: 1, growth: C.wolf.grow[1], hunger: 33, instincts: Object.assign(I.blank(), { has: ['wind'], got: ['bear'] }), before: [{ id: 100007, name: 'A B', who: 'person', night: 2 }] }, o)) });
/* All that can be kept of a night: he kills, eats, grows, learns, hears of somebody, and his voice speaks. */
function lives(P) {
  const s = P.s, own = WW.mod.fight.step; let n = 2; WW.mod.fight.step = (q, i) => { own(q, i); if (n-- > 0) sim.emit(q, 'lost', { n: ++q.lost }); }; try { P.frames(20); } finally { WW.mod.fight.step = own; }
  const l = s.people.filter((q) => q.id >= 100000 && q.name && q.hp > 0).slice(0, 3); for (const o of l) { WW.fight.die(s, o, 'claw'); I.eaten(s, o); } WW.feed(s, 'person', 1); s.player.hunger = 71; s.voice.last = 'blood'; P.frames(60); assert.ok(s.dead.length >= 3 && s.lost >= 2);
}

test('a free hunt changes nothing that is kept, by night and by day, through every way out of it', () => {
  assert.equal(K.read(kept()[RUN]).bad, false, 'the example is a good one'); for (const [box, day] of [[{}, 0], [kept(), 0], [kept(), 1], [{ [RUN]: '{"v":1,"n":' }, 0]]) {
    const pick = JSON.stringify({ step: last, has: ['hide', 'jaws'], day }), P = page({ box: Object.assign({ [PICK]: pick }, box) }), was = () => { const b = Object.assign({}, P.box); delete b[PICK]; return b; }, before = was(); assert.deepEqual(before, box);
    P.hunt(); assert.equal(P.s.free, 1); assert.equal(P.s.mode, day ? 'day' : 'night'); lives(P); assert.deepEqual(was(), before, 'while he hunts');
    P.ends('dead'); assert.equal(P.all.end.hidden, false); assert.deepEqual(was(), before, 'on the last page'); P.click('end', { start: 'free' }); assert.equal(P.s.free, 1); assert.ok(!P.s.over && !P.s.dead.length, 'a new one'); lives(P); P.ends('dawn'); assert.deepEqual(was(), before, 'at dawn');
    P.click('end', { menu: 'home' }); assert.equal(WW.game.started, false); assert.deepEqual(was(), before, 'in the menu'); P.hunt(); lives(P); for (const f of P.on.pagehide || []) f({}); for (const f of P.on.beforeunload || []) f({}); assert.deepEqual(was(), before, 'when the page is closed in the middle');
    const Q = page({ box: P.box }); Q.frames(30); const b = Object.assign({}, Q.box); delete b[PICK]; assert.deepEqual(b, before, 'and at the next visit');
  }
  const P = page({ box: kept() }); P.click('title', { start: 'on' }); P.frames(10); assert.ok(WW.game.started && !P.s.free); assert.equal(P.s.night.n, 4); lives(P); P.ends('dead'); assert.notDeepEqual(P.box, kept(), 'the same in the story is kept'); assert.equal(JSON.parse(P.box[RUN]).n, 5);
});
test('after a free hunt the story goes on where it was', () => {
  const P = page({ box: Object.assign({ [PICK]: JSON.stringify({ step: last, has: I.LIST.map((o) => o.id), day: 0 }) }, kept()) }); P.hunt(); lives(P); P.ends('dead'); P.click('end', { menu: 'home' }); P.frames(10); P.click('title', { start: 'on' }); P.frames(10); const s = P.s;
  assert.ok(!s.free); assert.deepEqual([s.night.n, s.lost, s.player.might, s.before.length, s.instincts.has], [4, 3, 1, 1, ['wind']]);
});
test('the wolf of his choice: every step of strength, with none, one or all of the instincts, and nothing else behind him', () => {
  const P = page({ box: kept() }), ids = I.LIST.map((o) => o.id); for (const [step, has] of [[0, []], [1, ['jaws']], [2, []], [last, ids]]) {
    P.click('title', { menu: 'free' }); P.click('free', { step: String(step) }); P.click('free', { menu: 'none' }); for (const id of has) P.click('free', { perk: id }); P.frames(10); P.click('free', { menu: 'hunt' }); P.frames(10); const s = P.s; assert.ok(WW.game.started);
    assert.equal(s.player.might, step); assert.equal(s.player.growth, C.wolf.grow[step]); assert.deepEqual(s.instincts.has, has); assert.deepEqual([s.lost, s.before.length, s.night.n], [0, 0, 1]); assert.equal(s.player.hp, C.wolf.hp[step]); assert.deepEqual(s.bosses.map((b) => [b.kind, b.hp > 0]), [['knight', true], ['bear', true], ['hunter', true]], 'the three great ones live'); assert.equal(s.lead, null);
    P.ends('dead'); P.click('end', { menu: 'home' }); P.frames(10);
  }
  P.click('title', { menu: 'free' }); P.click('free', { menu: 'all' }); P.click('free', { perk: 'jaws' }); assert.deepEqual(JSON.parse(P.box[PICK]).has, ids.filter((id) => id !== 'jaws'), 'all, and one of them taken back');
  for (const bad of ['nonsense', '7', 'null', '{"step":99,"has":["x","jaws",3],"day":"y"}', '{"step":-1,"has":"jaws"}']) { const P = page({ box: { [PICK]: bad } }); P.hunt(); assert.equal(P.s.player.might, 0, bad); assert.ok(P.s.instincts.has.every((id) => I.LIST.some((o) => o.id === id)), bad); }
});
test('the monster: only in a free hunt, with all he can learn, and far stronger than a wolf fully grown', () => {
  const P = page({ box: kept() }), go = (step) => { P.click('title', { menu: 'free' }); P.click('free', { menu: 'none' }); P.click('free', { step: String(step) }); P.click('free', { menu: 'hunt' }); P.frames(10); return P.s; }, out = () => { P.ends('dead'); P.click('end', { menu: 'home' }); P.frames(10); }, B = C.monster;
  const blow = (s) => { const p = s.player; p.safe = 0; p.hp = WW.maxHp(p); WW.hurtPlayer(s, 50, null, { light: true }); return WW.maxHp(p) - p.hp; }, breath = (s) => { s.player.stamina = 100; WW.mod.body.spend(s.player, 50); return 100 - s.player.stamina; };
  let s = go(last); assert.equal(s.player.monster, 0); const was = { blow: blow(s), breath: breath(s), run: WW.strength(s.player).run }; out(); s = go(last + 1); const p = s.player; assert.deepEqual([p.monster, p.might, s.instincts.has.length], [1, last, I.LIST.length]);
  assert.ok(blow(s) < was.blow * 0.2, 'blows hardly reach him'); assert.ok(breath(s) < was.breath * 0.2, 'he hardly tires'); assert.ok(WW.strength(p).run > was.run * 1.15); assert.deepEqual(P.box[RUN], kept()[RUN], 'and nothing of it is kept'); for (const k in B) assert.ok(['hits', 'takes', 'toil'].includes(k) || k in C.steps, k + ' is a number of his step');
  out(); P.click('title', { start: 'on' }); P.frames(10); assert.equal(P.s.player.monster, 0, 'the story knows nothing of him'); assert.equal(WW.strength(P.s.player), WW.strength({ might: 1 }));
});
test('the page after a free hunt says nothing of leads, by night and by day; after a night of the story it does', () => {
  for (const day of [0, 1]) { const P = page({ box: { [PICK]: JSON.stringify({ step: 0, has: [], day }) } }); P.hunt(); assert.deepEqual(WW.lead.says(P.s), []); P.ends('dawn'); for (const k of ['endhead', 'endsum', 'endtown', 'endgot', 'endmissed', 'endlast']) assert.ok(!P.all[k] || P.all[k].hidden || !/heard of|follow|People talk/.test(P.all[k].textContent), k + ': ' + (P.all[k] || {}).textContent); assert.equal(P.all.learn.hidden, true, 'and nothing to learn'); }
  const s = sim.newGame(5, { form: 'wolf', mode: 'night' }); assert.match(WW.morning(s).got, /heard of nobody/);
});
test('begin again asks first, and only a yes after a moment forgets him', () => {
  const P = page({ box: kept() }), n = () => JSON.parse(P.box[RUN]).n; P.click('title', { menu: 'ask' }); assert.equal(n(), 4); P.click('title', { menu: 'yes' }); assert.equal(n(), 4, 'not by a double tap'); assert.ok(!WW.game.started); P.click('title', { menu: 'no' }); P.frames(60); assert.equal(n(), 4); P.click('title', { menu: 'ask' }); P.frames(40); P.click('title', { menu: 'yes' }); P.frames(10); assert.ok(WW.game.started); assert.ok(!(P.box[RUN] && JSON.parse(P.box[RUN]).n > 1), 'forgotten');
});
test('the loader does what waits for nothing first, waits for what must be there, and stops at a no', async () => {
  const all = {}, el = (id) => all[id] || (all[id] = { hidden: true, style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, addEventListener() {}, focus() {}, textContent: '' }), doc = globalThis.document, raf = globalThis.requestAnimationFrame, si = globalThis.setInterval, load = WW.load, timers = [], perf = globalThis.performance;
  const MC = globalThis.MessageChannel, ports = []; Object.assign(globalThis, { MessageChannel: function () { const c = new MC(); ports.push(c.port1); return c; }, document: { currentScript: { dataset: { files: 2 } }, getElementById: el, addEventListener() {}, querySelector: () => null, createElement: () => ({}), head: { append() {} } }, requestAnimationFrame: (f) => setTimeout(f, 0), setInterval: (...a) => { const t = si(...a); timers.push(t); return t; }, performance: { now: () => Date.now() } });
  try {
    delete require.cache[require.resolve('../js/load.js')]; require('../js/load.js'); const L = WW.load, log = [], step = (n, k, wait) => function* () { for (let i = 0; i < k; i++) { log.push(n + i); yield wait ? -1 : i / k; } log.push(n + ' done'); };
    await L.run([['card', step('card', 3, true)], ['town', step('town', 4)], ['ways', () => { log.push('ways'); }, ['town']], ['lamps', step('lamps', 1), ['card', 'ways']]]); assert.ok(log.indexOf('town0') < log.indexOf('card done'), 'the town does not wait for the card: ' + log); assert.ok(log.indexOf('ways') > log.indexOf('town done')); assert.ok(log.indexOf('lamps0') > Math.max(log.indexOf('ways'), log.indexOf('card done'))); assert.equal(L.bad, '');
    log.length = 0; await L.run([['card', () => false], ['town', step('town', 2)]]); assert.deepEqual(log, [], 'no card, no town'); const err = console.error; console.error = () => {}; try { await L.run([['town', () => { throw new Error('made to fail'); }]]); } finally { console.error = err; } assert.match(L.bad, /could not start/); assert.equal(all.loadfail.hidden, false);
  } finally { Object.assign(globalThis, { document: doc, requestAnimationFrame: raf, setInterval: si, performance: perf, MessageChannel: MC }); ports.forEach((c) => c.close()); WW.load = load; timers.forEach(clearInterval); }
});
test('the places are there, once each, where the note with the version is put in when the game goes up (scripts/deploy.mjs)', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'); for (const t of ['<section id="title" class="panel"><div>', '<section id="pause" class="panel" hidden><div>', '<section id="turn" class="panel" hidden><div>', '</style>']) assert.equal(html.split(t).length, 2, t);
});
test('the page names every script it waits for, and every picture the menu shows is there', () => {
  const dir = path.join(__dirname, '..'), html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), l = [...html.matchAll(/<script [^>]*src="js\/([^"]+)"/g)].map((m) => m[1]).filter((n) => !/_mesh/.test(n)), n = +/data-files="(\d+)"/.exec(html)[1]; assert.ok(l.every((f) => fs.existsSync(path.join(dir, 'js', f)))); assert.equal(n, l.length - 1, 'data-files on load.js: all scripts but itself');
  for (const m of [...html.matchAll(/(?:src|href)="(art\/[^"]+)"|url\((art\/[^)]+)\)/g)].map((m) => m[1] || m[2]).concat(I.LIST.map((o) => `art/instincts/${o.id}-s.jpg`), ['lead', 'trail', 'prey', 'home'].map((f) => `art/title/${f}.jpg`))) assert.ok(fs.existsSync(path.join(dir, m)), m); assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(html), 'nothing from elsewhere');
});
