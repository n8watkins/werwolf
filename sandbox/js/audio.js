/* Four sounds and nothing else: a heartbeat, a cough, a hum and a bell. */
(function (root) {
  const WW = (root.WW = root.WW || {});
  let ac = null, out = null, to = null, muted = false, noiseBuf = null;
  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    try { ac = new AC(); } catch (e) { return; }
    out = ac.createGain(); out.gain.value = muted ? 0 : 0.6; out.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function env(vol, attack, hold, t) {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold); g.connect(to || out);
    return g;
  }
  function tone(type, f0, f1, vol, attack, hold, delay) {
    const t = ac.currentTime + (delay || 0), o = ac.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + attack + hold);
    o.connect(env(vol, attack, hold, t)); o.start(t); o.stop(t + attack + hold + 0.05);
  }
  const make = {
    beat: (v) => { tone('sine', 78, 42, v * 0.9, 0.008, 0.14); tone('sine', 66, 38, v * 0.6, 0.008, 0.16, 0.17); },
    cough: (v) => {
      const t = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter();
      n.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 1.1;
      n.connect(f); f.connect(env(v * 0.9, 0.012, 0.15, t)); n.start(t); n.stop(t + 0.25);
      tone('sawtooth', 170, 95, v * 0.12, 0.01, 0.12);
    },
    hum: (v) => { tone('triangle', 196, 220, v * 0.26, 0.3, 0.75); tone('triangle', 220, 174, v * 0.24, 0.25, 0.75, 0.85); },
    bell: (v) => { [[262, 0.3, 3], [524, 0.16, 2.2], [629, 0.12, 1.7], [786, 0.08, 1.2], [1318, 0.04, 0.7]].forEach(([f, a, h]) => tone('sine', f, f * 0.998, v * a, 0.006, h)); },
  };
  /* side: -1 is to your left, 1 to your right. */
  function play(name, vol, side) {
    if (!ac || muted || ac.state !== 'running' || vol <= 0.02) return;
    to = null; if (side && ac.createStereoPanner) { to = ac.createStereoPanner(); to.pan.value = Math.max(-1, Math.min(1, side)); to.connect(out); }
    make[name](Math.min(1, vol)); to = null;
  }
  /* Called after every step of the rules with what just happened, and where you are looking. */
  function hear(s, yaw) {
    const p = s.player;
    for (const f of s.fx) {
      const dx = f.x === undefined ? 0 : f.x - p.x, dy = f.x === undefined ? 0 : f.y - p.y, d = Math.hypot(dx, dy), near = Math.max(0, 1 - d / 640), side = d > 20 ? Math.sin(Math.atan2(dy, dx) - yaw) * 0.8 : 0;
      if (f.k === 'bell') play('bell', 1); else if (f.k === 'cough' || f.k === 'hum') play(f.k, near * near, side);
    }
  }
  function toggle() { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.6; return muted; }
  WW.audio = { start, play, hear, toggle, isMuted: () => muted };
})(window);
