# This round: who does what

Read `BUILD.md` first, it says how the game is built.
This file says who owns which file right now and what each place is building.
Where the two disagree about owners, this file wins.
The PC joins everything on `claude/feel`, tests it on a graphics card and updates the game page.

## Rules for everybody
- Every file has one owner. Need a change in somebody else's file: write down the file, the line and the exact change, and hand it in with your report.
- Push every finished piece by itself, as soon as its tests pass. Do not save up a whole round.
- Merge `claude/feel` into your branch before each push, and run all tests after the merge.
- Commit messages are plain, with no co-author lines and no session links. The repository is public: no private names, paths or addresses in it.
- Never loosen a test to make it pass. If a rule has changed on purpose, change the test to the new rule and say so.
- Extra calls of `WW.rnd(s)` shift every seeded game. Avoid them where you can.
- Words on screen are short and plain. Little blood, nothing detailed, no children.

## Owners

| Who | Files |
|---|---|
| PC, movement | `js/body.js`, `js/camera.js`, `js/config.js`, `js/aim.js` (new), `tests/body.test.js`, `tests/edges.js` |
| PC, attacks | `js/moves.js`, the lines `fight` and `eat` in `js/config.js`, `tests/moves.test.js` |
| PC, wolf's body | `js/beast.js`, `js/wolf.js`, `tests/wolf.test.js`, `tests/bodies_film.js`, `tests/chomp_film.js`, `tests/chomp.test.js` |
| PC, light | `js/mood.js`, `js/gfx.js`, `tests/gfx.test.js` |
| PC, voices | `tools/voices/`, `js/voices.js` (new) |
| Thread a | `js/guards.js`, `js/boss.js`, `js/fight.js`, `js/night.js`, `js/sim.js`, `js/view.js`, `js/main.js`, `index.html`, `js/audio.js` and their tests |
| Thread a, until its enemies are pushed, then thread b | `js/figures.js`, `js/animals.js`, `js/wood.js`, `js/draw_wood.js` and their tests |
| Thread b | `js/city.js`, `js/geo.js`, `js/mesh.js`, `js/draw.js`, `js/crowd.js` and their tests |

`mood.js` and `gfx.js` moved from thread a to the PC, because light has to be judged on a graphics card.
PC, movement may also add the script tag of `aim.js` to `index.html` and replace the landing ring in `view.js` (the lines that read `p.arc`). Thread a leaves those lines alone.

## What the player said
- Jumping is clumsy: it is not clear where he will land, he cannot half charge while running, and a slightly late press between two roofs should still count. No double jump.
- He is trapped in animations while trying to dodge, gets stuck in combat, and is very slow after a fight.
- Losing control: it must be clear how he gets back in control.
- Killing is too easy. He wants to shake a body like a dog shakes a rat, grab somebody by the leg and drag them, and drag bodies out of sight.
- Eating is too fast and too plain. Slashes should vary, be quicker and look better.
- Standing still he should rise on his hind legs, sniff, and drop back.
- He must not walk up walls like Spider-Man. He should leap, catch an edge and pull himself up.
- Days need darker darks and dark corners. Nights need rain.
- No ring circling round a bird: aim at the bird itself.
- The Black Knight needs better animations. Talk should sound natural.

Decided: timed dodges make losing control end sooner. Later the man can take a sword from a dead guard, and then guards and the knight fight him as a man too.

## Names the lanes share
A name here may be added to, never renamed.

**Dodge.** `p.dodgeT` is the seconds a dodge press is still remembered (0.25 from the press) and `p.dodgeA` the way it was meant to go, or null. `body.js` writes and uses both. A dodge ends a meal and hops in the same step.

**Swipes.** `p.attack.v` 0..3 is which swipe is drawn: 0 right paw across, 1 left paw across, 2 right paw up from below, 3 left paw down from above. `moves.js` picks another one at every swing, hit or miss. `n` keeps its meaning (0, 1, 2 = both paws).

**Shaking.** In the beat `shake` of a chomp, `p.attack.whip` is `{side, n, t}`: side -1 or 1, n counts the whips, t runs 0..1 through each. Holding the bite button keeps it going for up to 1.5 s more. The event is `whip {x, y, z, id, side}`. A chomp takes about 2 s for a person and 0.9 s for a small animal.

**Dragging.** Tap E eats, as before. Hold E next to somebody who lies there, dead or alive: the wolf takes a leg and drags, until E is let go.
`p.drag` is null or `{id, t, back, v}`: `back` 0..1 is how much he walks backwards, `v` his speed.
The dragged one has `dragged: 1` and `grip {x, y, z}`, the point his ankle is held at. `moves.js` moves `x, y, z` so that he trails behind the grip.
While `p.drag` is set, `body.js` keeps the wolf at or under `CONFIG.fight.drag`, without sprint, jump or climbing, and lets him pull backwards with his face to the body.
A dodge or being hurt lets go. The events are `drag` and `letgo {id}`.

**Hiding a body.** A dead body let go of inside one of `geo.world.hides` gets `stash: 1`. Guards and townspeople do not notice it, unless a guard pokes at that very place.

**Hurt and crawling.** The first claw never kills a bystander: `fight.js` leaves him `hp` 1 and `maim: 1`, and he goes `down`. `crowd.js` then has him in mode `crawl`: slowly away from the wolf, crying out. A second blow, a bite, being shaken or eaten finishes him. Anything that would have knocked him down hard (`heavy`) still kills at once.

**Meals.** `p.eat` is `{id, t, total}` as before: about 3 s for a person, 1.2 s for a small animal, 5 s for a great one. `o.eaten` 0..1 stays on the body, so a meal that was broken off goes on where it stopped.
By `t / total`: up to 0.2 he tears in, up to 0.5 he tugs and shakes, up to 0.8 he chews with his head up, then the last pull. The body sinks away over the last fifth.

**Ledges.** `part.ledges[]` is `{f, z, a, b, out}`: `f` the side in the part's own frame (0 is +u, 1 is -u, 2 is +v, 3 is -v, with `geo.local`), `z` the height of its upper side, `a..b` from where to where along that side, `out` how far it sticks out.
They are not solid. They are drawn exactly where they are listed.
From standing the first one is at most 125 up, from one to the next at most 100, and the last one at most 100 under the edge of the roof. The next one overlaps the one below or starts within 40 of it.

**Rain.** `s.night.weather` is `{kind, k, wet, ...}`. `kind` may also be `rain`: plain rain, no lightning, and guards see a little less far. `wet` 0..1 is how wet the ground is: up within 20 s, dry again within 60 s. `night.js` writes it, `mood.js` passes it on as `L.wet`, `gfx.js` makes the ground darker and shiny.

**Landing.** `WW.aim.draw(G, s, me, dt)` in `aim.js` draws where a leap comes down, on the ground or the roof itself, from the first moment of the press.

## Thread a
First finish and push what you are building now: guards, bosses, the new looks, the animals. While you are at it, know that the player finds killing too easy and the knight's blows too alike.
At most four helpers at once: you have four cores. No picture tests in software beyond a quick look, the PC does those on its card.

Then, in this order, each pushed by itself:
1. **Losing control.** Say what ends it ("It ends when the Black Knight is dead and eaten"), and which part it is in: running to him with the distance, fighting, feeding, or the seconds left of a rampage. Show the health of that boss the whole time. In the fight draw the dodge cue in two states from `o.soon`: dim until 0.35 s, then a bright key. Say "You can still dodge" only while it counts. Every timed dodge makes it end sooner, shown on a bar. `calm()`: about 30 stamina, not winded, 0.2 s of stun, 3 s safe.
2. **Not stuck.** `main.js`: a direction still held when a meal begins counts for nothing for 0.25 s only, then it ends the meal. The slow motion of the dodge lesson clearly says that it is a lesson, and comes at most twice. Show "Winded" while he is.
3. **Hurt, meals.** The rules above for `maim`, `eaten` and the longer meals, in `fight.js`.
4. **Bodies.** Guards leave a `stash` alone unless they poke there. A body found raises more trouble than today, so that hiding one pays.
5. **Birds.** No ring at the meeting point any more: a small mark on the bird itself, white, then gold when a leap now would catch it. `main.js` hands on where the player looks as `inp.look {yaw, pitch}`, and a leap goes for the bird nearest to that. The camera will let him look up to 65 degrees. Keep `s.ring` as data.
6. **Rain.** Plain rain on most nights for most of the night, with the storm as its peak.
7. **Lines of the watch.** Six to ten each for got, up, wall, round and now, in natural spoken speech. No line twice within 20 s, and a short gap between two shouts. Drop the unused ones.

## Thread b
Leave `figures.js`, `animals.js`, `wood.js` and `draw_wood.js` alone until thread a has pushed its enemies.

In this order, each pushed by itself:
1. **Ledges.** Beams, sills, string courses and jetties as real `ledges` on every house, on the front and on at least one more side, and on the keep, the bell tower, the gate towers and the town wall. Draw them where they are. Add `geo.ledges(x, y, z, r, up)`, which gives those within reach. A test walks every building from the ground to the roof by the distances above and names any that fails. Nothing uses them yet: the PC switches climbing over once they are there, so today's climbing must still work.
2. **Ways up.** About one roof in ten has none. Known ones: the plank above the shed of part 3203, and the board on house 2151.
3. **Hurt people.** Mode `crawl` as above, others who scream, run for the watch or drag a friend away. People do not notice a `stash`.
4. **Places to hide a body.** More of them near where people walk: hay, bushes, barrels, a cellar hatch, an open cart. Within about 12 m of most alleys.
5. **Bodies**, once `figures.js` is yours: dragged by the ankle with arms trailing and nails scraping, kicking while alive, crawling on the elbows.
6. **Talk of the town.** Rewrite the stiff lines as natural speech. A drunk at most once in 25 s. Voices behind shutters at night, two or three people who really answer one another. The watchman says the hour it is.

## PC
Movement: remembered dodge and jump presses, half charge at full run, a leap you can steer while charging, the landing mark, looking up, `p.drag`.
Attacks: claws that do not stop him, `v`, the longer shake, dragging and hiding, less creeping after a claw.
Wolf's body: four swipes with a trail, a charge that looks strong, clean flight, staged eating, dragging, resting moves.
Light: darker shadows by day, a lower sun, dark corners and alleys, wet ground.
Voices: a page with samples first, and the owner picks by ear.
