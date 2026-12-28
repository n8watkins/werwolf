/* The lines of the watch as the game has them, for every voice the owner has picked:
 *
 *   node game.js > watch.json      then make.py clone, hear.py and finish.py, each with --voices watch.json
 *
 * A line is called mood-what-mark, the mark being made from its words: a line that is written anew gets a new clip, all others keep theirs.
 */
const path = require('node:path'), { createHash } = require('node:crypto');
require(path.join(__dirname, '../../tests/boss.sim.js'));
const cast = require('./voices.json'), WATCH = globalThis.WW.WATCH, WHO = ['guard', 'captain'];
const CALM = new Set(['see', 'man', 'lost', 'lostUp', 'quit', 'ask', 'hay', 'stall', 'alley', 'roof', 'room', 'alone']); // said to the man beside him, or to himself. Everything else is shouted
const plain = (t) => t.replace(/[\u2018\u2019]/g, "'"), mark = (t) => createHash('sha1').update(t).digest('hex').slice(0, 6);

function lines() { const out = {}; for (const [what, all] of Object.entries(WATCH)) if (Array.isArray(all)) for (const t of all) out[`${CALM.has(what) ? 'passing' : 'alarm'}-${what}-${mark(plain(t))}`] = plain(t); return out; }
function watch() { const say = lines(); return { voices: cast.kinds.filter((k) => WHO.includes(k.id)).flatMap((k) => k.picked).map((id) => ({ ...cast.voices.find((v) => v.id === id), lines: say })) }; }

module.exports = { lines, watch, CALM, WATCH };
if (require.main === module) process.stdout.write(JSON.stringify(watch(), null, 1) + '\n');
