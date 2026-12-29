/* Strangers who have seen him. Whoever has not is an easy kill, and that is what stalking is for. Whoever has gets out of the way of a blow, pulls himself out of the jaws, and strong men come to help.
 * All of it is hardest on the first night and wears off as he grows stronger (p.might). moves.js, fight.js and crowd.js ask here. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, DT = WW.DT, { emit, noise } = WW.sim, { hypot, max, min, atan2, cos, sin, abs } = Math;
  /* The numbers of this file. Lists go by his strength. */
  const W = {
    duck: [0.55, 0.45, 0.34, 0.22], again: 5, clear: 0.35, side: 380, // how often somebody throws himself aside, not again for so many seconds, so long no blow finds him, and how hard he throws himself
    dull: { beggar: 0.4, drunk: 0.3, monk: 0.6 },  // who is slower at it
    runs: [0.8, 0.7, 0.55, 0.4],                   // how many of those who are clawed as they run keep their feet
    grip: [1, 0.8, 0.6, 0.42], stout: 1.45, bite: 0.24, breath: 5, spent: 0.4, // in the jaws: how much of his grip is gone in a second, how much faster a strong man gets out, what biting down gives back, the breath it takes, and what it is still worth without any
    arms: [2.4, 3, 3.8, 5.5],                      // held in the paws: seconds until he has kicked himself free
    kick: 4, dazed: 0.25,                          // a strong man hurts him getting loose, and for so long he can do nothing
    nerve: 0.5, near: 380, most: 2, rests: 25,     // who comes to help, from how far, how many at once, and seconds until the same one dares again
    reach: 30, wind: 0.5, over: 0.95, hit: 8, blows: 2, waits: 1.5, long: 10, // his staff: how near he comes, when it lands, when he can strike again, what it does, how often he strikes, and how long he stays when nobody needs him any more, or at all
  };
  const STOUT = ['smith', 'porter', 'carter'], stout = (o) => STOUT.includes(o.kind);
  /* Has he seen the wolf, and does he still have his wits and his legs? */
  const saw = (s, o) => o.group === 'person' && o.hp > 0 && !o.maim && !o.cut && !o.wild && !o.his && !o.mark && !s.lane && o.look !== 'child' && !o.gen && (o.mode === 'flee' ? o.fear !== 'cower' && o.fear !== 'freeze' : o.mode === 'startle' && o.t > 0.3);
  /* A blow is about to land on him: true if he is no longer there. */
  function duck(s, o, k) {
    const p = s.player, t = o.ducked === undefined ? 1e9 : s.time - o.ducked; if (t < W.clear) return !!o.aside; if (k === 'drop' || k === 'spin' || k === 'slam' || t < W.again || !saw(s, o)) return false;
    o.ducked = s.time; o.aside = 0; if (WW.rnd(s) >= W.duck[p.might] * (W.dull[o.kind] || 1)) return false;
    const a = atan2(o.y - p.y, o.x - p.x), first = o.id % 2 ? 1 : -1, to = [first, -first].map((k) => a + k * 1.25).find((b) => geo.clear(o.x + cos(b) * 46, o.y + sin(b) * 46, o.r, o.z || 0, 40)); if (to === undefined) return false; // with his back to a wall he cannot
    o.aside = 1; o.kx = cos(to) * W.side; o.ky = sin(to) * W.side; o.path = null; emit(s, 'dodge', { x: o.x, y: o.y, z: (o.z || 0) + 30, id: o.id }); return true;
  }
  /* How hard somebody will pull when the jaws close on him; 0: not at all. */
  const fights = (s, o) => (saw(s, o) ? W.grip[s.player.might] * (stout(o) ? W.stout : 1) / WW.knack(s, 'jaws', C.instincts.jaws.held, 1) : 0);
  /* One step of that. a.grip is what is left of his hold, 1 to 0; every press bites down again. True: he is out. */
  function wrest(s, a, inp) {
    const p = s.player; a.grip -= a.fight * DT; if (inp.attack || inp.heavy) { a.grip = min(1, a.grip + W.bite * (p.stamina > W.breath ? 1 : W.spent)); WW.mod.body.spend(p, W.breath); } return a.grip <= 0;
  }
  /* He is out of the jaws, bleeding, or out of the paws, whole, and runs. */
  function loose(s, o, bitten) {
    const p = s.player; if (o.hp <= 0) return; o.stagger = 0; o.held = 0; o.fear = 'run'; o.from = [p.x, p.y]; o.gen = 0; o.door = null; o.ducked = s.time; o.aside = 1; if (!o.air) { o.mode = 'flee'; o.act = 'run'; o.t = 0; } if (bitten) { o.hp = min(o.hp, 5); o.cut = max(s.time, 0.01); s.stains.push({ x: o.x, y: o.y, z: o.z || 0, r: 7, t: 60 }); }
    emit(s, 'loose', { x: o.x, y: o.y, z: (o.z || 0) + 40, id: o.id, bitten: !!bitten }); emit(s, 'scream', { x: o.x, y: o.y, z: (o.z || 0) + 60, id: o.id }); noise(s, o.x, o.y, 520, 'scream', o.id);
    if (stout(o)) WW.hurtPlayer(s, W.kick, o, { push: 90, stun: W.dazed }); else p.stun = max(p.stun || 0, W.dazed);
  }
  /* Whom he has in his jaws or paws, or eats: somebody to come and help. */
  function busy(s) { const p = s.player, id = p.attack && p.attack.chomp ? p.attack.id : p.eat ? p.eat.id : p.hold ? p.hold.id : p.drag ? p.drag.id : 0; return id ? s.people.find((o) => o.id === id) || s.guards.find((o) => o.id === id) || null : null; }
  /* Does this one take heart, snatch up a staff and come? */
  function comes(s, o, d) {
    if (d > W.near || (s.frame + o.id) % 10 || !stout(o) || o.nerve < W.nerve || !saw(s, o) || o.stood > s.time - W.rests || s.player.might > 2) return false; const v = busy(s); if (!v || v === o) return false;
    let n = 0; for (const q of s.people) if (q.fear === 'stand' && q.mode === 'flee') n++; return n < W.most && geo.sees(o.x, o.y, (o.z || 0) + 60, s.player.x, s.player.y, s.player.z + 40);
  }
  /* One step of his courage. go(speed) lets him run to the wolf; false: it has left him. */
  function stand(s, o, dt, d, go) {
    const p = s.player; o.alone = busy(s) ? 0 : (o.alone || 0) + dt; if (o.swing === undefined) o.swing = -1;
    if (o.swing < 0) { if (o.blows >= W.blows || o.alone > W.waits || o.t > W.long || d > W.near * 1.5 || abs((o.z || 0) - p.z) > 50) { o.stood = s.time; o.swing = undefined; return false; } if (d > p.r + o.r + W.reach) { o.act = 'run'; go(C.people.run); return true; } o.swing = 0; }
    o.speed = 0; const was = o.swing; o.swing += dt; o.act = o.swing < W.wind ? 'aim' : 'throw';
    if (was < W.wind && o.swing >= W.wind) { o.blows = (o.blows || 0) + 1; if (d < p.r + o.r + W.reach + 24 && WW.hurtPlayer(s, W.hit, o, { push: 110 })) noise(s, o.x, o.y, 420, 'fight', o.id); } if (o.swing > W.over) o.swing = -1; return true;
  }
  WW.wary = { W, saw, stout, duck, fights, wrest, loose, busy, comes, stand };
})(typeof window === 'undefined' ? globalThis : window);
