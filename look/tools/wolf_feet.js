/* Checks that hands and feet stay where they are planted, by playing him in node without a picture:
 *   node look/tools/wolf_feet.js
 * Prints, per way of going, how far a planted hand or foot moved and how far the drawn one was from its place. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const win = {};
const box = { window: win, Math, atob: (s) => Buffer.from(s, 'base64').toString('binary'), Float32Array, Uint8Array, Uint16Array, Uint32Array, Int16Array, Int8Array, Object, console };
win.LOOK = { light: {} }; // the shaders are not built here, only the skeleton
vm.createContext(box);
for (const f of ['wolf_mesh.js', 'wolf.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), box, { filename: f });
const wolf = win.LOOK.wolf;
// enough of the card for init() to build the skeleton
const fake = { gl: { UNSIGNED_BYTE: 0 }, G: { mesh: () => ({ update() {}, draw() {} }), program: () => ({ use() {}, u: {} }) } };

wolf.init(fake);
const street = { collide: (x, z) => [x, z] };
const WAYS = [
  ['standing', 6, () => ({ move: [0, 0] })], ['walk, all fours', 6, () => ({ move: [0, -1] })], ['run, all fours', 6, () => ({ move: [0, -1], run: true })],
  ['walk, upright', 6, () => ({ move: [0, -1], upright: true })], ['run, upright', 6, () => ({ move: [0, -1], run: true, upright: true })],
  ['turning', 8, (t) => ({ move: [Math.sin(t * 1.3), -Math.cos(t * 1.3)] })], ['rise and drop', 8, (t) => ({ move: [0, 0], upright: Math.floor(t / 1.5) % 2 === 1 })],
];
let bad = 0;
for (const [name, seconds, input] of WAYS) {
  wolf.place(0, 0, 0);
  let slid = 0, missSum = 0, missMax = 0, n = 0, steps = 0, prev = null;
  for (let i = 0; i < seconds * 60; i++) {
    wolf.update(1 / 60, Object.assign({ run: false, upright: false, camYaw: 0 }, input(i / 60)), street);
    const now = wolf.state.limbs.map((l) => ({ t: l.t, at: l.at.slice(), miss: l.miss || 0, hand: l.hand }));
    now.forEach((l, k) => {
      const planted = l.t >= 1 && !(l.hand && wolf.state.upright > 0.5);
      if (prev && prev[k].t < 1 && l.t >= 1) steps++;
      if (planted && prev && prev[k].t >= 1) slid = Math.max(slid, Math.hypot(l.at[0] - prev[k].at[0], l.at[2] - prev[k].at[2]));
      if (planted && i > 90) { missSum += l.miss; missMax = Math.max(missMax, l.miss); n++; }
    });
    prev = now;
  }
  if (slid > 0.001) bad++;
  console.log(name.padEnd(16), 'steps', String(steps).padStart(3), '| planted moved', (slid * 1000).toFixed(1), 'mm | drawn off its place: mean', ((missSum / (n || 1)) * 1000).toFixed(1), 'mm, most', (missMax * 1000).toFixed(0), 'mm');
}
process.exitCode = bad ? 1 : 0;
