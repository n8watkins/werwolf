/* The script's lines, spoken (js/voice.js): which file holds which line, what is in the folder, and how they are played, on a loudspeaker on paper. No sound is made and none is judged. */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
for (const f of ['config', 'geo', 'city', 'sim', 'night', 'body', 'fight', 'wary', 'moves', 'names', 'script', 'talks', 'crowd', 'marks', 'guards', 'boss', 'animals', 'tempt', 'story', 'evening', 'lead', 'scent', 'aloud', 'wood', 'voice', 'audio']) require('../js/' + f + '.js');
const WW = globalThis.WW, A = WW.audio, V = WW.voice, W = WW.script, { sim } = WW, DIR = path.join(__dirname, '../art/voices'); WW.buildWorld(7);
/* Every clip is made and in the folder. While they are still being made this is false, and the one test that asks for all of them says how many are not there instead. */
const ALL_MADE = false;

// ---------------------------------------------------------------- The folder
const wanted = () => [...V.index().values()].flatMap((e) => (V.EITHER.test(e.id) ? ['f', 'm'] : ['']).map((sex) => ({ name: V.clip(e.id, e.part, sex), id: e.id, text: e.text })));
const files = () => fs.readdirSync(DIR).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)), book = () => JSON.parse(fs.readFileSync(path.join(DIR, 'book.json'), 'utf8'));
/* Who says it: the voice in his head is Tom growling, the wolf aloud Tom with an animal's throat, everybody else a stand-in of their own. */
const voiceOf = (id) => { const [g, k] = id.split('-'); if (g === 'head') return /^tom-a-(you|we|i)$/; if (g === 'aloud') return /^tom-b$/; const who = g === 'street' ? 'street\\.[fm]' : k === 'home' ? 'home\\.[fm]' : k === 'scent' ? { ingram: 'hawise', wilkin: 'smith', alwin: 'salt' }[g] : k === 'day' || k === 'where' ? (id === 'ingram-day-4' ? 'woman' : { ingram: 'porter', wilkin: 'smith', alwin: 'salt' }[g]) : g; return new RegExp('^kokoro-' + who + '$'); };

test('every line that somebody says has a clip of its own name, and the names of things have none', () => {
  const ids = new Set([...V.index().values()].map((e) => e.id)), names = wanted().map((w) => w.name);
  for (const id in W.LINES) assert.equal(ids.has(id), !V.SILENT.test(id), id); assert.equal(new Set(names).size, names.length, 'no two lines under one name'); assert.ok(ids.size > 200);
  assert.equal(V.file('head-scent-1'), 'art/voices/head-scent-1.mp3'); assert.equal(V.file('head-home-1', 0, 'f'), 'art/voices/head-home-1.mp3'); // the voice in his head on his house is one voiceassert.equal(V.file('street-prays-1', 0, 'f'), 'art/voices/street-prays-1.f.mp3'); assert.equal(V.file('alwin-home-1', 2, 'm'), 'art/voices/alwin-home-1.2.m.mp3');
});
test('what the town says of those he spared is found, a long line a sentence at a time', () => {
  const led = { ingram: 'Ingram', wilkin: 'Wilkin', alwin: 'Alwin' };
  for (const who in led) for (const q of W.words(who + '-home').flatMap(W.pieces)) { const e = V.index().get(W.put(q, { led: led[who] })); assert.ok(e && e.id.startsWith(who + '-home-'), q); }
});
test('every file in the folder is a line, was made from the words that line has now, in the voice of whoever says it', () => {
  const by = new Map(wanted().map((w) => [w.name, w])), B = book(), have = files();
  assert.deepEqual(have.filter((n) => !by.has(n)), [], 'files that are no line'); assert.deepEqual(Object.keys(B).sort(), have.slice().sort(), 'book.json and the folder');
  for (const n of have) { const w = by.get(n); assert.equal(B[n].words, w.text, n + ' was made from other words'); assert.match(B[n].voice, voiceOf(w.id), n); }
});
/* 'you' lines are nearly Tom, 'we' lines rougher, 'I' lines the least human: by the rules' three ages (tempt.js, scent.js), not by the words. */
test('the voice in his head was acted for the age each of its lines is said at', () => {
  const T = WW.tempt, age = {}; for (const k in T.LINES) T.LINES[k].forEach((pair, at) => pair.forEach((words) => { for (const id in W.LINES) if (W.line(id) === words) age[id] = at; }));
  for (const k in T.TALES) T.TALES[k].forEach((l, at) => l.split(' ').forEach((id) => (age['head-' + id] = at))); ['meal-2', 'meal-3', 'son-6'].forEach((id, at) => (age['head-' + id] = at));
  for (const id in W.LINES) if (/^head-(scent|find|iron)-/.test(id)) age[id] = /c$/.test(id) ? 2 : /b$/.test(id) ? 1 : 0; for (let n = 1; n <= 7; n++) age['head-son-' + n] = n >= 5 ? 2 : n >= 2 ? 1 : 0;
  const B = book(); for (const id in W.LINES) if (/^head-/.test(id) && !V.SILENT.test(id)) { assert.ok(age[id] !== undefined, 'no age: ' + id); if (B[id]) assert.equal(B[id].voice, 'tom-a-' + ['you', 'we', 'i'][age[id]], id); }
});
test('every line has its clip', (t) => {
  const have = new Set(files()), not = wanted().map((w) => w.name).filter((n) => !have.has(n));
  if (!ALL_MADE) { t.diagnostic(`${not.length} of ${wanted().length} clips still to make`); t.skip('the clips are still being made'); return; }
  assert.deepEqual(not, []);
});
test('the clips are mono mp3 at 48 kbit/s or less, and all of them together under 6 MB', () => {
  let bytes = 0; const RATE = { 3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
  for (const n of files()) {
    const b = fs.readFileSync(path.join(DIR, n + '.mp3')); bytes += b.length; let i = 0, frames = 0;
    while (i + 4 <= b.length) { assert.ok(b[i] === 0xff && (b[i + 1] & 0xe6) === 0xe2, n + ': not an mp3 frame at ' + i); const mpeg1 = (b[i + 1] >> 3 & 3) === 3, kbit = RATE[mpeg1 ? 3 : 2][b[i + 2] >> 4], hz = [44100, 48000, 32000][b[i + 2] >> 2 & 3] / (mpeg1 ? 1 : 2); assert.equal(b[i + 3] >> 6, 3, n + ' is not mono'); assert.ok(kbit && kbit <= 48, n + ' ' + kbit + ' kbit/s'); i += Math.floor(((mpeg1 ? 144 : 72) * kbit * 1000) / hz) + (b[i + 2] >> 1 & 1); frames++; }
    assert.ok(frames > 10, n + ' is next to nothing');
  }
  assert.ok(bytes < 6e6, (bytes / 1e6).toFixed(2) + ' MB');
});

// ---------------------------------------------------------------- Playing them, on a loudspeaker on paper
let sources = [], warned = [];
class Param { constructor(v) { this.value = v; this.to = v; } setTargetAtTime(v) { this.to = v; } setValueAtTime(v) { this.value = this.to = v; } linearRampToValueAtTime(v) { this.to = v; } cancelScheduledValues() {} }
const node = (o) => Object.assign({ out: [], connect(n) { this.out.push(n); }, disconnect() {} }, o), P = (v) => new Param(v);
class Paper {
  constructor() { Object.assign(this, { sampleRate: 22050, currentTime: 0, state: 'running', destination: node(), gains: [] }); }
  createGain() { const g = node({ kind: 'gain', gain: P(1) }); this.gains.push(g); return g; } createBiquadFilter() { return node({ kind: 'filter', frequency: P(350), Q: P(1) }); } createStereoPanner() { return node({ kind: 'pan', pan: P(0) }); } createConvolver() { return node({ kind: 'room' }); } createWaveShaper() { return node(); } createDynamicsCompressor() { return node({ threshold: P(0), knee: P(0), ratio: P(0), attack: P(0), release: P(0) }); }
  createBuffer(c, n, r) { return { duration: n / r, length: n, getChannelData: () => new Float32Array(n), copyToChannel() {} }; } createBufferSource() { const s = node({ playbackRate: P(1), buffer: null, on: null, off: 1e9, start(t, from) { this.on = t; this.from = from || 0; }, stop(t) { this.off = Math.min(this.off, t); } }); sources.push(s); return s; }
  resume() { return Promise.resolve(); } close() {} decodeAudioData(url) { return Promise.resolve({ voice: url, duration: LONG[url] || 2 }); }
}
let LONG = {}, gone = new Set(), asked = [];
globalThis.fetch = (url) => { asked.push(url); return Promise.resolve({ ok: !gone.has(url), status: gone.has(url) ? 404 : 200, arrayBuffer: () => Promise.resolve(url) }); };
const tick = () => new Promise((r) => setImmediate(r)), url = (id, part, sex) => V.file(id, part, sex);
/* A page with its loudspeaker. step(s, secs, rules): the steps of the game, with the rules' own when asked, and what a browser does in between. */
const page = () => {
  sources = []; asked = []; LONG = {}; gone = new Set(); const c = new Paper(); V.on = true; A.start(c, () => c.currentTime);
  return { c, async step(s, secs, rules) { for (let i = 0; i < Math.max(1, Math.round((secs || 1 / 60) * 60)); i++) { if (rules) sim.step(s, {}); c.currentTime += 1 / 60; A.hear(s, 0); await tick(); } }, spoken: () => sources.filter((q) => q.buffer && q.buffer.voice), playing() { return this.spoken().filter((q) => q.on <= c.currentTime && c.currentTime < Math.min(q.off, q.on + q.buffer.duration - q.from)).map((q) => q.buffer.voice); } };
};
const night = () => { const s = sim.newGame(7, { form: 'wolf' }); sim.step(s, {}); s.said = []; return s; };
const man = (s, far) => { const o = s.people[0]; Object.assign(o, { x: s.player.x + (far || 60), y: s.player.y, z: s.player.z, name: undefined, kind: 'porter' }); return o; };
const bare = (s) => Object.assign(s, { people: s.people.slice(0, 4), guards: [], animals: [], carts: [], fx: [] });
/* What it goes through from the source to the loudspeaker. */
const way = (q) => { const l = []; for (let n = q; n && n.out[0]; n = n.out[0]) l.push(n.out[0]); return l; };
const LINE = (id) => W.line(id), real = console.warn; test.before(() => { console.warn = (m) => warned.push(m); }); test.after(() => { console.warn = real; assert.deepEqual(warned.filter((m) => /sound:/.test(m)), [], 'nothing stumbled'); });

test('nothing is fetched until a line is shown, then that one, and it is said once', async () => {
  const p = page(), s = bare(night()); await p.step(s, 0.5); assert.deepEqual(asked, []);
  s.said.push({ id: 'wolf', text: LINE('aloud-ask-2'), t: 2 }); await p.step(s, 0.5); assert.deepEqual(asked, [url('aloud-ask-2')]); assert.deepEqual(p.playing(), [url('aloud-ask-2')]); await p.step(s, 3); assert.equal(p.spoken().length, 1);
});
test('the words stay up as long as they are being said, by the rules’ own steps', async () => {
  const p = page(), s = night(), o = s.people[0]; LONG[url('aloud-ask-1')] = 3.5; s.said = [{ id: 'wolf', text: LINE('aloud-ask-1'), t: 1.5 }];
  await p.step(s, 3.3, true); assert.ok(s.said.some((q) => q.text === LINE('aloud-ask-1')), 'still up after 3.3 s'); assert.equal(p.playing().length, 1); await p.step(s, 0.6, true); assert.ok(!s.said.some((q) => q.text === LINE('aloud-ask-1')), 'and gone when it is said'); assert.deepEqual(p.playing(), []); assert.ok(o);
});
test('a clip that does not arrive is no error: the words stand alone, and their time is the rules’', async () => {
  const p = page(), s = bare(night()); gone.add(url('aloud-ask-2')); s.said.push({ id: 'wolf', text: LINE('aloud-ask-2'), t: 2 }); await p.step(s, 1); assert.deepEqual(p.spoken(), []); assert.equal(s.said[0].t, 2); assert.equal(V.now, null);
});
test('a clip that comes too late stays unsaid', async () => {
  const p = page(), s = bare(night()), was = globalThis.fetch; let come; globalThis.fetch = (u) => new Promise((r) => { come = () => r({ ok: true, arrayBuffer: () => Promise.resolve(u) }); });
  try { V.join(null); A.start(p.c, () => p.c.currentTime); s.said.push({ id: 'wolf', text: LINE('aloud-go-1'), t: 4 }); await p.step(s, 2); come(); await p.step(s, 0.5); assert.deepEqual(p.spoken(), []); } finally { globalThis.fetch = was; }
});
test('never two lines over each other: the new one lets the old go within a tenth of a second', async () => {
  const p = page(), s = bare(night()), o = man(s); s.said.push({ id: 'wolf', text: LINE('aloud-who-2'), t: 2 }); await p.step(s, 0.5); const now = p.c.currentTime; s.said.push({ id: o.id, text: LINE('ingram-seen-1'), t: 2 }); await p.step(s, 1);
  const [a, b] = p.spoken(); assert.ok(a.off - now <= 0.12, 'the first was let go'); assert.ok(b.on >= a.off - 1e-9, `the second begins when the first has stopped: ${b.on} ${a.off}`); assert.deepEqual(p.playing(), [url('ingram-seen-1')]);
});
test('a prayer in the street does not cut off a line of the story, and a conversation cuts off whatever is being said', async () => {
  const p = page(), s = bare(night()), o = man(s); s.said.push({ id: 'wolf', text: LINE('aloud-who-2'), t: 2 }); await p.step(s, 0.3); s.said.push({ id: o.id, text: LINE('street-prays-1'), t: 2 }); await p.step(s, 0.3); assert.deepEqual(p.playing(), [url('aloud-who-2')]);
  s.talk = { id: o.id, name: 'X', lines: [LINE('wilkin-talk-1'), LINE('wilkin-talk-2')], i: 0, t: 0 }; await p.step(s, 0.3); assert.deepEqual(p.playing(), [url('wilkin-talk-1')]); assert.ok(asked.includes(url('wilkin-talk-2')), 'the whole card is fetched when it opens');
  s.talk.i = 1; await p.step(s, 0.3); assert.deepEqual(p.playing(), [url('wilkin-talk-2')]); s.talk = null; await p.step(s, 0.2); assert.deepEqual(p.playing(), [], 'the card is shut, so is the mouth');
});
test('the voice in his head is in the middle, close and dry, and the town is hushed while it speaks', async () => {
  /* a night with somebody to follow, and long enough since the wolf last spoke: then the line of the trail is said */
  const p = page(), keep = Object.assign(WW.keep.blank(), { lead: { mark: 'clerk', state: 'known', t: 0, end: null, warned: 0, knows: 'all', last: null, answer: [] } }), s = sim.newGame(7, Object.assign({ mode: 'night', form: 'wolf' }, WW.keep.opt(keep))); sim.step(s, {}); s.said = []; s.voice.quiet = 30; WW.tempt.tell(s, 'head-scent-1');
  for (let i = 0; i < 600 && !(s.voice && s.voice.word); i++) await p.step(s, 0, true); assert.equal(s.voice.word && s.voice.word.text, LINE('head-scent-1'), 'the rules put the words up'); await p.step(s, 0.5, true);
  const [q] = p.spoken(); assert.equal(q.buffer.voice, url('head-scent-1')); const through = way(q); assert.ok(!through.some((n) => n.kind === 'pan' || n.kind === 'filter' || n.kind === 'room'), 'no direction and no echo'); assert.equal(q.out.length, 1);
  const town = p.c.gains.find((g) => g.out[0] === through[1] && g.gain.to === 0.55); assert.ok(town, 'the town is hushed'); await p.step(s, 3, true); assert.equal(town.gain.to, 1, 'and comes back');
});
test('somebody speaks from where they stand: quieter from further off, and to their side', async () => {
  const hear = async (far) => { const p = page(), s = bare(night()), o = man(s, far); s.said.push({ id: o.id, text: LINE('alwin-talk-1'), t: 3 }); await p.step(s, 0.3); const [q] = p.spoken(); return q ? { vol: q.out[0].gain.value, way: way(q), p } : null; };
  const near = await hear(80), far = await hear(900); assert.ok(near.vol > 0.8); assert.ok(far.vol < near.vol / 2, `${near.vol} ${far.vol}`); assert.ok(near.way.some((n) => n.kind === 'pan') && near.way.some((n) => n.kind === 'filter')); assert.equal(await hear(8000), null, 'too far to hear: nothing is said');
});
test('a woman of the town prays in a woman’s voice, a man in a man’s', async () => {
  for (const [kind, sex] of [['wife', 'f'], ['porter', 'm']]) { const p = page(), s = bare(night()), o = man(s); o.kind = kind; s.said.push({ id: o.id, text: LINE('street-prays-2'), t: 3 }); await p.step(s, 0.3); assert.deepEqual(p.playing(), [url('street-prays-2', 0, sex)]); }
});
test('a pause stops a voice, and it goes on from there', async () => {
  const p = page(), s = bare(night()); LONG[url('aloud-ask-2')] = 3; s.said.push({ id: 'wolf', text: LINE('aloud-ask-2'), t: 3 }); await p.step(s, 1); p.c.currentTime += 20; await p.step(s, 0.5);
  const l = p.spoken(); assert.equal(l.length, 2); assert.ok(Math.abs(l[1].from - 1) < 0.1, 'from where it was: ' + l[1].from); assert.deepEqual(p.playing(), [url('aloud-ask-2')]); await p.step(s, 1.8); assert.deepEqual(p.playing(), []); assert.equal(p.spoken().length, 2);
});
test('a page opened from the disk plays the files themselves: nothing is fetched, further off is quieter, and a pause or the end of the sound stops it', async () => {
  const made = []; class El { constructor() { made.push(this); Object.assign(this, { playing: false, currentTime: 0, volume: 1, duration: 3 }); } set src(u) { this.url = u; setImmediate(() => this.onloadedmetadata()); } play() { this.playing = true; return Promise.resolve(); } pause() { this.playing = false; } }
  globalThis.location = { protocol: 'file:' }; globalThis.Audio = El;
  try {
    const vol = async (far) => { const p = page(), s = bare(night()), o = man(s, far); made.length = 0; s.said.push({ id: o.id, text: LINE('alwin-talk-1'), t: 2 }); await p.step(s, 0.3); const [e] = made; assert.ok(e && e.playing && e.url === url('alwin-talk-1')); assert.deepEqual(asked, []); assert.ok(s.said[0].t > 2, 'the words stay as long'); return { e, p, s }; };
    const near = (await vol(80)).e.volume, { e, p, s } = await vol(900); assert.ok(near > 0.4 && e.volume < near / 2, `${near} ${e.volume}`);
    await new Promise((r) => setTimeout(r, 450)); assert.ok(!e.playing, 'no more steps: it waits'); p.c.currentTime += 20; await p.step(s, 0.1); assert.ok(e.playing && e.currentTime > 0.1, 'and goes on from there'); V.join(null); assert.ok(!e.playing);
  } finally { delete globalThis.location; delete globalThis.Audio; }
});
test('voices off, or sound off: the words alone', async () => {
  const p = page(), s = bare(night()); V.on = false; s.said.push({ id: 'wolf', text: LINE('aloud-ask-2'), t: 2 }); await p.step(s, 0.3); assert.deepEqual(asked, []); assert.equal(s.said[0].t, 2); V.on = true;
  A.toggle(); try { s.said = [{ id: 'wolf', text: LINE('aloud-go-2'), t: 2 }]; await p.step(s, 0.3); assert.deepEqual(asked, []); } finally { A.toggle(); }
});
test('lines the script does not have are left alone', async () => {
  const p = page(), s = bare(night()), o = man(s); s.said.push({ id: o.id, text: 'Onions! Good big onions!', t: 2 }); await p.step(s, 0.5); assert.deepEqual(asked, []); assert.equal(s.said[0].t, 2);
});
