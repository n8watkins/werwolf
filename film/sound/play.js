// node sound/play.js LIST.json OUT.wav : plays a list of sounds into a file, with the sounds the game already has. Needs no browser.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../../sandbox/js/audio.js'), 'utf8'), { filename: 'audio.js' });
const audio = globalThis.WW.audio, kinds = Object.fromEntries(audio.names()), [, , from, to] = process.argv;
const RATE = 48000, { seconds, sounds } = JSON.parse(fs.readFileSync(from, 'utf8')), N = seconds * RATE, L = new Float32Array(N), R = new Float32Array(N);

for (const s of sounds) {
  assert(kinds[s.name], `the game has no sound "${s.name}"`); assert((s.i || 0) < kinds[s.name], `${s.name} has only ${kinds[s.name]} kinds`); assert(s.at >= 0 && s.at + (s.long || 0) <= seconds, `${s.name} at ${s.at} does not fit`);
  const d = audio.sound(s.name, s.i || 0), runs = s.name[0] === '~', step = (d.rate / RATE) * (s.rate || 1), n = Math.floor(runs ? s.long * RATE : (d.length - 1) / step), start = Math.round(s.at * RATE);
  const k = 1 - Math.exp((-2 * Math.PI * 9000 * (1 - (s.dull || 0)) ** 2.2) / RATE), a = ((s.pan || 0) + 1) * Math.PI / 4, l = Math.cos(a) * 1.414, r = Math.sin(a) * 1.414;
  for (let j = 0, y = 0; j < n && start + j < N; j++) {
    const p = j * step, q = Math.floor(p), x = d[q % d.length] + (d[(q + 1) % d.length] - d[q % d.length]) * (p - q), t = j / RATE, fade = runs ? Math.min(1, t / s.in, (n / RATE - t) / s.out) : 1;
    y += k * (x - y); L[start + j] += y * s.vol * fade * l; R[start + j] += y * s.vol * fade * r;
  }
}

let peak = 0; for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const g = 0.8 / peak, b = Buffer.alloc(44 + N * 4), out = Math.round(RATE * 0.03);
b.write('RIFF', 0); b.writeUInt32LE(36 + N * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { const f = g * Math.min(1, (N - i) / out); b.writeInt16LE(Math.round(L[i] * f * 32767), 44 + i * 4); b.writeInt16LE(Math.round(R[i] * f * 32767), 46 + i * 4); }
fs.writeFileSync(to, b); console.log(`${path.basename(to)}: ${seconds} s, ${sounds.length} sounds, turned up ${g.toFixed(2)} times`);
