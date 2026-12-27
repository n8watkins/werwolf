// node tools/check.js : do the lists fit together? Every line and sound inside its shot, no two lines at once, every sound known to the game.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const file = (p) => new URL(p, import.meta.url), read = (p) => JSON.parse(fs.readFileSync(file(p), 'utf8'));
vm.runInThisContext(fs.readFileSync(file('../../sandbox/js/audio.js'), 'utf8'));
const { shots } = read('../data/shots.json'), { lines } = read('../data/words.json'), sounds = read('../data/sounds.json').shots, known = Object.fromEntries(globalThis.WW.audio.names()), long = Object.fromEntries(shots.map((s) => [s.id, s.seconds]));

for (const l of lines) {
  assert(long[l.shot], `a line for shot ${l.shot}, which is not there`);
  assert(l.at >= 0 && l.at + l.long <= long[l.shot], `"${l.text}" does not fit into shot ${l.shot}`);
  assert(l.text.length / l.long <= 17, `"${l.text}" is too quick to read`);
  assert(l.file === null || fs.existsSync(file(`../public/${l.file}`)), `${l.file} is missing`);
}
for (const s of shots) { const l = lines.filter((q) => q.shot === s.id).sort((a, b) => a.at - b.at); l.forEach((q, i) => assert(!i || l[i - 1].at + l[i - 1].long + 0.25 <= q.at, `"${q.text}" begins before the last one is over`)); }
for (const [id, list] of Object.entries(sounds)) for (const s of list) {
  assert(long[id], `sounds for shot ${id}, which is not there`); assert(known[s.name], `the game has no sound "${s.name}"`); assert((s.i || 0) < known[s.name], `${s.name} has only ${known[s.name]} kinds`);
  assert(s.at >= 0 && s.at + (s.long || 0) <= long[id], `${s.name} at ${s.at} does not fit into shot ${id}`);
}
/* Shot 5 ends on one second of nothing. */
const audio = globalThis.WW.audio; for (const s of sounds[5]) { const d = audio.sound(s.name, s.i || 0), end = s.at + (s.long || d.length / d.rate / (s.rate || 1)); assert(end <= 8.001, `${s.name} still sounds in the silent second`); }
console.log(`lists fit: ${shots.length} shots, ${lines.length} lines, ${Object.values(sounds).flat().length} sounds`);
