/* The voices and their lines, before anything is recorded: node --test tools/voices/voices.test.js */
const test = require('node:test'), assert = require('node:assert'), { kinds, voices } = require('./voices.json');

test('every kind of speaker has enough voices to choose from', () => {
  for (const k of kinds) { const n = voices.filter((v) => v.kind === k.id).length; assert.ok(n > k.pick, `${k.id}: ${n} voices for ${k.pick}`); }
  for (const v of voices) assert.ok(kinds.some((k) => k.id === v.kind), v.id);
  assert.equal(new Set(voices.map((v) => v.id)).size, voices.length, 'a voice name is used twice');
});

test('the owner has picked by ear, as many of each kind as are needed', () => {
  for (const k of kinds) { assert.equal(new Set(k.picked).size, k.pick, k.id); for (const id of k.picked) assert.ok(voices.some((v) => v.id === id && v.kind === k.id), id); }
});

test('every voice is a described adult and has one line for each mood', () => {
  for (const v of voices) {
    assert.deepEqual(Object.keys(v.lines), ['passing', 'alarm', 'low'], v.id); assert.ok(['woman', 'man'].includes(v.sex), v.id);
    const age = +(/of about (\d+)/.exec(v.described) || [])[1]; assert.ok(age >= 21, `${v.id}: no adult age in the description`); assert.match(v.described, /British English/, v.id);
  }
});

test('lines are short, plain, and never the same twice', () => {
  const all = voices.flatMap((v) => Object.values(v.lines)), said = [...all, ...voices.map((v) => v.says)];
  assert.equal(new Set(said).size, said.length);
  for (const t of said) assert.ok(!/[\u2013\u2014]|hic\b/i.test(t), t);
  for (const t of all) assert.ok(t.length >= 20 && t.length <= 62, `${t.length} letters, spoken in 1 to 4 seconds? ${t}`);
});

/* What is recorded for the watch: game.js. */
const { watch, CALM, WATCH } = require('./game.js');

test('every line the watch can call out is recorded once in every voice picked for it', () => {
  const said = Object.values(WATCH).filter(Array.isArray).flat(), cast = watch().voices; assert.deepEqual(cast.map((v) => v.id), ['guard_2', 'guard_3', 'captain_2']);
  for (const what of CALM) assert.ok(Array.isArray(WATCH[what]), `${what}: the watch no longer says this`);
  for (const v of cast) { assert.equal(Object.keys(v.lines).length, said.length, v.id); assert.ok(v.says && v.described, v.id); for (const [name, t] of Object.entries(v.lines)) { assert.match(name, /^(alarm|passing)-[a-zA-Z]+-[0-9a-f]{6}$/); assert.ok(!/[\u2013\u2014\u2018\u2019]/.test(t), t); } }
});

/* Tom, the wolf and Agnes: main.json. */
const main = require('./main.json'), fs = require('node:fs'), path = require('node:path');

test('Tom and Agnes: enough to choose from, adults, plain lines, one for each mood', () => {
  for (const k of main.kinds.filter((q) => !q.follows)) assert.ok(main.voices.filter((v) => v.kind === k.id).length > k.pick, k.id);
  for (const v of main.voices) { assert.deepEqual(Object.keys(v.lines), ['passing', 'alarm', 'low'], v.id); assert.match(v.described, /British English/); assert.ok(+/of about (\d+)/.exec(v.described)[1] >= 21, v.id); }
  const said = main.voices.flatMap((v) => [v.says, ...Object.values(v.lines)]); assert.equal(new Set(said).size, said.length); for (const t of said) assert.ok(!/[\u2013\u2014]/.test(t), t);
});

test('the wolf is made from Tom, in his own words from the game, and never with a voice of its own', () => {
  const { of, lines, ways } = main.wolf, game = fs.readFileSync(path.join(__dirname, '../../js/tempt.js'), 'utf8');
  assert.equal(of, 'tom'); assert.equal(main.kinds.find((k) => k.id === 'wolf').follows, 'tom'); assert.ok(!main.voices.some((v) => v.kind === 'wolf'));
  for (const t of Object.values(lines)) { assert.ok(game.includes(`'${t}'`), t); assert.ok(t.split(' ').length <= 10, t); }
  for (const w of ways) assert.ok(w.down < 0 && w.down > -7, w.id + ': lower, and still him');
});

test('the owner has picked Tom, the way the wolf sounds, and Agnes', () => {
  for (const k of main.kinds) { const all = k.id === 'wolf' ? main.wolf.ways : main.voices.filter((v) => v.kind === k.id); assert.equal(k.picked.length, k.pick, k.id); for (const id of k.picked) assert.ok(all.some((v) => v.id === id), id); }
});
