/* EVERY TUNING NUMBER. 40 units are one metre, times are seconds, speeds are units a second. */
(function (root) {
  const WW = (root.WW = root.WW || {});
  WW.CONFIG = {
    night: { length: 420, warn: 60 },
    man: { r: 10, tall: 68, walk: 112, run: 215, accel: 1500, stop: 1900, turn: 14, hp: 60 },
    wolf: {
      r: 17, tall: 80, low: 46,            // upright, and on all fours
      walk: 175, run: 440,                 // upright, and on all fours with Shift
      accel: 1150, push: 1500,             // building speed, and the first push off from standing
      coast: 900, brake: 1450,             // letting go, and sitting down into a stop
      turn: 11, turnRun: 4.0,              // radians a second upright, and flat out
      hp: [100, 130, 165], scale: [1, 1.14, 1.3], grow: [0, 6, 16], // size by growth points
    },
    stamina: { max: 100, run: 5, runMan: 13, climb: 6, leap: 38, dodge: 18, back: 26, wait: 0.55, tired: 22 },
    jump: { gravity: 1000, hop: 330, high: 760, manHop: 235, manHigh: 330, charge: 0.75, tap: 0.13, coyote: 0.11, air: 520 },
    climb: { up: 190, side: 150, down: 230, reach: 62, manReach: 40, pull: 0.3 },
    fight: { claw: [22, 22, 40], wind: 0.07, hit: 0.09, rest: [0.13, 0.13, 0.26], reach: 46, arc: 1.25, seek: 190, heavy: 60, heavyWind: 0.32, pounce: 45, dodge: 0.3, dodgeSpeed: 560 },
    eat: { person: 45, guard: 55, boss: 100, cow: 40, deer: 40, boar: 45, hare: 16, bird: 14, squirrel: 9, owl: 18, time: 1.5 },
    hunger: { start: 30, rate: 0.5, warn: 70, rage: 100, after: 35, heal: 0.55 },
    points: { person: 100, guard: 250, boss: 2000, cow: 60, deer: 90, boar: 180, hare: 60, bird: 80, squirrel: 40, owl: 120, air: 2, lost: 200, chain: 7 },
    guard: { hp: 100, walk: 62, run: 262, day: 1050, night: 720, half: 1.0, hit: 17, wind: 0.55, rest: 0.9, reach: 74, search: 14, count: 46 },
    people: { day: 230, night: 120, walk: 50, run: 205, hp: 18, see: 480 },
    carts: 14,
    camera: { man: 165, wolf: 250, run: 300, manHeight: 62, wolfHeight: 74, pitch: 0.2, fov: 62, runFov: 9, mouse: 0.0024, follow: 2.4 },
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
