/* The title, alive: a loop of 24 s filmed in the game itself (art/title/title.mp4), over the still picture it begins with (title.jpg). He breathes, listens, howls, sits down before the moon.
 * It is a film and not the game drawn behind the menu, because at that time the machine is busy building the town: a film goes on evenly meanwhile. How it was made: BUILD.md, "The title".
 * Its sound is in it, so that the howl stays with his jaws. No browser lets a page sound before the first press, so it begins silent, and at that press he howls. */
(function () {
  const WW = (window.WW = window.WW || {}), front = document.getElementById('front'); if (!front) return;
  const SRC = 'art/title/title.mp4', HOWL = 5.2, NEAR = [3, 11.5], LOUD = 0.8, AWAY = 0.4, TICK = 60; // HOWL: just before he rises. NEAR: from here to there he is about to howl, or at it. AWAY: on the pages behind the first
  let v = null, asked = false, heard = false, leapt = false, vol = 0, timer = 0;
  const less = matchMedia('(prefers-reduced-motion: reduce)'), kept = () => { try { return JSON.parse(localStorage.getItem('werwolf-set')) || {}; } catch (e) { return {}; } };
  const calm = () => { if (WW.still !== undefined) return WW.still; const k = kept().still; return typeof k === 'boolean' ? k : less.matches; }, wanted = () => !front.hidden && !document.hidden && !calm();
  const off = () => !!(WW.audio && WW.audio.isMuted && WW.audio.isMuted()), is = (k) => document.body.classList.contains(k);
  /* With its sound if the browser allows it, else without. */
  function play() {
    if (!wanted()) return; v.muted = !heard; v.volume = vol;
    const p = v.play(); if (p) p.catch(() => { if (!heard || !wanted()) return; heard = false; v.muted = true; const q = v.play(); if (q) q.catch(() => { /* the picture stays */ }); });
  }
  function tick() {
    const go = wanted(), to = go && heard && !off() ? (is('deep') || is('picking') ? AWAY : LOUD) : 0; vol = Math.max(0, Math.min(1, vol + Math.max(-0.08, Math.min(0.06, to - vol)))); if (v) v.volume = vol;
    if (go) { if (v && v.paused) play(); return; } if (vol > 0 && v && !v.paused && !document.hidden) return; // it dies away before it stops
    vol = 0; clearInterval(timer); timer = 0; if (v) { v.pause(); if (calm()) v.classList.remove('on'); }
  }
  function look() { ask(); if (v && wanted()) v.classList.add('on'); if (!timer) timer = setInterval(tick, TICK); }
  /* The first press. Whoever has waited for the game should not have to wait for his howl as well. */
  function press() {
    if (!v || heard || !wanted()) return; heard = true; play(); const t = v.currentTime; if (leapt || (t > NEAR[0] && t < NEAR[1])) return;
    leapt = true; v.classList.remove('on'); setTimeout(() => { v.addEventListener('seeked', () => v.classList.add('on'), { once: true }); v.currentTime = HOWL; }, 420);
  }
  function make(src) {
    v = document.createElement('video'); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'auto', disablePictureInPicture: true, tabIndex: -1 });
    v.addEventListener('playing', () => v.classList.add('on'), { once: true }); v.src = src; front.append(v); heard = true; play(); look();
  }
  /* The whole file first: then it goes round without a gap, also where the server cannot hand out parts of it. If it does not come, the picture stays. */
  function ask() {
    if (asked || calm()) return; asked = true; if (!/^http/.test(location.protocol)) { make(SRC); return; }
    fetch(SRC, { priority: 'low' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then((b) => make(URL.createObjectURL(b))).catch(() => { /* the picture stays */ });
  }
  for (const k of ['pointerup', 'keydown', 'click', 'touchend']) window.addEventListener(k, press, { capture: true, passive: true });
  document.addEventListener('visibilitychange', look); new MutationObserver(look).observe(front, { attributes: true, attributeFilter: ['hidden'] }); new MutationObserver(look).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  WW.title = { get film() { return v; }, get heard() { return heard; }, get loud() { return vol; } }; ask();
})();
