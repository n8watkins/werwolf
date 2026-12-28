// Pictures of the screen in the moments that matter: node shoot3.js <copy> tests/screen.look.js [w] [h]
const near = (d, a) => `(() => { const p = WW.game.state.player; return [p.x + Math.cos(p.heading + ${a}) * ${d}, p.y + Math.sin(p.heading + ${a}) * ${d}]; })()`;
module.exports = [
  ['s1_title', () => {}, 0.5],
  ['s2_start', () => { try { localStorage.clear(); } catch (e) { /* */ } WW.game.view.teach.again(); WW.game.begin('night'); WW.game.run(1.2); }, 0.7],
  ['s3_guards', () => { const s = WW.game.state, p = s.player; s.night.t = 160; const m = ['patrol', 'search', 'chase', 'chase', 'patrol', 'chase', 'wary'], A = [38, 66, 100, 100, 72, 100, 60], at = [[330, -0.45], [380, -0.12], [330, 0.2], [260, 0.42], [500, 2.4], [600, -2.0], [420, 1.6]]; s.guards.slice(12, 19).forEach((o, i) => { const [d, a] = at[i]; o.x = o.px = p.x + Math.cos(p.heading + a) * d; o.y = o.py = p.y + Math.sin(p.heading + a) * d; o.z = o.pz = 0; o.mode = m[i]; o.aware = A[i]; o.see = 1; o.last = { x: p.x, y: p.y, z: 0 }; if (i === 2) o.hp = 60; if (i === 3) { o.mode = 'attack'; o.wind = 0.4; } }); WW.game.bot = () => ({}); window.hold = (f) => { const q = WW.sim.step; WW.sim.step0 = WW.sim.step0 || q; WW.sim.step = f || WW.sim.step0; }; window.hold((s2) => { s2.fx.length = 0; }); }, 0.9],
  ['s4_starving', () => { const s = WW.game.state; for (const o of s.guards) { o.mode = 'patrol'; o.aware = 0; } s.player.hunger = 100; s.player.starve = 5; s.player.charge = 0.7; s.player.stamina = 50; s.night.t = 372; }, 1.0],
  ['s5_deep', () => { const s = WW.game.state, p = s.player; p.charge = 0; p.stamina = 80; p.hunger = 100; p.starve = 100; p.hp = 45; }, 1.3],
  ['s6_day', () => { window.hold(); WW.game.bot = null; WW.game.begin('day'); WW.game.run(1); }, 0.7],
  ['s7_keys', () => { dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyH' })); }, 0.5],
  ['s8_pause', () => { dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyH' })); dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); }, 0.5],
  ['s9_end', () => { WW.game.begin('night'); const s = WW.game.state; s.night.t = 230; for (const o of s.people.slice(0, 5).concat(s.guards.slice(0, 3))) WW.hurt(s, o, 999, { down: true, heavy: true }); for (const o of s.people.slice(0, 3).concat(s.guards.slice(0, 1))) WW.foundDead(s, o, s.guards[9]); for (const o of s.guards.slice(8, 14)) WW.sim.emit(s, 'spotted', { id: o.id }); s.guards[10].knows = 9999; WW.sim.emit(s, 'changed', { to: 'man' }); s.over = null; WW.finish(s, 'dead'); s.over.by = 'bill'; WW.sum(s); }, 0.8],
];
