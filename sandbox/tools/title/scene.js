/* The title, moving: the wolf on a ridge before the moon. A shot is a place, a camera and what he does when: [second, name of an act of his own or 'howl', seconds of the howl]. */
window.T = {}; {
  const { cos, sin, PI, min, max } = Math, norm = K.v3.norm;
  const SHOTS = {
    title: { at: [8320, 5750], a: 0.42, moon: [6, 62], r: 0.9795, sun: [0.3, 0.8, 0.8], ex: 1.2, mist: 0.075, clouds: 0, cam: [10, 12, 205, 56, 46, 35], acts: [[1.8, 'listen'], [5.6, 'howl', 6.4], [13.3, 'shiver'], [15.8, 'moon']] },
  };
  let S = null, n = 0; const canvas = () => document.getElementById('game');
  function set(name) {
    S = SHOTS[name]; n = 0; K.begin({ t: 60 }); const [x, y] = S.at, z = K.geo.floorAt(x, y, 1e4), p = K.put(x, y, S.a, z), [dx, dh, dy, tx, th, fov] = S.cam; S.z = z;
    K.cam([x + dx, z + dh, y + dy], [x + tx, z + th, y], fov);
    K.light = (L) => { L.moon = norm(K.v3.sub([x + S.moon[0], z + S.moon[1], y], K.P.eye)); L.discR[0] = S.r; L.sun = norm(S.sun); [0.36, 0.44, 0.64].forEach((v, i) => { L.sunC[i] = v; }); L.exposure *= S.ex; };
    // thin mist between him and us, drifting the way the clouds go, some of it across him
    const dir = norm(K.v3.sub(K.P.at, K.P.eye)), side = norm(K.v3.cross(dir, [0, 1, 0])), rnd = (i) => { const v = sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
    K.props = () => { const t = n / 30, G = K.G; for (let i = 0; i < 26; i++) { const far = 95 + 85 * rnd(i), span = 340, u = (((rnd(i + 40) * span + t * (7 + 6 * rnd(i + 80))) % span) + span) % span, w = u - span / 2, fade = min(1, u / 60, (span - u) / 60), high = (i % 3 === 0 ? 14 : -26) + 26 * rnd(i + 120), e = K.P.eye; G.puff(e[0] + dir[0] * far + side[0] * w, e[1] + dir[1] * far + high, e[2] + dir[2] * far + side[2] * w, 34 + 26 * rnd(i + 160), [0.17, 0.215, 0.32], S.mist * fade * (0.6 + 0.6 * rnd(i + 200)), -9999, rnd(i) * 9); } };
    K.clock = 100000 + (S.clouds || 0) * 1000; p.low = 1; K.hold(3, () => { p.low = 1; p.hunted = 0; K.F.beast.wait = 0; }); K.s.prev = null;
  }
  const soft = (u) => { u = min(1, max(0, u)); return u * u * u * (u * (6 * u - 15) + 10); };
  const call = (u, secs) => (u < 0 || u > secs ? 0 : soft(u / 1.25) * soft((secs - u) / 1.5) * (1 - 0.05 * (1 - cos(2.6 * max(0, u - 1.25)))));
  let howl = 0; { const R = K.F.beast, solve0 = R.solve; R.solve = function (A, dt, f) { if (S) { A.howl = howl; const t = n / 30; A.look *= soft((t - 1.6) / 1.2) * soft((23.7 - t) / 1.2); /* he looks straight ahead where the loop closes */ } return solve0.call(this, A, dt, f); }; }
  function step() {
    const t = n / 30, p = K.s.player, R = K.F.beast;
    for (let k = 0; k < 2; k++) {
      p.low = 1; p.hunted = 0; p.howl = 0; R.wait = 0; howl = 0;
      for (const [at, what, secs] of S.acts) {
        const u = t + k / 60 - at; if (u < 0) continue;
        if (what === 'howl') howl = call(u, secs); else if (u < 1 / 60 - 1e-6) { R.only = what; R.wait = 99; }
      }
      K.s.time += 1 / 60; K.paint(1 / 60);
    }
    n++;
  }
  T.go = (name, f) => { set(name); while (n < f) step(); };
  T.take = (m) => { const o = []; for (let i = 0; i < m; i++) { step(); o.push(canvas().toDataURL('image/jpeg', 0.96)); } return o; };
  T.sheet = (name, ts) => { set(name); const W = canvas(), w = 480, h = Math.round((w * W.height) / W.width), q = min(4, ts.length), C = document.createElement('canvas'); C.width = w * q; C.height = h * Math.ceil(ts.length / q); const c = C.getContext('2d'); c.imageSmoothingQuality = 'high'; ts.forEach((t, i) => { while (n < t * 30) step(); K.paint(0); c.drawImage(W, (i % q) * w, Math.floor(i / q) * h, w, h); }); return C.toDataURL('image/jpeg', 0.92); };
}
