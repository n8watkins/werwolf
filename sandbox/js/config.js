/* EVERY TUNING NUMBER. 40 units are one metre, times are seconds, speeds are units a second. */
(function (root) {
  const WW = (root.WW = root.WW || {});
  WW.CONFIG = {
    night: { length: 420, warn: 60 },
    man: { r: 10, tall: 68, walk: 70, run: 215, tired: 150, push: 560, accel: 320, coast: 420, brake: 420, turn: 10, grip: 640, hp: 60 },
    wolf: {
      r: 17, tall: 80, low: 46,            // upright, and on all fours
      walk: 84, trot: 165, fight: 215, run: 460, tired: 300, // upright, on all fours, on all fours with somebody after him close by, flat out with Shift, and what is left of that when he is out of breath
      push: 680, accel: 380, burst: 640,   // what one step does while he is slow, starting or stopping; building speed, and off the hind legs into a sprint: a body of his weight takes a second to get going
      coast: 340, brake: 480,              // letting go flat out (the slower he is, the more it is like push), and sitting down into a stop
      turn: 9, grip: 900, wet: 600,        // radians a second on the spot, and what his paws hold sideways on dry and on wet ground: the faster he goes, the wider he turns
      slide: 320, sharp: 0.87, slip: 0.61, swing: 6, // from this speed on, and with the stick this far (radians) from the way he goes, his paws lose their grip: how far his nose gets ahead of his way at most, and how fast (radians a second)
      step: 1000,                          // how hard he pushes off for the small steps round a foe
      side: 190, circle: 180, face: 300, notice: 420, // stepping sideways round a foe, how near he must be for that, from where a standing wolf turns to him, and from where he is watched
      stand: 4.5, bump: 0.7,               // how fast it gets up or down (1 = a second), and the speed kept after running somebody over
      hp: [100, 130, 165, 215], grow: [0, 2, 6, 14], // four steps of strength (p.might), by growth points: a deer, a cow or a boar eaten is two, people and the watch give none. He never gets any bigger
    },
    stamina: { max: 100, run: 11, burst: 4, runMan: 13, climb: 6, leap: 38, dodge: 18, chain: 8, back: 26, wait: 0.55, tired: 22 },
    jump: { gravity: 1000, hop: 330, high: 760, manHop: 235, manHigh: 330, charge: 0.75, tap: 0.13, air: 520,
      early: 0.15, coyote: 0.15,           // seconds: a press this long before he lands counts, and one this long after he ran off an edge
      ahead: [150, 340], manAhead: [110, 180], // how fast a leap from standing goes forward, a tap and a full charge
      swing: 0.6,                          // radians: how far beside his run the stick can point a leap
      help: 0.3, drop: 120,                // from this charge on a leap bends toward an edge, and how far below his feet that edge may be
    },
    climb: {
      up: 140, side: 90, down: 190, claw: 0.32, // speeds in a wall, and the time one claw takes
      step: 62, manStep: 40,               // climbed over straight from the ground: fences, carts
      reach: 82, manReach: 62, hang: 62,   // how far above the feet the paws get hold of an edge, and how far the feet hang below it
      out: 10, fast: 760,                  // paws reach this far past the body, and no grip when falling faster than this
      phase: [0.1, 0.14, 0.26, 0.28, 0.26], // seconds: catch, swing, kick, chest, legs
      low: [0.05, 0.04, 0.08, 0.11, 0.12], // the same for a low wall
      leap: 0.8, man: 1.2, pull: 0.8,      // a running leap carries him over quicker, a man is slower; pull is the length of the whole
      speed: 840,                          // nothing on an edge moves faster than this
      ledges: 0, spring: 510, cost: 8,     // 1: from hold to hold, and claws only for trees and masts. 0: claws take any wall. How hard he springs from one hold to the next, and what that takes
    },
    hop: { time: 0.26, rest: 0.07, speed: 500, high: 9, safe: 0.24, chain: 0.5, keep: 0.25 }, // a quick hop: in the air, on the ground after it, how soon the next one counts as the same chain, and how long a press is remembered
    fight: { claw: [18, 18, 30], wind: 0.05, hit: 0.08, rest: [0.09, 0.09, 0.2], reach: 46, arc: 1.25, seek: 190, heavy: 60, heavyWind: 0.32, pounce: 45, dodge: 0.3, dodgeSpeed: 560, drag: 120 }, // one claw is enough for a bystander, whose life is people.hp; drag: how fast he goes with somebody by the leg
    eat: { person: 45, guard: 55, boss: 100, cow: 40, deer: 40, boar: 45, hare: 16, bird: 14, squirrel: 9, owl: 18, time: 3 },
    hunger: { start: 32, rate: 0.25, heal: 1.2, // of 100, where he starves: how hungry a night begins, and how much is added a second. So nothing eaten is starving after four and a half minutes, and one person is enough for three. heal: the health in one point of food, so a whole person gives back about half of a full one
      mend: 0.004, raw: 10,                // the share of his health that closes by itself in a second with a full belly, none of it when he starves, and the seconds after a blow in which nothing does
      breath: 0.5, harder: 1.25,           // starving: how much of his breath comes back, and how much harder he strikes
      deep: 60, sink: 0.009, least: 1 / 3, // and after so long of it so much of his health goes in a second, down to this share of it. Hunger alone never kills
      hears: 1800 },                       // how far off he hears the nearest heart then
    guard: { hp: 100, walk: 62, run: 262, day: 1050, night: 720, half: 1.0, hit: 17, wind: 0.55, rest: 0.9, reach: 74, search: 14, count: 46 },
    people: { day: 230, night: 120, walk: 50, run: 205, hp: 18, see: 480 },
    carts: 14,
    camera: { man: 165, wolf: 250, run: 335, manHeight: 62, wolfHeight: 74, pitch: 0.2, up: 1.13, close: 88 /* how far up he can look, and how near the camera comes for that */, peek: 40 /* how much it rises while he gathers for a leap */, fov: 62, runFov: 14, mouse: 0.0024, follow: 2.4 },
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
