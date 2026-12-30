/* The script's lines, spoken. One file each in art/voices/: a stand-in voice now (CREDITS.md there), a recording later, in the same place.
 * Nothing in the rules asks for a voice. After each step this looks at which words are shown (the voice in his head, what somebody says, a conversation) and says the ones the script has.
 * audio.js hands it the loudspeaker (join) and calls it with its own steps (hear), so a pause, the volume and "sound off" cover it. A clip is fetched when its words are first shown, or a moment before. Missing or late: the words stand alone.
 * A page opened from the disk may not fetch a file, nor pass one it plays through the loudspeaker's graph: there each clip is a plain <audio> element, quieter from further off, but not to one side and not dulled. */
(function (root) {
  const WW = (root.WW = root.WW || {});
  const { min, max, hypot, atan2, sin, cos } = Math, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const DIR = 'art/voices/', FADE = 0.1, LATE = 1.2, KEEP = 24; // s to let a voice go; a clip that comes later than LATE after its words stays unsaid; so many are kept unpacked
  const HEAD = 0.9, WOLF = 0.8, FOLK = 1, REACH = 420, HUSH = 0.55; // how loud each is; how far off somebody is half as loud; what is left of the town while the voice in his head speaks
  const PLAIN = 0.55, IDLE = 300; // from the disk there is no graph: the loudness audio.js gives everything; and ms without a step before a voice waits
  const SILENT = /^thing-|-thing$/; // the names of things, read off a card
  const EITHER = /^street-|^(?!head-)[a-z]+-home-/; // a woman or a man of the town says these: a clip for each. 'head-home-' is the voice in his head, on his own house
  const LED = { ingram: 'clerk', wilkin: 'wilkin', alwin: 'alwin' }; // whose name {led} is in each one's lines (names.js)

  /* The one place that says which file holds a line. part: which sentence of a line shown in two (0: it is shown whole). sex: 'f' or 'm', for EITHER. */
  const clip = (id, part, sex) => id + (part ? '.' + part : '') + (EITHER.test(id) ? '.' + (sex || 'm') : '');
  const file = (id, part, sex) => DIR + clip(id, part, sex) + '.mp3';

  /* Every line that is spoken, by the words it is shown in. */
  let table = null;
  function index() {
    if (table) return table; const W = WW.script, N = WW.names.STORY; table = new Map();
    for (const id in W.LINES) {
      if (SILENT.test(id)) continue; const led = N[LED[id.split('-')[0]]], all = /-home-/.test(id) ? W.pieces(W.LINES[id]) : [W.LINES[id]];
      all.forEach((q, i) => { const text = W.put(q, { led: led && led.first }); table.set(text, { id, part: all.length > 1 ? i + 1 : 0, text }); });
    }
    return table;
  }
  /* The lines on the page now. key: the same as long as the same words stay up. A conversation counts for more than what is called out, and that for more than a prayer in the street. */
  function shown(s) {
    const T = index(), l = [], add = (text, by, hold, card) => { const e = T.get(text); if (e) l.push({ key: by + '|' + (card === undefined ? '' : card) + '|' + text, e, by, hold, rank: card !== undefined ? 3 : /^street-/.test(e.id) ? 1 : 2 }); };
    if (!s.lane && s.voice && s.voice.word) add(s.voice.word.text, 'head', s.voice.word);
    for (const q of s.said) add(q.text, q.id, q);
    if (s.talk) add(s.talk.lines[s.talk.i], s.talk.id, null, s.talk.i);
    return l;
  }

  // ---- Who speaks, and from where
  const body = (s, id) => s.people.find((q) => q.id === id) || s.guards.find((q) => q.id === id) || null;
  function sex(s, id) {
    const o = body(s, id), F = WW.mod && WW.mod.crowd && WW.mod.crowd.plan().folk, k = F && (!o || o.name) && F.at(id);
    return (k ? k.sex === 'f' : !!o && /wife/.test(o.kind || '')) ? 'f' : 'm';
  }
  /* As every other sound of the street comes (audio.js, at): quieter and duller with distance, to the side it is on, dull through a wall. */
  function place(f) {
    const E = rig.ear, dx = f.x - E.x, dy = f.y - E.y, d = hypot(dx, dy, ((f.z || 0) - E.z) * 0.6), a = atan2(dy, dx) - E.yaw, G = WW.geo;
    let vol = 1 / (1 + (d / REACH) ** 1.7), dull = clamp(d / (REACH * 12), 0, 0.6) + (d > 30 ? max(0, -cos(a)) * 0.12 : 0);
    if (d > 110 && G && G.sees && !G.sees(E.x, E.y, E.z + 60, f.x, f.y, (f.z || 0) + 60)) { vol *= 0.72; dull += 0.24; }
    return { vol, pan: d > 4 ? sin(a) * min(1, hypot(dx, dy) / 90) * 0.85 : 0, top: 9000 * (1 - min(dull, 0.84)) ** 2.2 };
  }

  // ---- The clips
  let rig = null, cache = new Map(), cur = null, seen = new Set(), game = null, card = null, last = 0, on = true, town = 1, idle = 0;
  /* rig: {ac, to: where a voice goes, town: the loudness of everything else, room: the echo, ear: {x, y, z, yaw}, load(url): for a test}. null: there is no sound any more. */
  function join(r) { if (cur && cur.src && cur.src.pause) cur.src.pause(); cur = null; rig = r; cache = new Map(); seen = new Set(); game = card = null; town = 1; }
  const disk = () => !rig.load && !!root.location && root.location.protocol === 'file:';
  function element(url, c) { const e = new root.Audio(); e.preload = 'auto'; e.onloadedmetadata = () => { c.buf = { duration: e.duration, el: e }; }; e.onerror = () => { c.bad = true; }; e.src = url; }
  function load(url) {
    let c = cache.get(url); if (c) { cache.delete(url); cache.set(url, c); return c; }
    c = { buf: null, bad: false }; cache.set(url, c); if (cache.size > KEEP) cache.delete(cache.keys().next().value);
    const ac = rig.ac, get = rig.load || ((u) => root.fetch(u).then((r) => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.arrayBuffer(); }).then((b) => ac.decodeAudioData(b)));
    try { if (disk()) element(url, c); else get(url).then((b) => { c.buf = b; }, () => { c.bad = true; }); } catch (e) { c.bad = true; } // a voice that does not arrive is no error
    return c;
  }
  const fileFor = (s, q) => file(q.e.id, q.e.part, EITHER.test(q.e.id) ? sex(s, q.by) : '');

  // ---- Saying them
  /* Everything that changes with where he and the speaker stand: says how loud, and turns the side and the dullness, at once (first) or gliding. */
  function level(s, c, now, first) {
    if (c.by === 'head' || c.by === 'wolf') return c.by === 'head' ? HEAD : WOLF;
    const o = body(s, c.by); if (!o) return FOLK * 0.8; const P = place(o), put = (p, v) => (first ? (p.value = v) : p.setTargetAtTime(v, now, 0.05));
    if (c.f) put(c.f.frequency, max(260, P.top)); if (c.pan) put(c.pan.pan, clamp(P.pan, -1, 1));
    return FOLK * P.vol;
  }
  const plain = (s, c, now) => clamp(level(s, c, now) * PLAIN, 0, 1);
  /* From c.off seconds into the clip, at time t (from the disk: at once, as whatever it takes the place of has stopped). */
  function sound(s, c, now, t) {
    if (c.buf.el) { const e = (c.src = c.buf.el); c.f = c.pan = null; c.t0 = c.at = now; e.volume = plain(s, c, now); e.currentTime = c.off; const r = e.play(); if (r && r.catch) r.catch(() => {}); return; }
    const ac = rig.ac, src = ac.createBufferSource(), g = ac.createGain(); src.buffer = c.buf; src.connect(g); let tail = g; c.f = c.pan = null;
    if (c.by !== 'head' && c.by !== 'wolf') { // the voice in his head is close and dry and in the middle, and so is his own
      c.f = ac.createBiquadFilter(); c.f.type = 'lowpass'; c.f.Q.value = 0.3; tail.connect(c.f); tail = c.f;
      if (ac.createStereoPanner) { c.pan = ac.createStereoPanner(); tail.connect(c.pan); tail = c.pan; }
    }
    if (c.by === 'wolf' && rig.room) { const w = ac.createGain(); w.gain.value = 0.1; g.connect(w); w.connect(rig.room); }
    tail.connect(rig.to); c.src = src; c.g = g; c.t0 = t; c.at = now; g.gain.value = level(s, c, now, true); src.start(t, c.off);
  }
  /* Lets a voice go, within a tenth of a second. */
  function quiet(c, now) { if (!c || !c.src) return; try { if (c.src.pause) c.src.pause(); else { c.g.gain.cancelScheduledValues(now); c.g.gain.setTargetAtTime(0, now, FADE / 5); c.src.stop(now + FADE); } } catch (e) { /* it had ended by itself */ } c.src = null; }
  function hush(want, now) { if (!rig || !rig.town || want === town) return; town = want; rig.town.gain.setTargetAtTime(want, now, want < 1 ? 0.08 : 0.3); }
  function stop() { if (!rig) return; const now = rig.ac.currentTime; quiet(cur, last || now); cur = null; hush(1, last || now); }

  /* After every step of the rules, with audio.js's clock. */
  function hear(s, now) {
    if (!rig) return; const gap = now - last; last = now;
    if (s !== game) { quiet(cur, now); cur = null; seen = new Set(); card = null; game = s; }
    if (!on) { quiet(cur, now); cur = null; hush(1, now); return; }
    /* Back from a pause: it goes on where it was when the steps stopped. */
    if (cur && cur.src && gap > 0.3) { cur.off += max(0, cur.at - cur.t0); quiet(cur, now); if (cur.off < cur.dur - 0.05) sound(s, cur, now, now + 0.03); else cur = null; }
    const list = shown(s), keys = new Set(list.map((q) => q.key)), here = cur && list.find((q) => q.key === cur.key);
    if (cur && !here) { quiet(cur, now); cur = null; } // its words are gone: no voice without them
    if (cur && cur.src && now - cur.t0 >= cur.dur - cur.off) cur = null; // said
    let next = null; for (const q of list) if (!seen.has(q.key) && (!next || q.rank > next.rank)) next = q; seen = keys;
    /* A new line takes the place of the one being said, except that nothing lesser cuts it off, and one prayer does not cut off another. */
    if (next && (!cur || next.rank > cur.rank || (next.rank === cur.rank && cur.rank > 1))) {
      const o = next.by === 'head' || next.by === 'wolf' ? null : body(s, next.by);
      if (!o || place(o).vol > 0.04) { const after = cur && cur.src ? FADE : 0; quiet(cur, now); cur = { key: next.key, by: next.by, rank: next.rank, name: clip(next.e.id, next.e.part, EITHER.test(next.e.id) ? sex(s, next.by) : ''), clip: load(fileFor(s, next)), age: 0, off: 0, after, src: null, hold: next.hold }; }
    } else if (cur && here) cur.hold = here.hold; /* the rules may put the same words up anew */
    if (cur && !cur.src) { cur.age += clamp(gap, 0, 0.1); if (cur.clip.buf && cur.age <= LATE) { cur.buf = cur.clip.buf; cur.dur = cur.buf.duration; sound(s, cur, now, now + cur.after); } else if (cur.clip.bad || cur.age > LATE) cur = null; }
    if (cur && cur.src) {
      cur.at = now; const e = cur.src.pause ? cur.src : null; if (e) { e.volume = plain(s, cur, now); clearTimeout(idle); idle = setTimeout(() => e.pause(), IDLE); /* no more steps: a pause, or sound off */ } else if (cur.by !== 'head' && cur.by !== 'wolf') cur.g.gain.setTargetAtTime(level(s, cur, now), now, 0.05);
      if (cur.hold) cur.hold.t = max(cur.hold.t, cur.dur - cur.off - max(0, now - cur.t0) + 0.1); // the words stay as long as they are being said
    }
    hush(cur && cur.src && cur.by === 'head' ? HUSH : 1, now);
    /* A moment before: all of a conversation when it opens, and what the voice is waiting to say. */
    if (s.talk && s.talk.lines !== card) { card = s.talk.lines; for (const text of card.slice(0, 8)) { const e = index().get(text); if (e) load(file(e.id, e.part, EITHER.test(e.id) ? sex(s, s.talk.id) : '')); } }
    const tale = s.voice && s.voice.tale; if (tale && tale.id && !SILENT.test(tale.id)) load(file(tale.id));
  }
  WW.voice = { join, hear, stop, clip, file, index, shown, EITHER, SILENT, get on() { return on; }, set on(v) { on = !!v; if (!on) stop(); }, get now() { return cur ? { name: cur.name, by: cur.by, playing: !!cur.src } : null; } };
})(typeof window !== 'undefined' ? window : globalThis);
