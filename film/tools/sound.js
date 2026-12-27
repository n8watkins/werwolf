// node tools/sound.js : plays data/sounds.json into public/sound.wav, with the sounds the game already has. Needs no browser.
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url)), read = (p) => JSON.parse(fs.readFileSync(here(p)));
vm.runInThisContext(fs.readFileSync(here('../../sandbox/js/audio.js'), 'utf8'), { filename: 'audio.js' });
const audio = globalThis.WW.audio, kinds = Object.fromEntries(audio.names());

const RATE = 48000, { shots } = read('../data/shots.json'), list = read('../data/sounds.json').shots;
const total = shots.reduce((a, s) => a + s.seconds, 0), N = total * RATE, L = new Float32Array(N), R = new Float32Array(N);

let start = 0;
for (const shot of shots) {
  for (const s of list[shot.id] || []) {
    if (!kinds[s.name]) throw new Error(`the game has no sound "${s.name}"`);
    const d = audio.sound(s.name, (s.i || 0) % kinds[s.name]), runs = s.name[0] === '~', step = (d.rate / RATE) * (s.rate || 1);
    const n = Math.floor(runs ? s.long * RATE : (d.length - 1) / step), from = Math.round((start + s.at) * RATE), end = (start + shot.seconds) * RATE;
    const k = 1 - Math.exp((-2 * Math.PI * 9000 * (1 - (s.dull || 0)) ** 2.2) / RATE), a = ((s.pan || 0) + 1) * Math.PI / 4, l = Math.cos(a) * 1.414, r = Math.sin(a) * 1.414;
    let y = 0;
    for (let j = 0; j < n && from + j < end; j++) {
      const p = j * step, q = Math.floor(p), x = d[q % d.length] + (d[(q + 1) % d.length] - d[q % d.length]) * (p - q);
      y += k * (x - y);
      const t = j / RATE, fade = runs ? Math.min(1, t / (s.in || 0.02), (n / RATE - t) / (s.out || 0.02)) : 1;
      L[from + j] += y * s.vol * fade * l; R[from + j] += y * s.vol * fade * r;
    }
  }
  start += shot.seconds;
}

let peak = 0; for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const g = peak > 0.89 ? 0.89 / peak : 1, b = Buffer.alloc(44 + N * 4);
b.write('RIFF', 0); b.writeUInt32LE(36 + N * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { b.writeInt16LE(Math.round(L[i] * g * 32767), 44 + i * 4); b.writeInt16LE(Math.round(R[i] * g * 32767), 46 + i * 4); }
fs.mkdirSync(here('../public'), { recursive: true }); fs.writeFileSync(here('../public/sound.wav'), b);
console.log(`sound.wav: ${total} s, loudest ${(peak * g).toFixed(2)}`);
