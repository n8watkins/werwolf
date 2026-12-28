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
