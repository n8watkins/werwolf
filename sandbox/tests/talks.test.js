/* What people say: short, plain, never twice in a night, and nothing that docs/WORLD.md forbids. */
const test = require('node:test'), assert = require('node:assert/strict'); require('../js/talks.js');
const { TALKS, TAGS, MARKS, PARTS, pick } = globalThis.WW.talks, bare = (l) => l.replace(/^(Agnes|Wat|Tom): /, ''), dice = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
const FACTS = { lost: 'Adam', lostfull: 'Adam Tanner', lostas: 'brother', lostsex: 'm', place: 'in Cat Alley', past: 'Ida', pastfull: 'Ida Fox', pastas: 'sister', pastsex: 'f', deadfull: 'Hugh Pye', deadsex: 'm', deadat: 'by the well', hurt: 'Emma', hurtas: 'wife', hurtsex: 'f', wolfat: 'on Cheap Street', boy: 'Luke', man: 'Theobald', kin: 'Ela', kinas: 'mother', kinsex: 'f' };
const KINDS = { porter: 'man', carter: 'man', smith: 'man', monk: 'man', beggar: 'man', drunk: 'man', baker: 'man', fishwife: 'woman', merchant: 'man', wife: 'woman' };
/* Everything one kind of person can say here, one after the other. */
const all = (tags, facts, seed) => { const used = [], l = [], luck = dice(seed || 5); for (;;) { const t = pick(tags, facts || {}, used, [], luck); if (!t) return l; used.push(t.id); l.push(t); } };

/* The people of the story, wherever crowd.js can have them: at what they do, with the other one near or not, just when he has come home or later. */
const story = () => { const l = []; for (const both of ['', 'both']) for (const back of ['', 'back']) { for (const w of ['indoors', 'indoors hearth', 'indoors table', 'well draw', 'well', 'outside']) l.push(['agnes', 'day', w, both, back]); for (const w of ['indoors horse', 'indoors pail', 'well pail', 'outside pail', 'outside horse', 'outside', 'well horse']) l.push(['wat', 'day', w, both, back]); } return l.map((v) => v.join(' ').split(' ').filter(Boolean)); };

test('enough talks, each with a number of its own and two to four short lines', () => {
  assert.ok(TALKS.length >= 100, TALKS.length + ' talks'); assert.equal(new Set(TALKS.map((t) => t[0])).size, TALKS.length); const seen = new Set();
  for (const [id, , ...l] of TALKS) { assert.ok(l.length >= 2 && l.length <= 4, id); for (const q of l.map(bare)) { assert.ok(q.length <= 70, id + ': ' + q.length + ' ' + q); assert.match(q, /^[A-Z{“]/, id); assert.match(q, /[.?!”]$/, id); assert.ok(!/['"]|--|  /.test(q), id + ': ' + q); if (q !== 'He’s in service. He’s well placed.') { assert.ok(!seen.has(q), q); seen.add(q); } } }
});
test('they ask only for words and marks that exist', () => { for (const [id, need, ...l] of TALKS) { for (const w of need.split(' ').filter(Boolean)) for (const v of w.replace(/^!/, '').split('|')) assert.ok(TAGS.includes(v), id + ': ' + v); for (const m of l.join(' ').matchAll(/\{(\w+)\}/g)) assert.ok(MARKS.includes(m[1][0].toLowerCase() + m[1].slice(1)), id + ': ' + m[1]); } });
test('no word that must never be said: what the lords are, moneylenders, faiths, foreign lands, modern or old-fashioned talk', () => {
  const never = /vampire|undead|immortal|werwolf|werewolf|\blend|loan|usur|pledge|\bbond|interest|\bcoins?\b|silver|\bjew|heathen|heretic|infidel|saracen|foreign|gyps|tinker|flemish|flanders|fren[c]h|lombard|\bwitch|\bdevil|demon|satan|altar|sacrific|chant|ritual|\bpriest|noses?\b|beard|okay|\bguys?\b|\bthee\b|\bthou\b|\bye\b|forsooth|verily|\bha ha/i;
  for (const [id, , ...l] of TALKS) for (const q of l) assert.ok(!never.test(q), id + ': ' + q);
});
test('of the small ones nobody ever says that they are hurt or dead', () => { const small = /\b(child|children|boys?|girls?|small ones?|small shoes|little ones)\b/i; for (const [id, , ...l] of TALKS) if (l.some((q) => small.test(q)) && id !== 'paid') for (const q of l) assert.ok(!/\b(dead|died|killed|eaten|body|blood|buried|grave)\b/i.test(q), id + ': ' + q); });
test('one sentence out of three mouths, word for word, and never twice out of the same one', () => {
  const S = 'He’s in service. He’s well placed.', l = TALKS.filter((t) => t.includes(S)); assert.equal(l.length, 3); const used = [], who = [['wife', 'woman', 'seller', 'market', 'day'], ['carter', 'man', 'village', 'day'], ['smith', 'man', 'day']];
  for (const w of who) { const t = pick([...w, 'boy'], FACTS, used, [], dice(3)); assert.ok(t.lines.includes(S), t.id); assert.ok(t.lines.some((q) => q.includes('Luke')) , t.id); used.push(t.id); const again = pick([...w, 'boy'], FACTS, [], [t.id], dice(3)); assert.ok(!again.lines.includes(S)); } assert.equal(new Set(used).size, 3);
});
test('the carter tells of the wax, and the wife of the man who has paid', () => {
  const c = all(['carter', 'man', 'day']); assert.ok(c.some((t) => t.lines.includes('Same wax on the next manor. And the one past that.'))); for (const k of ['smith', 'wife', 'monk']) assert.ok(!all([k, KINDS[k], 'day']).some((t) => t.id === 'wax'));
  const w = pick(['wife', 'woman', 'village', 'day', 'paid'], { man: 'Theobald' }, [], [], dice(9)); assert.match(w.id, /^paid/); assert.ok(w.lines.some((q) => /Theobald/.test(q))); assert.ok(all(['wife', 'woman', 'village', 'day', 'paid'], { man: 'Theobald' }).filter((t) => /^paid/.test(t.id)).some((t) => /he has paid/.test(t.lines.join(' '))));
});
test('anybody, anywhere and at any hour, has something to say, and never the same twice', () => {
  for (const k in KINDS) for (const time of ['day', 'night']) for (const at of ['', 'village', 'village tavern', 'market', 'church', 'quay', 'gate']) for (const kin of ['kin', '']) { const l = all([k, KINDS[k], time, ...at.split(' '), kin].filter(Boolean), { kin: 'Ela', kinas: 'mother', kinsex: 'f' }); assert.ok(l.length >= 4, [k, time, at, kin, l.length].join(' ')); assert.equal(new Set(l.map((t) => t.id)).size, l.length); }
});
test('every one of them can come up', () => { const seen = new Set(), C = [[], ['kindead'], ['kindead', 'eaten'], ['kingone'], ['abed'], ['before'], ['before', 'beforekin'], ['wolf'], ['body'], ['dead'], ['dead', 'deadeaten'], ['boy'], ['paid'], ['warned'], ['rain'], ['old']]; for (const k in KINDS) for (const time of ['day', 'night']) for (const at of ['', 'village', 'village tavern', 'market', 'church', 'quay', 'gate', 'away', 'wood']) for (const job of ['', 'seller', 'keeper', 'watch', 'docker']) for (const c of C) for (const kin of ['kin', '']) for (const t of all([k, KINDS[k], time, ...at.split(' '), job, ...c, kin].filter(Boolean), FACTS)) seen.add(t.id); for (const tags of story()) for (const t of all(tags)) seen.add(t.id); assert.deepEqual(TALKS.map((t) => t[0]).filter((id) => !seen.has(id)), []); });
test('what weighs most comes first, with the right name and the right he or she', () => {
  const base = ['smith', 'man', 'night', 'kin'], first = (tags, f, n) => pick([...base, ...tags], Object.assign({}, FACTS, f), [], [], dice(n || 7));
  for (let n = 1; n < 30; n++) { assert.match(first(['boy', 'wolf', 'kindead'], {}, n).id, /^mine/); assert.match(first(['boy', 'wolf', 'kingone'], {}, n).id, /^gone/); assert.match(first(['wolf', 'body'], {}, n).id, /^saw/); }
  const f = { lost: 'Ela', lostfull: 'Ela Tanner', lostas: 'wife', lostsex: 'f' }; let she = 0; for (let n = 1; n < 40; n++) { const t = first(['kingone'], f, n).lines.join(' '); assert.ok(/Ela|My wife|my wife/.test(t), t); assert.ok(!/\b(he|him|his)\b/i.test(t), t); she += /\b(she|her)\b/i.test(t); } assert.ok(she > 5);
});
test('a line with a mark nobody can fill is never said', () => { for (const c of [['kindead'], ['kingone'], ['boy'], ['paid'], ['wolf'], ['dead'], ['before', 'beforekin'], ['abed'], ['kin']]) for (const t of all(['wife', 'woman', 'night', ...c])) assert.ok(!/[{}]|undefined|null/.test(t.lines.join(' ')), t.lines.join(' ')); for (const t of all(['wife', 'woman', 'night', 'kin', 'kingone', 'dead', 'boy', 'abed', 'before'], FACTS)) assert.ok(!/[{}]|undefined/.test(t.lines.join(' '))); });
test('whoever has a part in the story says what is written for him, and nobody else says it', () => {
  for (const tags of story()) { const l = all(tags); assert.ok(l.length >= 7, tags.join(' ') + ' ' + l.length); for (const t of l) assert.ok(TALKS.find((q) => q[0] === t.id)[1].split(' ').includes(tags[0]), tags[0] + ' says ' + t.id); }
  for (const k in KINDS) for (const at of ['village', 'market', 'village tavern']) for (const t of all([k, KINDS[k], 'day', ...at.split(' '), 'kin'], FACTS)) assert.ok(!PARTS.some((w) => TALKS.find((q) => q[0] === t.id)[1].split(' ').includes(w)), k + ' says ' + t.id);
});
test('in a talk of two or three each line has its speaker, by name; in all others there is none', () => {
  let n = 0; for (const tags of story()) for (const t of all(tags)) { const raw = TALKS.find((q) => q[0] === t.id).slice(2); if (!t.by) { assert.deepEqual(t.lines, raw); continue; } n++; assert.ok(tags.includes('both') || !t.by.some((w) => w && w !== 'Tom'), t.id + ': the other one has to be there'); assert.equal(t.by.length, t.lines.length); t.lines.forEach((l, i) => assert.equal((t.by[i] ? t.by[i] + ': ' : '') + l, raw[i])); } assert.ok(n > 5);
});
test('the first talk when he has come home is one that knows it', () => { for (const w of ['agnes', 'wat']) for (let n = 1; n < 20; n++) assert.match(TALKS.find((t) => t[0] === pick([w, 'day', 'indoors', 'both', 'back'], {}, [], [], dice(n)).id)[1], /\bback\b/); });
