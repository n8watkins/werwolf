/* EVERY TUNING NUMBER LIVES HERE.
 *
 * Change a value, save, reload the page. Nothing needs building.
 * Distances are world units (the farmer is 20 units wide, the main street 180).
 * Times are seconds. Speeds are units per second. Angles are degrees.
 * Lists of three are [size 1, size 2, size 3].
 *
 * [G] = given by docs/GREYBOX.md   [P] = taken from docs/PRD.md
 * Everything unmarked was chosen for this build and is fair game.
 */
(function (root) {
  const WW = (root.WW = root.WW || {});

  WW.CONFIG = {
    // ---- How long each phase lasts -------------------------------------
    time: {
      day: 120,            // [G]
      change: 12,          // [P] body change if the player never resists
      resist: 8,           // [P] most that resisting can add. 12 + 8 = the 20 s dusk in [G]
      night: 240,          // [G]
      dawnWarning: 30,     // [G] last part of the night, while the bell rings
      falter: 6,           // last seconds before dawn, when the wolf slows down
      falterSpeed: 0.6,    // speed left at the very end of the falter
      revert: 2.6,         // collapse back into a man, no control
      morning: 60,         // [G]
      evening: 60,         // [G]
      twitch: 75,          // seconds into the day when the first symptom shows
    },

    // ---- The man: starts, stops and turns instantly ----------------------
    man: { r: 10, speed: 105, nakedSpeed: 112 },

    // ---- The wolf: momentum, slides, lunges ------------------------------
    wolf: {
      r: [15, 21, 31],              // narrow alleys are 36 wide, lanes 56
      speed: [250, 292, 335],       // top speed
      accel: [560, 520, 470],       // how fast it builds speed
      turn: [300, 225, 160],        // turn rate at top speed, degrees per second
      turnStill: [720, 600, 460],   // turn rate when almost standing
      grip: [5.2, 4.2, 3.2],        // how fast a sideways slide dies. Lower = slidier
      coast: 1.5,                   // slowing down with no key held
      skid: 3.4,                    // extra braking when the player reverses direction
      squeezedSpeed: 0.6,           // speed while grown but wedged in a gap
      growRate: 26,                 // how fast the body fills out after feeding
    },
    lunge: {
      speed: [560, 600, 640],
      windup: 0.07,
      time: 0.26,
      cooldown: 0.95,
      aimAssist: 28,                // bends the lunge toward prey within this angle
      aimRange: 210,
      steer: 60,                    // turn rate during the lunge
      knockdown: 2.6,               // how long whoever it hits stays down
    },
    health: {
      max: [100, 140, 180],         // size 1 is [P]
      feed: 35,                     // [P] restored by each feeding
    },

    // ---- Hunger ----------------------------------------------------------
    hunger: {
      start: 60,                    // [G]
      perSecond: 1 / 3,             // [G] one point every three seconds
      max: 100,                     // [G] frenzy
      cow: 25,                      // [G]
      human: 60,                    // [G]
      warnAt: 78,                   // screen edge starts to pulse
      pullAt: 86,                   // the head starts turning toward prey by itself
      pull: 50,                     // strength of that turn, degrees per second
    },
    frenzy: {
      time: 10,                     // [G]
      after: 70,                    // [G] hunger if it caught nothing
      nudge: 0.3,                   // how much the player can steer. 0 none, 1 full
      speed: 1.12,
      lungeAt: 150,
    },
    feed: {
      reachStanding: 13,            // gap allowed between bodies to grab someone upright
      reachDown: 26,                // the same for someone knocked down
      human: [1.7, 1.3, 1.0],
      cow: [3.0, 2.2, 1.6],
      frenzy: 0.8,
    },

    // ---- Growth ----------------------------------------------------------
    growth: {
      cow: 1, human: 2,             // [G]
      at: [0, 2, 4],                // [G] points needed for each size
      seenFrom: [1, 1.12, 1.5],     // multiplies how far away others notice the wolf
      breakSpeed: 120,              // size 3 smashes a stall above this speed
    },

    // ---- Scent and senses ------------------------------------------------
    scent: {
      every: 0.25,                  // [P]
      life: 12,                     // [P]
      nearRadius: 150,              // faint trail always visible this close
      radius: [260, 640],           // F held: radius when full, radius when starving
      sniffSpeed: 0.72,             // speed while F is held, unless on a trail
      boost: 0.25,                  // [P] speed bonus for following a trail forward
      boostAngle: 30,               // [P]
      boostUp: 1.5, boostDown: 0.5, // [P]
      onTrail: 30,
    },
    senses: { hearing: [420, 820] },  // heartbeat rings: radius when full, when starving

    // ---- Villagers -------------------------------------------------------
    villager: {
      r: 9, speed: 62, flee: 128,
      sight: 190, sightAngle: 50,   // half angle. Also used at dusk and in the morning
      close: 34,                    // notices anything this close in any direction
      startle: 0.4,                 // freeze before running
      notice: 0.55,                 // seconds in view before the man is recognised
      changeVisible: 0.25,          // how far the change must be before it looks wrong
    },
    tells: {
      bakerWalk: 1.25, bakerStop: 0.95,
      limpLong: 0.42, limpShort: 0.3, limpSlow: 0.3, limpFast: 1.95,
      coughEvery: 5.2, coughGap: 0.32,
      humEvery: 2.0,
    },
    cow: { count: 3, r: 17, wander: 22, panic: 85, fearRange: 130 },

    // ---- Watchman --------------------------------------------------------
    watchman: {
      r: 10, walk: 74, hurry: 135, chase: 205,
      sight: 260, sightAngle: 30,   // the cone drawn on screen is exactly this
      notice: 0.3,
      loseAfter: 6,                 // [P]
      strike: 20,                   // [P] damage
      cooldown: 1,                  // [P]
      strikeRange: 24, windup: 0.32,
    },
    noise: { human: 330, cow: 900, stall: 700 },  // how far each sound draws the watchman

    // ---- What the town makes of it. Never shown to the player ------------
    fear: { missing: 2, sighting: 1, sawKill: 3, cow: 0.5, stall: 0.5,
            fewer: 3, empty: 6 },            // thresholds for the second evening
    suspicion: { whole: 1, torn: 2, gone: 4, stolen: 1, sawChange: 5, notHome: 2,
                 distrust: 2, followed: 4 }, // thresholds for the second evening

    // ---- Camera ----------------------------------------------------------
    camera: { man: 640, wolf: [680, 760, 880], lead: 0.3, ease: 3.2 },  // visible height
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
