# Hand-in from thread a

What is still open in files that belong to somebody else, checked against the code after the merge of `claude/feel`. Whoever has done a point takes it out.

## The PC

Done and taken out: everything that stood here for `moves.js`, `body.js`, `camera.js`, `mood.js`, `figures.js` and `config.js`.

### js/moves.js
- **He kills the one he follows without meaning to** (found by the scripted chains: all 13 deaths of the two players who want to let them live). Tried in a copy as written here: nobody dies that way any more, and `tests/moves.test.js`, `fight` and `lead` pass.
  - Ten times by landing on them. Jumping down from a roof beside somebody is 18 of harm, and a townsman has 18. Line 281, in `landed`: `WW.hurt(s, o, 18, { down: true, heavy: true })` becomes `WW.hurt(s, o, his(s, o) ? 1 : 18, { down: true, heavy: !his(s, o) })`.
  - Three times by E. Whoever runs up to somebody often knocks them over, and then the key that would hold them bites them dead. One tap at 34 units, twelve times each: standing 12 held, lying 12 dead. Line 374, in `lying`: `(o.mode === 'down' || o.mode === 'crawl')` becomes `(o.mode === 'down' && (o.maim || !his(s, o)) || o.mode === 'crawl')`. Then lying 12 held, and a second tap still eats.
  - Before `lying`: `const his = (s, o) => !!s.lead && s.lead.id === o.id;`

### js/body.js
- **He sticks at the corner of a house.** Whoever runs straight at a corner neither climbs it nor slides past it: he stands there running, and tires. In 80 straight runs of six seconds through the empty town it happened 5 times, for longer than a second. For example `sim.newGame(3, {mode: 'night', form: 'wolf'})`, at (8505, 3102) with heading 4.77, or at (6841, 10256) with 1.8. `sides` (line 247) gives two sides there; when he has hardly moved for a fifth of a second, take the one whose `past` is smaller and let him climb or slide along that one.

### js/camera.js
- **Through the hatch of the salt store** (from b): upright or running out through it aslant, the eye jumps by up to 27 units in one picture, because it still hangs outside the door across the room when he is already in the hatch. `doorway` looks only at `doors`; the hatches stand in `ways` (`kind: 'hatch'`).
- **The salt store is tight for the camera**: as a wolf it comes closer than 55 to him in 10 of 72 places there, in the other rooms in about one of twenty.

### js/lane.js
- The voice over the body still says `WORDS.cold` at the start and speaks at the first of the two swings. Both are on the PC's list already.
- "There is a carriage. Listen." has to go as well if the five minutes between two words of his are to hold in the lane. I would keep it, because it starts the lane.

### tests/screen.real.js
- `sizes` and `phone` need a real graphics card. They have not been run since the words of the talks, the wolf's voice and the lower word on low phones came in.

# Hand-in from thread b

## Thread a

## Thread c

## The PC

# Hand-in from thread c

## Thread b

### tests/wood.score.js
- It measures the streak of leaps (`s.hunt.best`), which is shown nowhere since the points are gone, and it is no test. It can go. `s.hunt.best` stays as long as `tests/wood.test.js` counts with it. The event `huntend` is gone, `rare` is still sent for that test.

## The PC

### js/moves.js
- A horse is taken like a deer for now: one bite and she is dead after a second. How he brings her down is yours. While `o.held` is set the cart stands and she rears and screams (`nags` in `crowd.js`).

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
