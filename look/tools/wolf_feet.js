/* Checks how he goes, by playing him in node without a picture:
 *   node look/tools/wolf_feet.js
 * Feet: per way of going, how far a planted hand or foot moved, how far the drawn one was from its place, how long
 * a stride is, the share of it he is wholly in the air, and how much his head goes up and down. At 60 pictures a
 * second and at 30, as on a slow phone.
 * Pace: the speeds he reaches, and how long he takes to get there and to stand again.
 * Fails if a planted limb slides, if a drawn one hangs more than 5 cm off its place, or if the pace is not the game's. */
'use strict';
const { load } = require('./wolf_clay.js');
const { wolf } = load(), street = { collide: (x, z) => [x, z] };
const step = (dt, input) => wolf.update(dt, Object.assign({ run: false, upright: false, camYaw: 0 }, input), street);
const GO = [0, -1];
const WAYS = [
  ['standing', 6, () => ({ move: [0, 0] })], ['trot, all fours', 6, () => ({ move: GO })], ['lope, half stick', 6, () => ({ move: [0, -0.6], run: true })], ['gallop', 6, () => ({ move: GO, run: true })],
  ['walk, half stick', 6, () => ({ move: [0, -0.35] })], ['walk, upright', 6, () => ({ move: GO, upright: true })], ['run, upright', 6, () => ({ move: GO, run: true, upright: true })],
  ['turning', 8, (t) => ({ move: [Math.sin(t * 1.3), -Math.cos(t * 1.3)] })], ['gallop, turning', 8, (t) => ({ move: [Math.sin(Math.sin(t * 1.1)), -Math.cos(Math.sin(t * 1.1))], run: true })],
  ['start and stop', 8, (t) => ({ move: t % 2.6 < 1.4 ? GO : [0, 0], run: true })], ['rise and drop', 8, (t) => ({ move: [0, 0], upright: Math.floor(t / 1.5) % 2 === 1 })],
];
let bad = 0;
const head = () => { const b = wolf.inside().rig, h = b.bones[b.index.head]; return h.at[1]; };
for (const dt of [1 / 60, 1 / 30]) {
  console.log(Math.round(1 / dt) + ' pictures a second');
  for (const [name, seconds, input] of WAYS) {
    wolf.place(0, 0, 0);
    let slid = 0, missSum = 0, missMax = 0, n = 0, air = 0, all = 0, prev = null, lo = 9, hi = 0; const lands = [];
    for (let i = 0; i < seconds / dt; i++) {
      step(dt, input(i * dt));
      const s = wolf.state, now = s.limbs.map((l) => ({ on: l.t >= 1 && !(l.hand && s.upright > 0.5), at: l.at.slice(), miss: l.miss || 0 }));
      now.forEach((l, k) => {
        if (l.on && prev && prev[k].on) slid = Math.max(slid, Math.hypot(l.at[0] - prev[k].at[0], l.at[2] - prev[k].at[2]));
        if (l.on && prev && !prev[k].on && k === 2) lands.push(l.at);
        if (l.on && i * dt > 1.5) { missSum += l.miss; missMax = Math.max(missMax, l.miss); n++; }
      });
      if (i * dt > 3) { all++; if (!now.some((l) => l.on)) air++; lo = Math.min(lo, head()); hi = Math.max(hi, head()); }
      prev = now;
    }
    if (slid > 0.001 || missMax > 0.05) bad++;
    const strides = lands.slice(-5).map((p, i, a) => (i ? Math.hypot(p[0] - a[i - 1][0], p[2] - a[i - 1][2]) : 0)).slice(1);
    const stride = strides.length > 2 ? strides.reduce((a, b) => a + b, 0) / strides.length : 0;
    console.log(' ', name.padEnd(17), '| planted moved', (slid * 1000).toFixed(1), 'mm | drawn off its place: mean', ((missSum / (n || 1)) * 1000).toFixed(1), 'mm, most', (missMax * 1000).toFixed(0).padStart(2), 'mm | stride', stride.toFixed(2),
      'm | in the air', Math.round((air / all) * 100) + '%', '| head up and down', ((hi - lo) * 100).toFixed(0), 'cm');
  }
}
/* The game's own numbers: speed, and seconds to reach it and to stand again. */
console.log('Pace');
for (const [name, input, speed, most] of [['trot', { move: GO }, 4.1, 0.7], ['gallop', { move: GO, run: true }, 11.5, 1.2], ['upright', { move: GO, upright: true }, 2.1, 0.5], ['upright run', { move: GO, upright: true, run: true }, 5.4, 0.9]]) {
  wolf.place(0, 0, 0);
  const dt = 1 / 120; for (let t = 0; t < 2; t += dt) step(dt, { move: [0, 0], upright: input.upright });
  let up = 0, down = 0, z = 0;
  for (; up < 5 && wolf.state.speed < speed * 0.98; up += dt) step(dt, input);
  for (let t = 0; t < 2; t += dt) step(dt, input);
  const top = wolf.state.speed; z = wolf.state.z;
  for (; down < 5 && wolf.state.speed > 0.05; down += dt) step(dt, { move: [0, 0], upright: input.upright });
  const ok = Math.abs(top - speed) < 0.1 && up < most && down < 1.2; if (!ok) bad++;
  console.log(' ', name.padEnd(12), top.toFixed(1), 'm/s after', up.toFixed(2), 's, stands after', down.toFixed(2), 's and', Math.abs(wolf.state.z - z).toFixed(1), 'm', ok ? '' : '  NOT THE PACE ASKED FOR');
}
console.log(bad ? bad + ' failed' : 'all well');
process.exitCode = bad ? 1 : 0;
