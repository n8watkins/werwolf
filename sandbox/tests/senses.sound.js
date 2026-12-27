// node senses.sound.js <copy> : plays a whole night by itself into a file instead of a loudspeaker, and looks at the result. No clipping, no silence, nothing that piles up.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), dir = path.resolve(process.argv[2] || '.'), SECS = +(process.argv[3] || 40), wav = process.argv[4];
const PARTS = {
  night: (s, i) => ({ x: Math.cos(i * 0.004), y: Math.sin(i * 0.004), run: i % 600 < 380, jump: i % 240 > 200, attack: i % 97 === 0, heavy: i % 331 === 0, dodge: i % 401 === 0, use: i % 200 > 150, aim: 0 }),
  market: (s, i) => ({ x: Math.cos(i * 0.01) * 0.5, y: Math.sin(i * 0.01) * 0.5, run: false }), wood: (s, i) => ({ x: Math.cos(i * 0.003), y: 0.4 * Math.sin(i * 0.01), run: i % 900 > 400 }), still: () => ({}), starving: (s, i) => ({ x: 1, y: 0, run: i % 300 < 100 }) };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 320, height: 200 } }); p.on('pageerror', (e) => console.log('PAGE ERROR', e.stack.split('\n').slice(0, 3).join(' | '))); p.on('console', (m) => { if (!/GL Driver/.test(m.text())) console.log('console', m.text()); });
  await p.goto('file://' + dir + '/index.html'); await p.waitForTimeout(300);
  for (const [name, bot] of Object.entries(PARTS)) {
    const r = await p.evaluate(async ([name, src, SECS, wav]) => {
      window.requestAnimationFrame = () => 0; const bot = (0, eval)('(' + src + ')'), S = WW.world.spots, day = name === 'market', s = WW.sim.newGame(11, { mode: day ? 'day' : 'night', form: day ? 'man' : 'wolf' }), q = s.player; if (name === 'market') { q.x = q.px = S.market.x - 300; q.y = q.py = S.market.y - 100; } if (name === 'wood') { q.x = q.px = 3700; q.y = q.py = 6700; q.z = q.pz = WW.geo.floorAt(3700, 6700, 300); } if (name === 'starving') q.hunger = 85;
      const rate = 22050, oc = new OfflineAudioContext(2, SECS * rate, rate); let t = 0; WW.audio.start(oc, () => t); const heard = {}, fx = {}; let hearMs = 0, worst = 0, stepped = 0, v = 0, vm = 0;
      for (let i = 0; i < SECS * 60; i++) { t = i / 60; q.hp = Math.max(q.hp, 40); WW.sim.step(s, bot(s, i)); for (const f of s.fx) fx[f.k] = (fx[f.k] || 0) + 1; const a = performance.now(); WW.audio.hear(s, 0); const d = performance.now() - a; hearMs += d; worst = Math.max(worst, d); stepped++; const n = WW.audio.voices; v += n; vm = Math.max(vm, n); }
      const x = await oc.startRendering(), L = x.getChannelData(0), R = x.getChannelData(1), sec = []; let peak = 0, over = 0, side = 0; for (let k = 0; k < SECS; k++) { let e = 0; for (let j = k * rate; j < (k + 1) * rate; j++) { const m = Math.max(Math.abs(L[j]), Math.abs(R[j])); if (m > peak) peak = m; if (m > 0.985) over++; e += (L[j] * L[j] + R[j] * R[j]) / 2; side += Math.abs(L[j] - R[j]); } sec.push(Math.sqrt(e / rate)); }
      const out = { name, peak: +peak.toFixed(3), over, quietest: +Math.min(...sec).toFixed(4), loudest: +Math.max(...sec).toFixed(3), mean: +(sec.reduce((a, c) => a + c, 0) / SECS).toFixed(4), side: +(side / L.length).toFixed(4), voicesMean: +(v / stepped).toFixed(1), voicesMost: vm, hearMs: +(hearMs / stepped).toFixed(3), worstMs: +worst.toFixed(1), fx, heard };
      if (wav) { const b = new Int16Array(L.length); for (let i = 0; i < b.length; i++) b[i] = (L[i] + R[i]) * 0.5 * 32767; let z = ''; const u = new Uint8Array(b.buffer); for (let i = 0; i < u.length; i += 8192) z += String.fromCharCode(...u.subarray(i, i + 8192)); out.pcm = btoa(z); } return out;
    }, [name, bot.toString(), SECS, !!wav]);
    if (r.pcm) { const d = Buffer.from(r.pcm, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(22050, 24); h.writeUInt32LE(44100, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); fs.writeFileSync(`${wav}/${name}.wav`, Buffer.concat([h, d])); delete r.pcm; } console.log(JSON.stringify(r));
  }
  await b.close();
})();
