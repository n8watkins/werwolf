for (const f of ['config', 'world', 'town', 'sim']) require('../js/' + f + '.js');
require('./bot.js');
const { sim } = WW;
const IDLE = { x: 0, y: 0 };
/* A night with the player parked somewhere and nobody about unless asked for. */
exports.night = function (opts) {
  opts = opts || {};
  let s = sim.skipTo(sim.newGame(opts.seed || 7), 'night');
  if (!opts.people) for (const v of s.villagers) v.mode = 'inside', (v.scared = true), (v.t = 1e9);
  if (!opts.watch) s.watchmen = [];
  if (!opts.cows) s.cows = [];
  s.player.x = 100; s.player.y = 800;
  return s;
};
exports.run = function (s, secs, input) {
  for (let i = 0; i < Math.round(secs * 60); i++) sim.step(s, typeof input === 'function' ? input(s) : input || IDLE);
  return s;
};
/* Put somebody at arm's length and press E. */
exports.eat = function (s, id) {
  const p = s.player, t = s.villagers.concat(s.cows).find((n) => n.id === id);
  if (t.kind === 'cow') { s.cows.forEach((c) => { if (c !== t) c.x = c.y = 640; }); p.x = 760; p.y = 560; t.x = 800; t.y = 560; t.vx = t.vy = 0; }
  else { t.mode = 'down'; t.t = 3; t.x = p.x; t.y = p.y - p.r - 20; }
  sim.step(s, { x: 0, y: 0, use: true });
  while (s.player.feed) sim.step(s, IDLE);
};
exports.play = function (plan, seed, opts) {
  let s = sim.newGame(seed); const bot = WW.makeBot(plan, opts), log = [];
  let frenzyAt = null, wakeCheck = null, last = '', stop = null;
  for (let i = 0; i < 60 * 1500 && s.phase !== 'end'; i++) {
    if (s.phase === 'revert') stop = null;
    sim.step(s, bot(s));
    if (s.phase === 'dead') { log.push('dead'); s = sim.retry(s); s.rng += 99; }
    if (s.player.frenzy && frenzyAt === null) frenzyAt = s.t;
    if (s.phase !== last) { log.push(s.phase); last = s.phase; if (s.phase === 'morning') wakeCheck = { x: s.player.x, y: s.player.y }; }
  }
  return { s, log, frenzyAt, wakeCheck };
};
