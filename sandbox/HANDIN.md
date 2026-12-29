# Hand-in from thread a

What is still open in files that belong to somebody else, checked against the code after the merge of `claude/feel`. Whoever has done a point takes it out.

## The PC

Done and taken out: everything that stood here for `moves.js`, `body.js`, `camera.js`, `mood.js`, `figures.js` and `config.js`.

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

### js/view.js
- Line 43, the fixed lamps: take out `G.cap(l.x, 0, l.y, l.x, l.z - 8, l.y, 2, 1.6, hex('#4d3c2c')); `. The lamps now hang from an arm on the wall or stand on a post of their own (`lamp` in `draw.js`), and until that is out every hanging lamp has a pole under it by night. The sprite, the bright box and the light stay as they are.
- Line 44, the lanterns hung out in a warned street: put `WW.lantern(G, l);` in the place of the two calls `G.cap(l.x, l.z + 7, ...); G.cap(l.x, l.z + 15, ...);`. It draws plate, bars, cap, hook and arm round the flame. The sprite, the bright box and the light stay.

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
