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

## Thread c

## The PC

### js/city.js (from b, message 9 point 5: light in the market)
The drawing is ready (`basket` and `hangs` in `js/draw.js`), only the lights themselves are missing. In `buildWorld`, in the place of the line `geo.use(w); w.lamps = w.lamps.filter((l) => geo.clear(l.x, l.y, 3, 0, 80));`:
```js
    /* Light in the market, where the watch wants to see who comes: an iron basket with a fire in it beside the first stall on the side of the west gate, another in the middle, at the stall next to the cross, and a lantern at a post of the weigh house, over against the stalls. */
    const row = w.stalls.filter((q) => abs(q.y - (sq.y - 160)) < 60).sort((p, q) => p.x - q.x), next = row.find((q) => q.x > sq.x), fires = [[row[0].x - 58, row[0].y], [next.x + 58, next.y]].map(([x, y]) => { add({ kind: 'basket', x, y, hw: 9, round: true, top: 52, low: true }); return { x, y, z: 50, r: 520, fire: true }; }).concat({ x: mh.x - 172, y: mh.y - 76 - 22, z: 82, r: 340, on: [mh.x - 172, mh.y - 76 - 8] });
    geo.use(w); w.lamps = w.lamps.filter((l) => geo.clear(l.x, l.y, 3, 0, 80)).concat(fires);
```
`sq` is the market and `mh` the weigh house, both are known there. It asks for the stalls and not for fixed places, so it holds when stalls move. Not at the market cross: there the clerk runs for the light and stands still for a moment, and "runs for a light" in `tests/marks.test.js` fails. With these lines on the town as it was on 29 December `marks`, `guards`, `lamps`, `market` and `wood.draw` pass; everything else has to be run again with the new alleys. `tests/market.test.js` sees by itself that the lights are there.

### The picture budget
- Town and wood stand at 49.78 of 50 MB, 49.81 with the lights in the market. New alleys and backyards have about 2,600 triangles left before `tests/wood.draw.test.js` says no. Fewer posts on sides and backs (`seen / 140` to `seen / 230` in `js/draw.js`) give only 0.12 MB back. Houses that become narrower help more: with all of them narrower by about a fifth on average the whole was 45.73 MB.

### docs/ART-DIRECTION.md
- Line 37 under "Not there yet" (house fronts too flat, a lamp a bare block): it can go once you have seen the new shapes on the card.
- To look at on the card, because it cannot be judged here: how bright the two fire baskets are (reach `r: 520`, a street lamp has 300), and whether the kerb stones shine too much in the rain.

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

- **29 December 2026, a: what may change so that whoever lets them live needs six to ten nights?** Message 10 asked for `T.heard` to be turned down until he does. It does not get him there: at 120 instead of 480 the careful script has 3 good nights in 30 and not 2 (numbers in `BUILD.md`, "The one he follows"). So I have left it at 480. He is lost before he has hold of anybody, because the watch sees him. What would turn it is fewer of the watch where the clerk sets out, by the guildhall, or a later hour for him, when they are further apart. Both change the town for everybody, so I have not done either without your word. It may also be that a person hides so much better than the script that nothing has to change: that only somebody who plays it can say.
