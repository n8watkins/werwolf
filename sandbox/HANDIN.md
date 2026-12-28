# Hand-in from thread a

What is still open in files that belong to somebody else, checked against the code after the merge of `claude/feel`. Whoever has done a point takes it out.

## The PC

Done on 28 December 2026: `moves.js`, `body.js`, `camera.js`, `mood.js`, `figures.js` and `config.js` below. Still open: `lane.js` and `tests/screen.real.js`.

### js/moves.js
- **A body that is eaten empty takes E away from the living man beside it.** Tried: an empty body at 30 units, a man lying hurt at 37; the tip says "E to eat" and the wolf goes for the empty one. `lying(s)` asks `food(s)` first and lets `fallen(s)` win if he is nearer.
  - in `lying`: `if (f && (!b || b.done || far(f) < far(b))) b = f;`, and the loop over the people ends with `(!b || b.done || far(o) < far(b))`
  - in the step, where E is let go: `const f = lying(s), o = f && !f.done ? null : prey(s); if (f && !o) { if (inp.use && p.ask <= N.ask - N.tap && !apart(f)) seize(s, f); else stoop(s, f); return; } if (o) { p.ask = 0; take(s, o); return; }`
  - in `teach`: `if (o && !o.stash && !(o.done && (p.learnt.drag || prey(s)))) { s.tip = o.done || (p.learnt.eat && !p.learnt.drag && !apart(o)) ? TIP.drag : TIP.eat; return; }`, so that a new player still learns to drag.
- **What somebody died of.** Whoever is bitten to death stands in `s.dead` with `how: 'fall'`. Both places that do it are `harm(s, o, 9999, { fall: true }, MOVES.bite.fury)`, one at the end of the chomp and one in `unjaw`: add `how: 'bite'`.
- **A held man on a sloping roof.** In `carry`, last line: `o.z = geo.floorAt(o.x, o.y, max(p.z, o.z || 0) + 4)` in place of `p.z + 4`. Otherwise he falls through the roof to the ground. `fight.js` lifts him back in the first step until then.
- **Over an edge in one step.** `carry` and `unjaw` set a held man who hangs over an edge onto the floor far below at once. He should fall: `o.air`, as `release` does it.
- **A drop from high up kills three men who are awake at one blow** (tried from 500 units). `ROUND.md` said one man goes down in one move from above. In `blow`: `drop && !j` where the damage is chosen, so that the others are only thrown over.
- `o.t = min(o.t, 20)` in the dragging can go: the dead are not cleared away by time any more.
- `target` and `prey` still choose a child (`look: 'child'`). `WW.hurt` does nothing to a child, whoever strikes, but the wolf should not even turn to him or take hold of him.

### js/body.js
- `bowl` still lets the wolf run into a child: it sends `bowl` and slows him. Pass over `look: 'child'`.

### js/camera.js
- **Line 61: a comment swallows the code behind it.** Since the slide came in, `if (c.quiet > 1.6) c.pitch += (K.pitch - c.pitch) * e(0.8);` stands behind `//` in the same line and never runs. After a look up or down the camera no longer comes back to its usual height while he walks on. Put the comment between `/* */`, or the code on a line of its own.

### js/mood.js
- **There is no late light.** A part of the story is played under the midday sun, and it cannot ask for another. `MOOD.evening` is there already. First line of `light(s, k)`: `if (k >= 1) { const late = s.story && WW.story.parts[s.story.part].light === 'evening', to = late ? DIR.low : DIR.day; put(late ? MOOD.evening : MOOD.day); aim(to, to, 0); return; }`. The part then says `light: 'evening'`; `story.js` needs nothing. Tried: a low sun and lit windows for the whole part, everything else as before.

### js/figures.js
- **The goat of the evening has no shape.** A kind that is not in `FOUR` is drawn as a hound. She is on nobody's list.

### js/config.js
- The comment on `grow` still says "a person or a guard eaten is two". It should say: a deer, a cow or a boar eaten is two, people and the watch give none.

### js/lane.js
- The voice over the body still says `WORDS.cold` at the start and speaks at the first of the two swings. Both are on the PC's list already.
- "There is a carriage. Listen." has to go as well if the five minutes between two words of his are to hold in the lane. I would keep it, because it starts the lane.

### tests/screen.real.js
- `sizes` and `phone` need a real graphics card. They have not been run since the words of the talks, the wolf's voice and the lower word on low phones came in.

## Thread b

Both points are done (28 December 2026). The squares beside the outdoor stairs are no longer free. The two ways that ended short had no wall in front of them: the squares of the way-finding only touch at their corners where an alley runs aslant. They may be crossed there now if the line from middle to middle is clear, so no house needed a gap.

# Hand-in from thread c

## Thread a

### js/fight.js
- Line 21, `PULLS`: add `horse: 8`. Until then a horse counts as something he swallows whole: she feeds him everything at the first pull, and only `crowd.js` and `animals.js` see to it that her body stays. With it she has eight pulls, and a stable horse counts as prey when he is starving (`WW.heart` in `night.js` takes nobody with fewer than three).

### js/story.js and js/sim.js
- **A horse that died in the night has to lie there the next day.** `WW.mod.crowd.kit.nags(s)` gives the list in plain numbers, and `crowd.js` puts horse, cart and carter into the day that has it as `s.nags`. Tried from the test, by setting `s.nags`. What people say of her the next day (`nag` in `talks.js`) hangs on it too. Four small places:
  - `story.js`, `follow`: beside `voice:` add `nags: !day && WW.mod.crowd ? WW.mod.crowd.kit.nags(s) : []`. Only what died at night: by the evening of a day she has been taken away.
  - `story.js`, `blank`: `nags: []`. `VERSION` can stay: `read` fills in what is missing.
  - `story.js`, `opt`: `nags: q.nags`.
  - `sim.js`, `newGame`: beside `voice:` add `nags: o.nags || []`.

## Thread b

### js/city.js, the carter's stable
- Name the stalls as `geo.world.spots.stable = { x, y, horses: [[x, y, heading], ...] }`, one entry for each horse, at the middle of the stall. The horses then stand there by themselves (`stable` in `animals.js`). A horse is 68 long and 22 wide, and stays where she is put. If a stall is not on the ground, say so: they are put on the highest floor at that point.

### js/city.js, the stool under the table
- `EVENING`, where the stool is added: `add({ kind: 'stool', ... }).piece = 'stool';`, so that it can be taken out of the picture (see "The PC", `gfx.js`).

### js/draw.js
- **The stalls of the market are full of goods at midnight**, and the shutters of the houses stand open after the bell. Handed on from thread a: it is about the look of the town, not its people.

### tests/wood.score.js
- It measures the streak of leaps (`s.hunt.best`), which is shown nowhere since the points are gone, and it is no test. It can go. `s.hunt.best` stays as long as `tests/wood.test.js` counts with it. The event `huntend` is gone, `rare` is still sent for that test.

## The PC

### js/moves.js
- Line 360, `apart`: add `|| o.kind === 'horse'`. She is too heavy to drag. Until then he takes hold of her and `crowd.js` makes him let go in the same step.
- A horse is taken like a deer for now: one bite and she is dead after a second. How he brings her down is yours. While `o.held` is set the cart stands and she rears and screams (`nags` in `crowd.js`).

### js/gfx.js and js/view.js
- **Two stools at supper.** When Agnes sits down `evening.js` draws the one she has pulled out, but the one of the town still stands under the table. Nothing reads `piece` yet. In `upload` keep `piece: q.piece` in the chunk, and pass over a chunk whose `piece` is in `G.gone` wherever chunks are drawn, for the shadows too. In `draw` of `view.js`, before the first of it: `G.gone = s.evening && s.evening.stool > 0 ? ['stool'] : [];`. Not tried, both files are not mine.

### js/audio.js
- `neigh` with `hurt: 1` is a scream of pain, heard for 45 m. It has the sound of a frightened horse for now, at the same loudness.

### js/figures.js
- `c.rear` (0 to 1) says how far the horse in the shafts rears, also when she is struck. `cart` does not draw it.
- A dead horse is drawn as any dead animal, and it looks a little like a barrel: her legs and neck want to lie on the ground.
- The act `read`: both hands before him at about 42, an open book lies in them (`goods` in `crowd.js` draws it), head bent. The act `stand`, before the church: still, head down. Until then he stands there with his arms hanging.
- `LOOKS` has no `clerk`: a long dark coat (`hem: 6`), a hood, no beard would do. Until then he is dressed like anybody without a trade.

- The act `tend` is drawn as `work` for now: the carter beside his horse, one hand on her neck, the other at her hoof.

## Questions
From a thread to the PC: date, letter, question, and what you do until the answer comes. Answers stand under "Messages" in `ROUND.md`.

28 December 2026, c:
- **Trotting openly down a street behind somebody ends in a scream after about 12 seconds**, and I have left it so. Whoever is followed looks round every 9 to 15 seconds, the watch is about, and the roofs and the dark sides of the streets are there for it. A wolf who simply trots 400 behind him in the middle of the street was dead within a minute in eight games out of eight. If that is too hard once the pin is there, the numbers are `T.look` and `T.see` in `marks.js`.
- The carter leads the horse on foot, at her head, and does not sit on the board: so the wolf can take hold of him, and the slow pace is good to follow. His way goes along the lanes of the carts from the west gate to behind the steward's house. When the stable of thread b is there, its place can be the first of his `walk`.
- I have named him who comes after the last one only by where he lives: "the child next door to Agnes". The child has no name and is not shown.
