# Hand-in from thread a

What is still open in files that belong to somebody else, checked against the code after the merge of `claude/feel`. Whoever has done a point takes it out.

## The PC

Done and taken out: everything that stood here for `moves.js`, `body.js`, `camera.js`, `mood.js`, `figures.js` and `config.js`.

### js/moves.js, holding somebody without biting
- `js/lead.js` waits for `p.pin`: `{id, t}` while he holds them, null when he does not. It asks for nothing else, no event is needed. While held `o.held` has to be 1, because the crowd then leaves the person alone, and the watch hears them less through walls. He needs about ten seconds: one cry, then three lines.
- Until then E does it already: `p.hold` without `bit` counts the same, and C lets go. When `p.pin` is there, take `|| p.hold` out of `holds` in `js/lead.js`, or tell me: otherwise somebody he only carries in his arms goes on talking.
- **He should be able to go somewhere with them** when he holds them with `p.pin` too, as he can with `p.hold`. Where nobody hears them is the whole question, and it is seldom where he caught them.
- **He kills the one he follows without meaning to** (found by the scripted chains: all 13 deaths of the two players who want to let them live). Tried in a copy as written here: nobody dies that way any more, and `tests/moves.test.js`, `fight` and `lead` pass.
  - Ten times by landing on them. Jumping down from a roof beside somebody is 18 of harm, and a townsman has 18. Line 280, in `landed`: `WW.hurt(s, o, 18, { down: true, heavy: true })` becomes `WW.hurt(s, o, his(s, o) ? 1 : 18, { down: true, heavy: !his(s, o) })`.
  - Three times by E. Whoever runs up to somebody often knocks them over, and then the key that would hold them bites them dead. One tap at 34 units, twelve times each: standing 12 held, lying 12 dead. Line 364, in `lying`: `(o.mode === 'down' || o.mode === 'crawl')` becomes `(o.mode === 'down' && (o.maim || !his(s, o)) || o.mode === 'crawl')`. Then lying 12 held, and a second tap still eats.
  - Before `lying`: `const his = (s, o) => !!s.lead && s.lead.id === o.id;`

### js/body.js
- Under water (from b): `geo.world.bed(x, y)` and `spots.waters` are there, see "Deep water" in `BUILD.md`. Line 79 still holds him at the surface (`DEEP`). At the gate and in the shaft there are 34 to 46 between the surface and what he has to go under, and at least 58 of room below it, so he has to be on all fours. The surface is drawn from both sides; what it looks like from below (fog, colour) is `gfx.js`.
- **He sticks at the corner of a house.** Whoever runs straight at a corner neither climbs it nor slides past it: he stands there running, and tires. In 80 straight runs of six seconds through the empty town it happened 5 times, for longer than a second. For example `sim.newGame(3, {mode: 'night', form: 'wolf'})`, at (8505, 3102) with heading 4.77, or at (6841, 10256) with 1.8. `sides` (line 246) gives two sides there; when he has hardly moved for a fifth of a second, take the one whose `past` is smaller and let him climb or slide along that one.

### js/camera.js
- **Through the hatch of the salt store** (from b): upright or running out through it aslant, the eye jumps by up to 27 units in one picture, because it still hangs outside the door across the room when he is already in the hatch. `doorway` looks only at `doors`; the hatches stand in `ways` (`kind: 'hatch'`).
- **The salt store is tight for the camera**: as a wolf it comes closer than 55 to him in 10 of 72 places there, in the other rooms in about one of twenty.

### js/lane.js
- The voice over the body still says `WORDS.cold` at the start and speaks at the first of the two swings. Both are on the PC's list already.
- "There is a carriage. Listen." has to go as well if the five minutes between two words of his are to hold in the lane. I would keep it, because it starts the lane.

### tests/screen.real.js
- `sizes` and `phone` need a real graphics card. They have not been run since the words of the talks, the wolf's voice and the lower word on low phones came in.

## Thread b

The squares by the stairs and the two ways that ended short are done and joined.

### js/draw.js
- **A barred house does not look barred.** `s.town.shut[h] > s.time` says that house `h` has its shutters closed. `crowd.js` sets it after a fright, `lead.js` for a whole night when somebody has got away twice. One hears it fall shut, but the shutters are part of the fixed picture and stay open. Closed boards over the front windows of such a house, drawn like the lanterns that `WW.lanterns` hangs out, would do.

# Hand-in from thread c

## Thread b

### js/city.js, the stool under the table
- `EVENING`, where the stool is added: `add({ kind: 'stool', ... }).piece = 'stool';`, so that it can be taken out of the picture (see "The PC", `gfx.js`).

### js/draw.js
- **The stalls of the market are full of goods at midnight**, and the shutters of the houses stand open after the bell. Handed on from thread a: it is about the look of the town, not its people.

### tests/wood.score.js
- It measures the streak of leaps (`s.hunt.best`), which is shown nowhere since the points are gone, and it is no test. It can go. `s.hunt.best` stays as long as `tests/wood.test.js` counts with it. The event `huntend` is gone, `rare` is still sent for that test.

## The PC

### js/moves.js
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

- **29 December 2026, a: how long should somebody need who lets them live?** The scripted player who kills needs 3 to 12 nights for the three, those who want to hear them out 9 to more than 20 (table in `BUILD.md`, "The one he follows"). A person plays better than a script, so I have changed no number. If it is too long for you too, the first thing to turn is `T.heard` in `js/lead.js` (480 in the street): as long as one of the watch is within it, whoever is held only cries, and 51 of 182 lost nights ended that way.
