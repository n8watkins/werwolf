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
    const pick = JSON.stringify({ has: ['hide', 'jaws'], day, monster: 0 }), P = page({ box: Object.assign({ [PICK]: pick }, box) }), was = () => { const b = Object.assign({}, P.box); delete b[PICK]; return b; }, before = was(); assert.deepEqual(before, box);
    P.hunt(); assert.equal(P.s.free, 1); assert.equal(P.s.mode, day ? 'day' : 'night'); lives(P); assert.deepEqual(was(), before, 'while he hunts');
    P.ends('dead'); assert.equal(P.all.end.hidden, false); assert.deepEqual(was(), before, 'on the last page'); P.click('end', { start: 'free' }); assert.equal(P.s.free, 1); assert.ok(!P.s.over && !P.s.dead.length, 'a new one'); lives(P); P.ends('dawn'); assert.deepEqual(was(), before, 'at dawn');
    P.click('end', { menu: 'home' }); assert.equal(WW.game.started, false); assert.deepEqual(was(), before, 'in the menu'); P.hunt(); lives(P); for (const f of P.on.pagehide || []) f({}); for (const f of P.on.beforeunload || []) f({}); assert.deepEqual(was(), before, 'when the page is closed in the middle');
    const Q = page({ box: P.box }); Q.frames(30); const b = Object.assign({}, Q.box); delete b[PICK]; assert.deepEqual(b, before, 'and at the next visit');
  }
  const P = page({ box: kept() }); P.click('title', { start: 'on' }); P.frames(10); assert.ok(WW.game.started && !P.s.free); assert.equal(P.s.night.n, 4); lives(P); P.ends('dead'); assert.notDeepEqual(P.box, kept(), 'the same in the story is kept'); assert.equal(JSON.parse(P.box[RUN]).n, 5);
});
test('after a free hunt the story goes on where it was', () => {
  const P = page({ box: Object.assign({ [PICK]: JSON.stringify({ has: I.LIST.map((o) => o.id), day: 0, monster: 0 }) }, kept()) }); P.hunt(); lives(P); P.ends('dead'); P.click('end', { menu: 'home' }); P.frames(10); P.click('title', { start: 'on' }); P.frames(10); const s = P.s;
  assert.ok(!s.free); assert.deepEqual([s.night.n, s.lost, s.player.might, s.before.length, s.instincts.has], [4, 3, 1, 1, ['wind']]);
});
const picks = (P, style, perks) => { P.click('title', { menu: 'free' }); if (style) P.click('free', { style }); for (const id of perks || []) P.click('free', { perk: id }); P.click('free', { menu: 'hunt' }); P.frames(10); assert.ok(WW.game.started); return P.s; }, leaves = (P) => { P.ends('dead'); P.click('end', { menu: 'home' }); P.frames(10); };
test('the free hunt comes first, and a first visit begins with the wolf of the first night', () => {
  for (const box of [{}, kept()]) { page({ box }); assert.equal(WW.menu.first(), 'menu:free'); }
  const s = picks(page({ box: {} })); assert.deepEqual([s.free, s.player.might, s.instincts.has], [1, 0, []]);
});
test('a style is a set of talents, his body follows from them, and he may change every one of them', () => {
  const P = page({ box: kept() }), ids = I.LIST.map((o) => o.id), D = {}; for (const [k, b, might] of [['first', [0, 0, 0], 0], ['runner', [1, 4, 0], 1], ['brute', [4, 1, 0], 3], ['shadow', [0, 1, 4], 0], ['full', [4, 4, 4], 3]]) {
    const s = picks(P, k), p = s.player; assert.deepEqual([p.build, p.might, p.monster, p.form], [b, might, 0, 'wolf'], k); assert.deepEqual(I.build(s.instincts.has), b); assert.deepEqual([s.lost, s.before.length, s.night.n, s.lead], [0, 0, 1, null]); assert.equal(p.hp, WW.maxHp(p)); assert.deepEqual(s.bosses.map((q) => [q.kind, q.hp > 0]), [['knight', true], ['bear', true], ['hunter', true]], 'the three great ones live');
    D[k] = { hp: WW.maxHp(p), run: WW.strength(p).run, high: WW.strength(p).high, shade: WW.shade(p) }; const had = p.growth; WW.feed(s, 'boss', 1); assert.deepEqual([p.might, p.growth], [might, had], 'in a free hunt he is what he has picked'); leaves(P);
  }
  assert.ok(D.brute.hp > D.runner.hp * 1.5 && D.runner.run > D.brute.run * 1.2 && D.runner.high > D.shadow.high * 1.2 && D.shadow.shade < 0.6 && D.runner.shade === 1, JSON.stringify(D)); assert.deepEqual([D.first.hp, D.first.run, D.full.hp, D.full.run], [C.wolf.hp[0], C.steps.run[0], C.wolf.hp[last], C.steps.run[last]], 'the ends are those of the story');
  let s = picks(P, 'brute', ['jaws', 'nose']); assert.deepEqual(s.instincts.has, ids.filter((id) => ['wind', 'hide', 'shield', 'carrier', 'nose'].includes(id)), 'one taken back, one more'); assert.deepEqual(s.player.build, [3, 2, 0]); assert.deepEqual(JSON.parse(P.box[PICK]), { has: s.instincts.has, day: 0, monster: 0 }); leaves(P); s = picks(P); assert.deepEqual(s.player.build, [3, 2, 0], 'and he is still that one the next time'); leaves(P);
  for (const [was, has, monster] of [['nonsense', 0, 0], ['7', 0, 0], ['null', 0, 0], ['{"has":["x","jaws",3],"day":"y"}', 1, 0], ['{"step":-1,"has":"jaws"}', 0, 0], ['{"step":0,"has":["jaws"],"day":0}', 1, 0], ['{"step":3,"has":[],"day":0}', 12, 0], ['{"step":4,"has":[],"day":0}', 12, 1]]) { const s = picks(page({ box: { [PICK]: was } })); assert.deepEqual([s.instincts.has.length, s.player.monster], [has, monster], was); }
});
test('with all of Tom’s talents his steps are heard from half as far, his howl is not; how he is seen: guards.test.js', () => {
  const far = (build) => { const s = sim.newGame(5, { form: 'wolf', mode: 'night', build }), p = s.player; for (const k of ['step', 'land', 'howl']) sim.noise(s, p.x, p.y, 100, k, 'player'); return s.noises.slice(-3).map((n) => n.r); };
  assert.deepEqual(far([0, 0, 4]), [50, 50, 100]); assert.deepEqual(far([4, 4, 0]), [100, 100, 100]); assert.deepEqual(far(null), [100, 100, 100]);
});
test('the monster: only in a free hunt, with all he can learn, and far stronger than a wolf fully grown', () => {
  const P = page({ box: kept() }), go = (style) => picks(P, style), out = () => leaves(P), B = C.monster;
  const blow = (s) => { const p = s.player; p.safe = 0; p.hp = WW.maxHp(p); WW.hurtPlayer(s, 50, null, { light: true }); return WW.maxHp(p) - p.hp; }, breath = (s) => { s.player.stamina = 100; WW.mod.body.spend(s.player, 50); return 100 - s.player.stamina; };
  let s = go('full'); assert.equal(s.player.monster, 0); const was = { blow: blow(s), breath: breath(s), run: WW.strength(s.player).run }; out(); s = go('monster'); const p = s.player; assert.deepEqual([p.monster, p.might, s.instincts.has.length], [1, last, I.LIST.length]);
  assert.ok(blow(s) < was.blow * 0.2, 'blows hardly reach him'); assert.ok(breath(s) < was.breath * 0.2, 'he hardly tires'); assert.ok(WW.strength(p).run > was.run * 1.15); assert.deepEqual(P.box[RUN], kept()[RUN], 'and nothing of it is kept'); for (const k in B) assert.ok(['hits', 'takes', 'toil'].includes(k) || k in C.steps, k + ' is a number of his step');
  out(); P.click('title', { start: 'on' }); P.frames(10); assert.equal(P.s.player.monster, 0, 'the story knows nothing of him'); assert.equal(WW.strength(P.s.player), WW.strength({ might: 1 }));
});
test('the page after a free hunt says nothing of leads, by night and by day; after a night of the story it does', () => {
  for (const day of [0, 1]) { const P = page({ box: { [PICK]: JSON.stringify({ has: [], day, monster: 0 }) } }); P.hunt(); assert.deepEqual(WW.lead.says(P.s), []); P.ends('dawn'); for (const k of ['endhead', 'endsum', 'endtown', 'endgot', 'endmissed', 'endlast']) assert.ok(!P.all[k] || P.all[k].hidden || !/heard of|follow|People talk/.test(P.all[k].textContent), k + ': ' + (P.all[k] || {}).textContent); assert.equal(P.all.learn.hidden, true, 'and nothing to learn'); }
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
/* Ad blockers go by names. EasyPrivacy holds back `workers.dev/js/script.js`, and with a file of that name the game did not open for whoever has one. These are names such lists look for. */
test('no file of the page has a name that an ad blocker takes for a tracker', () => {
  const page = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8'), names = [...page.matchAll(/<script src="js\/([^"]+)\.js"/g)].map((m) => m[1]); assert.ok(names.length > 40);
  assert.deepEqual(names.filter((n) => /^(script|scripts|main\.min|app|index|t|p|a|s|js|api|pixel|beacon|collect|stats?|events?|log|logger|count(er)?|tag|tags|insights?|analytics|metrics?|telemetry|track(er|ing)?|visits?|hits?|plausible|umami|matomo|piwik|gtag|gtm|ga|ads?|adverts?|banner|sponsors?|promo|popup)$/i.test(n)), []);
});
test('the page names every script it waits for, and every picture the menu shows is there', () => {
  const dir = path.join(__dirname, '..'), html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), l = [...html.matchAll(/<script [^>]*src="js\/([^"]+)"/g)].map((m) => m[1]).filter((n) => !/_mesh/.test(n)), n = +/data-files="(\d+)"/.exec(html)[1]; assert.ok(l.every((f) => fs.existsSync(path.join(dir, 'js', f)))); assert.equal(n, l.length - 1, 'data-files on load.js: all scripts but itself');
  for (const m of [...html.matchAll(/(?:src|href)="(art\/[^"]+)"|url\((art\/[^)]+)\)/g)].map((m) => m[1] || m[2]).concat(I.LIST.map((o) => `art/instincts/${o.id}-s.jpg`), ['lead', 'trail', 'prey', 'home'].map((f) => `art/title/${f}.jpg`))) assert.ok(fs.existsSync(path.join(dir, m)), m); assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(html), 'nothing from elsewhere');
});
