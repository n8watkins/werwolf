/* EVERY TUNING NUMBER. 40 units are one metre, times are seconds, speeds are units a second. */
(function (root) {
  const WW = (root.WW = root.WW || {});
  WW.CONFIG = {
    night: { length: 420, warn: 60 },
    man: { r: 10, tall: 68, walk: 70, run: 215, tired: 150, push: 560, accel: 320, coast: 420, brake: 420, turn: 10, grip: 640, hp: 60 },
    wolf: {
      r: 17, tall: 80, low: 46,            // upright, and on all fours
      walk: 84, trot: 165, fight: 215,     // upright, on all fours, and on all fours with somebody after him close by. How fast he is flat out is in `steps`
      push: 680,                           // what one step does while he is slow, starting or stopping
      coast: 340, brake: 480,              // letting go flat out (the slower he is, the more it is like push), and sitting down into a stop
      turn: 9, grip: 900, wet: 600,        // radians a second on the spot, and what his paws hold sideways on dry and on wet ground: the faster he goes, the wider he turns
      sharp: 0.87, slip: 0.61, swing: 6,   // flat out (`slide`), and with the stick this far (radians) from the way he goes, his paws lose their grip: how far his nose gets ahead of his way at most, and how fast (radians a second)
      step: 1000,                          // how hard he pushes off for the small steps round a foe
      side: 190, circle: 180, face: 300, notice: 420, // stepping sideways round a foe, how near he must be for that, from where a standing wolf turns to him, and from where he is watched
      stand: 4.5, bump: 0.7,               // how fast it gets up or down (1 = a second), and the speed kept after running somebody over
      hp: [100, 130, 165, 215], grow: [0, 2, 6, 14], great: 4, // four steps of strength (p.might), by growth points: a deer, a cow or a boar gives two, smaller prey one or a half (night.js), and somebody great this many. People and the watch give none. He never gets any bigger
    },
    /* The monster: only in a free hunt (menu.js), and only by his choice (p.monster). He has all of the last step, and these numbers in place of its own. hits: how much harder he strikes, takes: the share of a blow that reaches him, toil: the share of breath that anything takes */
    monster: { hits: 4, takes: 0.12, toil: 0.12, run: 540, tired: 440, accel: 520, burst: 760, slide: 390, back: 70, high: 850, far: 380, up: 200, claw: 0.24, heave: 0.75, rest: 0.03 },
    /* A free hunt has no steps: there his talents make him (p.build, how many of the four of each path he has, instincts.js). The body gives health and the weight of his blows, the hunter everything of `steps`, and Tom makes him harder to see and to hear: with all four of his, at this share of the way. */
    build: { shade: 0.5 },
    /* What each of the four steps of strength is worth: the first night, and what he can earn. WW.strength(p) gives the numbers of `wolf` together with those of his step, and everybody asks there. */
    steps: {
      run: [320, 360, 400, 440], tired: [245, 265, 285, 300], // flat out with Shift (a guard runs 262, a man 215), and what is left of that when he is out of breath
      accel: [330, 345, 365, 380], burst: [560, 590, 615, 640], // building speed, and off the hind legs into a sprint: a body of his weight takes most of a second to get going
      slide: [235, 260, 290, 320],         // from this speed on he is flat out: his paws lose their grip in a sharp turn, and whoever is in his way goes down
      spend: [14, 13, 12, 11], back: [19, 24, 29, 33], // breath: what a second of sprint takes, and what a second of rest gives back
      high: [490, 585, 670, 735], far: [240, 270, 300, 330], // a full leap: how hard he springs (3.0, 4.3, 5.6 and 6.8 m up), and how fast it goes forward when he stood still
      up: [95, 110, 125, 140], claw: [0.44, 0.4, 0.36, 0.32], // speed in a wall, and the time one claw takes
      heave: [1.5, 1.3, 1.12, 1], rest: [0.34, 0.22, 0.13, 0.07], cost: [14, 12, 10, 8], // from hold to hold: how much longer it takes him to pull himself over an edge, how long he hangs before he goes on by himself, and what each spring takes. A fresh press goes on at once
    },
    stamina: { max: 100, burst: 4, runMan: 13, climb: 6, leap: 38, dodge: 18, chain: 8, back: 26, wait: 0.55, tired: 22 }, // back: a man's
    jump: { gravity: 1000, hop: 330, manHop: 235, manHigh: 330, charge: 0.75, laden: 0.6, tap: 0.13, air: 520,
      early: 0.15, coyote: 0.15,           // seconds: a press this long before he lands counts, and one this long after he ran off an edge
      ahead: 150, manAhead: [110, 180],    // how fast a leap from standing goes forward: a tap, and for a man a full charge
      swing: 0.6,                          // radians: how far beside his run the stick can point a leap
      help: 0.3, drop: 120,                // from this charge on a leap bends toward an edge, and how far below his feet that edge may be
    },
    /* He comes down on a slanted roof and slides until his claws hold. down, along: how much of his fall goes down the slope, and of his way goes on; dry, wet: how hard the claws brake him; straw: so much less on thatch; least, most: the slide he begins with; over: faster than this at the eaves he goes over them and hangs there by his paws, slower he stops short of them. */
    slide: { down: 0.40, along: 0.6, dry: 720, wet: 440, straw: 0.75, least: 60, most: 330, over: 130 },
    climb: {
      laden: 0.5,              // seconds he hangs at a ledge before the next leap, with somebody in his jaws
      side: 90, down: 190,                 // speeds in a wall
      step: 62, manStep: 40,               // climbed over straight from the ground: fences, carts
      reach: 82, manReach: 62, hang: 62,   // how far above the feet the paws get hold of an edge, and how far the feet hang below it
      out: 10, fast: 760,                  // paws reach this far past the body, and no grip when falling faster than this
      phase: [0.1, 0.14, 0.26, 0.28, 0.26], // seconds: catch, swing, kick, chest, legs
      low: [0.05, 0.04, 0.08, 0.11, 0.12], // the same for a low wall
      leap: 0.8, man: 1.2, pull: 0.8,      // a running leap carries him over quicker, a man is slower; pull is the length of the whole
      speed: 840,                          // nothing on an edge moves faster than this
      ledges: 0, spring: 510,              // 1: from hold to hold, and claws only for trees and masts. 0: claws take any wall. How hard he springs from one hold to the next
    },
    hop: { time: 0.26, rest: 0.07, speed: 500, ahead: 690, high: 6, safe: 0.26, chain: 0.5, keep: 0.25 }, // the dash (Q), low and quick, where he is pushed, or straight ahead (faster than aside or back from a foe, which are for keeping his eyes on him): in the air, on the ground after it, how soon the next one counts as the same chain, and how long a press is remembered
    fight: { claw: [26, 26, 44], wind: 0.15, hit: 0.1, rest: [0.2, 0.2, 0.38], reach: 38, arc: 0.95, heavy: 60, heavyWind: 0.32, pounce: 45, dodge: 0.3, dodgeSpeed: 560, drag: 120 }, // one claw is enough for a bystander, whose life is people.hp; drag: how fast he goes with somebody by the leg
    eat: { person: 45, guard: 55, boss: 100, cow: 40, deer: 40, boar: 45, hare: 16, bird: 14, squirrel: 9, owl: 18, time: 3 },
    hunger: { start: 32, rate: 0.25, heal: 1.2, // of 100, where he starves: how hungry a night begins, and how much is added a second. So nothing eaten is starving after four and a half minutes, and one person is enough for three. heal: the health in one point of food, so a whole person gives back about half of a full one
      mend: 0.004, raw: 10,                // the share of his health that closes by itself in a second with a full belly, none of it when he starves, and the seconds after a blow in which nothing does
      breath: 0.5, harder: 1.25,           // starving: how much of his breath comes back, and how much harder he strikes
      deep: 60, sink: 0.009, least: 1 / 3, // and after so long of it so much of his health goes in a second, down to this share of it. Hunger alone never kills
      hears: 1800 },                       // how far off he hears the nearest heart then
    guard: { hp: 100, walk: 62, run: 262, day: 1050, night: 720, half: 1.0, hit: 17, wind: 0.55, rest: 0.9, reach: 74, search: 14, count: 16, asleep: 4, more: 2 }, // count: the watch of the town (two more have the village); so many of them sleep until midnight, and so many more come then
    people: { day: 230, night: 40, walk: 50, run: 205, hp: 18, see: 480 },
    carts: { day: 14, night: 4 }, // each with a man on the board; after the bell only the few who are late still drive
    camera: { man: 165, wolf: 250, run: 335, manHeight: 62, wolfHeight: 74, pitch: 0.2, up: 1.13, close: 88 /* how far up he can look, and how near the camera comes for that */, peek: 40 /* how much it rises while he gathers for a leap */, fov: 62, runFov: 14, mouse: 0.0024, follow: 2.4 },
    /* What each of the twelve instincts is worth (instincts.js). Every one is a small thing: he starts weak and stays so for long. */
    instincts: {
      wind: { breath: 45 },                           // the breath a dodge at the last moment gives back; without it 20
      hide: { rest: 20 },                             // a fight is over when nothing has hit him for so many seconds: the next blow is a first one again
      shield: { wear: 3 },                            // so many times as much does a blow with both paws wear a raised guard down
      jaws: { held: 1.55 },                           // so many times as long until somebody he holds is loose
      nose: { life: 1.5, far: 1.35, near: 1.25 },     // so much longer a scent hangs, so much further off he smells it, and so much further from a trail he still is on it
      run: { stays: 4 },                              // seconds the speed of a trail stays whole after its end
      paws: { watch: 0.4, beast: 0.68, horse: 185 },  // at a trot: this much of what a man of the watch senses behind his back, and of how far a beast notices him; and the speed up to which a horse takes him for quiet, 130 without it
      carrier: { climb: 1 },                          // of his pace up a wall with a body in his jaws; without it 0.7
      hands: { creak: 300 },                          // how far a shutter or a hatch is heard the first time he comes through; not at all with it
      voice: { talk: 1.8, cry: 3, shout: 0.5 },       // seconds held until somebody begins to talk (3 without it) and until the first cry for help (1 without it), and how many of those who take fright at him still cry out
      back: { rest: 45 },                             // for so many seconds after a kill he has not eaten of, his hunger stands still
    },
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
