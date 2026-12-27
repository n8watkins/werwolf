// more pictures for light: sky, moon, river, dawn
module.exports = [
  ['z1_beam', () => { addEventListener('mousemove', (e) => e.stopImmediatePropagation(), true); const e = document.createElement('style'); e.textContent = '.hud,#corner,#over{display:none!important}'; document.head.append(e); WW.game.begin('day'); put(8850, 6060, 0.5); }, 0.7],
  ['z2_moon', () => { WW.game.begin('night'); WW.game.state.night.t = 100; put(9800, 10800, 0.55); WW.game.view.cam.pitch = -0.36; }, 0.7],
  ['z3_moonriver', () => { WW.game.state.night.t = 390; WW.game.state.night.length = 5000; put(9600, 10800, 1.3); WW.game.view.cam.pitch = 0.05; }, 0.7],
  ['z4_cloud', () => { const s = WW.game.state; s.night.length = 420; for (let t = 60; t < 340; t++) { s.night.t = t; if (WW.moodOf(s).cover && WW.moodOf(s).cover[0] > 0.98) break; } put(9800, 10800, 0.55); WW.game.view.cam.pitch = -0.36; return s.night.t; }, 0.7],
  ['z5_east', () => { WW.game.state.night.t = 408; put(15000, 10800, -0.3); WW.game.view.cam.pitch = -0.1; }, 0.7],
  ['z6_wood2', () => { WW.game.begin('night'); WW.game.state.night.t = 100; put(1900, 7300, 0.5); WW.game.view.cam.pitch = -0.05; }, 0.7]];
