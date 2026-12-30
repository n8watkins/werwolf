/* The pause page: how he is, what he knows, what he has learnt and what is closed to him. It says only what is true at that moment, and it never says what to do.
 * WW.pause.holds(s) is the list of what holds him now, WW.pause.show writes the page. The settings stand in one element, #settings: WW.pause.settings(box) puts it into another page, and showing the pause page takes it back. */
(function (root) {
  const WW = root.WW, $ = (id) => document.getElementById(id);
  const WELL = 'Nobody is after him, and nothing weighs on him.';
  /* [sign, name, line, how long it lasts, bad]. The words follow the rules they speak of: guards.js, body.js, night.js and crowd.js. */
  function holds(s) {
    const p = s.player, l = [], put = (sign, name, line, lasts, bad) => l.push({ sign, name, line, lasts, bad: !!bad }); if (s.lane || s.story) return l; const k = p.hp / WW.maxHp(p), night = s.mode === 'night', starves = night && WW.starving(p) > 0;
    if (p.hunted > 0) put('lantern', 'Hunted', 'The watch is after him in these streets.', 'Until they lose him', true);
    if (k < 0.5) put('gashes', k < 0.3 ? 'Badly hurt' : 'Hurt', starves ? 'No wound closes while he starves.' : 'His wounds close while he is fed.', '', true);
    if (p.tired) put('lungs', 'Winded', 'He cannot run or leap.', 'A few breaths more', true);
    if (starves) put('belly', 'Starving', 'No wound closes. Every blow is harder.', 'Until he eats', true); else if (night && p.hunger >= 60) put('belly', p.hunger >= 85 ? 'Very hungry' : 'Hungry', p.hunger >= 85 ? 'Wounds hardly close.' : 'Wounds close slowly.', 'Until he eats');
    if ((s.strays || []).some((o) => o.kind === 'dog' && o.mode === 'kin' && o.hp !== 0)) put('dog', 'Dogs follow him', 'They answered his howl. They do not bark at him.', 'A short while');
    return l;
  }
  /* What he can press, on the page itself: [the line in the list of main.js, what it is called here]. What nobody finds by himself comes first. */
  const WOLF = [['Hunt, on and off', 'Hunt: see who is near, their hearts and the scent they leave'], ['Howl', 'Howl'], ['Lock on, let go', 'Lock on'], ['Dash, nothing hits you', 'Dash'], ['Claw, three in a row', 'Claw'], ['Charge: lunge, spin or slam', 'Charged blow'], ['Bite and hold', 'Bite and hold'], ['Shake who is in your jaws', 'Shake them'], ['Eat what is down', 'Eat, or grab'], ['Drag them by the leg', 'Drag'], ['Speak out of the dark', 'Speak, unseen'], ['Sprint', 'Sprint'], ['High leap', 'High leap'], ['Creep, let go of a wall', 'Creep, let go'], ['Stand up or drop down', 'Stand upright'], ['Change shape', 'Change shape'], ['Map', 'Map'], ['The next enemy', 'Next enemy']];
  const MAN = [['Talk, and listen', 'Talk'], ['Sprint', 'Run'], ['High leap', 'High leap'], ['Creep, let go of a wall', 'Creep, let go'], ['Change shape', 'Change shape'], ['Day or night', 'Day or night'], ['Map', 'Map']];
  const keys = (s, press) => (s.player.form === 'wolf' ? WOLF : MAN).filter((k) => !(s.story && ['Change shape', 'Day or night'].includes(k[0]))).map(([n, t]) => [t, press(n)]).filter((k) => k[1]);
  const clock = (t) => { t = Math.max(0, Math.ceil(t)); return ((t / 60) | 0) + ':' + String(t % 60).padStart(2, '0'); };
  const until = (s) => (s.lane || s.story ? '' : s.mode === 'night' ? clock(s.night.length - s.night.t) + ' to dawn' : 'By day');
  const home = () => { const box = document.querySelector('#pause .do'), e = $('settings'); if (box && e && e.parentNode !== box) box.append(e); };
  /* o: { node(tag, text, class), picture(file, class), press(line of the list of keys) } from main.js. The pictures are fetched now and not before. */
  function show(s, o) {
    home(); const I = WW.instincts, F = WW.forge, free = !s.lane && !s.story, l = holds(s), icon = (k, tone, r, level) => { const e = o.node('img', '', 'sign'); e.alt = ''; if (F) e.src = F.icon(k, tone, r, level); return e; }; $('until').textContent = until(s); $('how').hidden = !free;
    const press = o.press && !s.lane ? keys(s, o.press) : []; $('binds').hidden = !press.length; $('binds').replaceChildren(...press.map(([t, k]) => { const n = o.node('li', '', /^Hunt/.test(t) ? 'hunt' : ''); n.append(o.node('kbd', k), o.node('span', t)); return n; }));
    $('holds').hidden = !l.length; $('holds').replaceChildren(...l.map((h) => { const n = o.node('li', '', h.bad ? 'bad' : ''); n.append(icon(h.sign, h.bad ? 'bad' : 'bone', 17, WW.hunger ? WW.hunger(s.player) : 0), o.node('b', h.name), o.node('span', h.line), o.node('i', h.lasts)); return n; })); $('well').hidden = !free || !!l.length; $('well').textContent = l.length ? '' : WELL;
    const said = (WW.lead ? WW.lead.says(s) : []).concat(I ? I.heard(s) : []); $('known').hidden = !said.length; $('known').replaceChildren(...said.map((t) => o.node('p', t)));
    const has = I ? I.mine(s) : [], shut = I && s.instincts && !s.lane ? s.instincts.shut.map((q) => Object.assign({ who: q.who }, I.LIST.find((v) => v.id === q.id))) : [];
    $('own').hidden = !has.length; $('own').replaceChildren(...has.map((q) => { const n = o.node('li', ''); n.append(o.node('b', q.name), o.node('span', q.line), o.picture(q.id + '-s')); return n; }));
    $('shut').hidden = !shut.length; $('shut').replaceChildren(...shut.map((q) => { const n = o.node('li', ''); n.append(o.node('b', q.name), o.node('span', 'Closed to Tom for good.'), o.picture(q.id + '-s')); return n; })); $('ownh').hidden = !has.length && !shut.length;
  }
  WW.pause = { holds, keys, show, until, WELL, settings(box) { const e = $('settings'); if (e && box) box.append(e); return e; } };
})(typeof globalThis !== 'undefined' ? globalThis : window);
