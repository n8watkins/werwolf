/* A scripted player. Reads the state, answers with the same inputs a person has.
 * Used by the rule tests (straight into the simulation) and by the browser run
 * (turned into real key presses). Plans: 'human', 'cows', 'none'. */
(function (root) {
  const WW = root.WW;
  WW.makeBot = function (plan, opts) {
    opts = opts || {};
    const mem = { path: null, goal: null, t: -9, stuck: 0 };
    const HIDE = opts.hide || [345, 425];
    const eaten = (s, type) => s.events.filter((e) => e.type === type).length;
    function toward(s, to, r) {
      const p = s.player;
      if (!mem.path || !mem.goal || Math.hypot(mem.goal[0] - to[0], mem.goal[1] - to[1]) > 12 || s.time - mem.t > 0.7) {
        mem.goal = to; mem.t = s.time; mem.path = WW.geo.findPath(p.x, p.y, to[0], to[1], r, s.broken) || [to];
      }
      while (mem.path.length > 1 && Math.hypot(mem.path[0][0] - p.x, mem.path[0][1] - p.y) < (p.form === 'wolf' ? 20 : 7)) mem.path.shift();
      const [tx, ty] = mem.path[0] || to, dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
      if (Math.hypot(to[0] - p.x, to[1] - p.y) < (p.form === 'wolf' ? 16 : 5) || d < 3) return { x: 0, y: 0 };
      return { x: Math.abs(dx) / d > 0.38 ? Math.sign(dx) : 0, y: Math.abs(dy) / d > 0.38 ? Math.sign(dy) : 0 }; // eight ways, like keys
    }
    return function (s) {
      const p = s.player, a = WW.sim.action(s);
      if (s.phase === 'page') return { x: 0, y: 0, next: s.t > 3 };
      if (s.phase === 'day') {
        const b = s.villagers.find((n) => n.id === 'baker');
        if (!s.bread) return a && a.k === 'talk' && a.id === 'baker' ? { x: 0, y: 0, use: true } : toward(s, [b.x, b.y], 10);
        return a && a.k === 'rest' ? { x: 0, y: 0, use: true } : toward(s, WW.map.spots.home, 10);
      }
      if (s.phase === 'dusk') return Object.assign(toward(s, HIDE, 12), { resist: true });
      if (s.phase === 'night') {
        const r = p.size === 1 ? 13 : p.size === 2 ? 19 : 31;
        const left = WW.CONFIG.time.night - s.t;
        let want = null;
        if (left > 34 && plan === 'human' && eaten(s, 'humanEaten') < (opts.meals || 1))
          want = s.villagers.filter((v) => v.alive && v.mode !== 'inside');
        if (left > 34 && plan === 'cows' && eaten(s, 'cowEaten') < (opts.meals || 2) && s.t > (eaten(s, 'cowEaten') ? 60 : 8)) want = s.cows.filter((c) => c.alive);
        const w = s.watchmen[0], danger = WW.sim.dist(w, p);
        if (w.mode === 'chase' && danger < 200 && !(want && want.length && WW.sim.reachable(s))) {
          if (mem.fled === undefined || Math.hypot(mem.fled[0] - p.x, mem.fled[1] - p.y) < 60) {
            const c = [[345, 425], [760, 1300], [200, 900], [1500, 1108], [2540, 1300], [2250, 1108], [1160, 780]].filter((q) => WW.geo.findPath(p.x, p.y, q[0], q[1], r, s.broken));
            mem.fled = c.sort((x, y) => Math.hypot(y[0] - w.x, y[1] - w.y) - Math.hypot(x[0] - w.x, x[1] - w.y))[0] || HIDE;
          }
          return toward(s, mem.fled, r);
        }
        mem.fled = undefined;
        if (want && want.length) {
          const t = want.sort((x, y) => WW.sim.dist(x, p) - WW.sim.dist(y, p))[0], d = WW.sim.dist(t, p);
          const out = toward(s, [t.x, t.y], r);
          if (a && a.k === 'feed') out.use = true;
          else if (d < 130 && d > 45 && t.kind === 'villager' && WW.geo.sees(p.x, p.y, t.x, t.y)) out.lunge = true;
          return out;
        }
        return toward(s, left < 34 && opts.wake ? opts.wake : HIDE, r);
      }
      if (s.phase === 'morning') {
        if (s.outfit && !s.outfit.taken) return a && a.k === 'outfit' ? { x: 0, y: 0, use: true } : toward(s, [s.outfit.x, s.outfit.y], 9);
        return toward(s, WW.map.spots.home, 10);
      }
      if (s.phase === 'evening') return s.t < 24 ? toward(s, opts.evening || [2000, 760], 10) : a && a.k === 'talk' && s.t > 24 && !mem.said ? ((mem.said = 1), { x: 0, y: 0, use: true }) : { x: 0, y: 0 };
      return { x: 0, y: 0 };
    };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
