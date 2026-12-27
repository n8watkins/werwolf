# Werwolf sandbox: how it is built and who works on what

Third-person browser game. You are a werewolf in a walled quarter of London in 1247. Plain JavaScript, raw WebGL 2, no libraries, no build step, no downloaded files. Open `index.html` to play. `node --test tests/*.test.js` runs the rules without a browser.

## Two places, no collisions
| | The computer | The cloud |
|---|---|---|
| Good at | a real graphics card, a real mouse, how it feels | long parallel building, automated tests |
| Owns | `js/config.js`, `js/body.js`, `js/camera.js`, `tests/body.test.js` | every other file |
| Branch | `claude/feel` | `claude/third-person` |

Never edit a file the other side owns: write down what you need changed and where. Merge the cloud branch into the computer's branch before starting, and the other way round when a round is finished.

## Units and axes
40 units = 1 m. Rules use x east, y SOUTH, z up. Drawing uses (x, height, y). A heading `a` points along (cos a, sin a). One step is 1/60 s. A man is 68 tall, the wolf 80 upright (times 1, 1.14, 1.3 as it grows).

## Files, in load order
- `config.js` every shared number. `geo.js` solid parts, floors, sight, routes. `mesh.js` builds packed triangles. `city.js` lays out the whole region from a seed.
- `sim.js` state, step order, helpers for everyone who is not the player. Then one rules file each: `night.js` (clock, score, hunger, rage), `body.js` (the player's movement), `fight.js`, `crowd.js` (people, carts), `guards.js`, `boss.js`, `animals.js`. Each adds `{ init(s), step(s, inp) }` to `WW.mod`. Order: night, body, fight, crowd, guards, boss, animals.
- `gfx.js` WebGL. `mood.js` light. `draw.js` the fixed world. `beast.js` wolf skeleton. `figures.js` everything alive, and carts. `camera.js`. `view.js` screen. `audio.js`. `main.js` input, clock, panels, touch.

## The world (`geo.world`, also `WW.world`)
`parts[]` is everything solid: `{kind, x, y, hw, hd, a, base, top, roof: flat|gable|hip|lean, rise, peak, climb, low, soft, round, thin}`; (x, y) is the middle, hw/hd half sizes, a the heading of its length. Low parts (fences, stalls) do not block sight. Also `houses[] {x, y, a, hw, hd, floors, eave, rise, roof, jet, sty, door, out, seed}`, `trees[]`, `hides[] {x, y, r, kind}`, `lamps[]`, `stalls[]`, `streets {nodes, edges {a, b, w, name}}`, `spots {start, market, church, keep, pit, hall, gate, north, farm, clearing}`, `places[]`, `ground(x, y)`, `water(x, y)` (level or null).
`geo`: `near(x,y,r)`, `floorAt(x,y,z)` (sets geo.on), `push(x,y,r,z,tall)` -> {x,y,nx,ny,hits} (same object every call), `clear`, `ray(...)` 0..1, `sees(x0,y0,z0,x1,y1,z1)`, `route(ax,ay,bx,by,limit)` -> [[x,y]...] or null, `walkable`, `free`, `face(p,x,y)`, `topOf(p,x,y)`, `placeName`, `moving` (carts, rebuilt by crowd.js).

## The state `s` (plain data only: it is saved as JSON)
`mode` 'night'|'day', `night {t, length}`, `over` null|{why: 'dawn'|'dead', t, by}, `score {points, chain, chainT, best, counts}`, `player`, `people[]`, `guards[]`, `bosses[]`, `carts[]`, `animals[]`, `bolts[]`, `said[] {id, text, t}`, `noises[]`, `stains[]`, `fx[]` (what happened in this step), `rng` (use `WW.rnd(s)`, never Math.random in rules).
Everyone: `id, group: person|guard|boss|animal, kind, look, x, y, z, px, py, pz, r, tall, heading, hp, mode, t, speed`. `mode` 'dead' can be eaten, 'gone' is removed, 'in' is indoors.
Player: `form` man|wolf, `state` free|dodge|climb|hang|pull|change, `ground, low` (1 on all fours), `turn` (rad/s), `brake` (0..1 sitting back into a stop), `charge` (0..1 held jump), `crouch, climb {nx, ny}, stamina, tired, hp, hurt, stun, attack {k: claw|heavy|pounce, t, n: 0..2 which claw}, eat {id, t, total}, hunger, rage {t, boss}, size 0..2, hidden, on, wet, seen`.
Input: `x, y` (world axes), held `run, jump, use, drop`, pressed `attack, heavy, dodge, change`, `aim`.
Guard: `aware` 0..100 (the bar), modes post|patrol|wary|search|chase|attack|back|down, `wind` (seconds until the blow lands), `rest`, `last {x,y}` where they think you are.
Harm: `WW.hurt(s, target, n, {down, heavy})`, `WW.hurtPlayer(s, n, from, {push, stun})`. `WW.points(s, what, n, x, y, z, label)`, `WW.feed(s, what)`, `sim.noise(s, x, y, r, kind, by)`, `sim.say(s, who, text)`, `sim.sight`, `sim.walk`, `sim.go`, `sim.pace` (far away people move less often).
Events in `s.fx` (`{k, x, y, z, ...}`): jump land skid grab up drop dodge splash hurt change changed swing hit clang kill bite eat score grow scream spotted windup strike losing lost boss crash snatch flap scurry hungry rage calm bell dawn dead miss.

## What the player asked for
A city region to explore, not one street. Walk on hind legs, sprint on all fours with Shift. No sliding: paws grip, legs relate to the turn and the speed, stopping looks like a dog sitting back into it. Climb any wall, grab edges, go over roofs. No double jump: hold Space to put stamina into a high leap. Clear attacks with instructions on screen. Fight and eat guards. Buildings of many heights. Carts, crowds, life. Escape over roofs while guards with a bar over their heads search and lose you. A real wood with squirrels, owls and birds to catch in the air, as a small mini game. Change shape whenever you like from the top right. A timer to dawn, a score, a visible hunger; if you do not eat you lose control, run off and fight a random boss, and may die. Always third person, never from above. Scent: not now.

## Taste
Greybox: plain shapes, good light. People may be eaten: little blood, nothing detailed, no children, the unclothed farmer never shown. No names or assets from other games. Words on screen short and plain.
