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

### js/geo.js, `buildNav`
- Seven squares beside the lowest flights of the two outdoor stairs count as free: six by the bell tower (8934, 5268) and one at (12780, 6824). Men who run past climb the stairs by mistake and stay up there (12 of 81 when it was measured). After `clear(x, y, 13, W.ground(x, y), 60)` add
  `&& !near(x, y, 14).some((p) => { const [u, v] = local(p, x, y); return p.kind === 'ramp' && p.base < W.ground(x, y) && abs(u) < p.hw + 14 && abs(v) < p.hd + 14; })`.
  Tried: 0 of 81 climb it and no corner is cut off. Not more than 14: with 19 an escape over the roofs is lost.

### js/city.js
- Streets 151, 152 and 154 (Needle Lane) meet at a corner from which a way ends 58 m short of the west gate road, and one from the court at (8900, 1940) ends 75 m short. The watch copes with both. A gap in the wall would be better.

# Hand-in from thread c

## Thread a

### index.html
- **`js/marks.js` has to be on the page.** After line 215, `<script src="js/crowd.js"></script>`, add `<script src="js/marks.js"></script>`. Until then nobody is followed in the browser, and one test fails on `claude/people`: "the page loads every file of the game, each once, and only files that exist" in `tests/play.test.js`, because the file is there and the page does not name it. Tried in a copy: with this one line every test passes.

### js/sim.js
- Line 42, `TRADE`: add `clerk: 'a clerk'`. Without it the page of the morning calls him "one of the townspeople". The carter and the man from the kitchen have a kind that is there already.

### js/lead.js
- Line 77 (`L.near`): count somebody who has seen the wolf as well: `|| (o.mark && o.mark.saw)` beside `o.held`. The clerk stays in mode `walk` when he takes fright, so that the crowd leaves him alone, and is never `startle` or `flee`.
- `WW.MARKS` and `WW.marks` fit it as it is on `claude/third-person` (6c9bbc2), and the stand-ins at its end can go. Played through in a copy with both: told by day, held until he has said all, killed, or left alone, for four nights in a row. All three lead on to each other as in your table. `WW.marks.end(s)` says why `where` is null, if you ever need it: `there` he went in at the last door, `home` he was let go and got home, `hurt` he was clawed and somebody brought him in, `''` he is dead.
- What he carries lies beside a dead one as `s.litter {kind: 'book'}` (`key`, `blanket`), and `carries.line` is what it tells.

## Thread b

### js/draw.js
- **The stalls of the market are full of goods at midnight**, and the shutters of the houses stand open after the bell. Handed on from thread a: it is about the look of the town, not its people.

### tests/wood.score.js
- It measures the streak of leaps (`s.hunt.best`), which is shown nowhere since the points are gone, and it is no test. It can go. `s.hunt.best` stays as long as `tests/wood.test.js` counts with it. The event `huntend` is gone, `rare` is still sent for that test.

## The PC

### js/figures.js
- The act `read`: both hands before him at about 42, an open book lies in them (`goods` in `crowd.js` draws it), head bent. The act `stand`, before the church: still, head down. Until then he stands there with his arms hanging.
- `LOOKS` has no `clerk`: a long dark coat (`hem: 6`), a hood, no beard would do. Until then he is dressed like anybody without a trade.

- The act `tend` is drawn as `work` for now: the carter beside his horse, one hand on her neck, the other at her hoof.

## Questions
From a thread to the PC: date, letter, question, and what you do until the answer comes. Answers stand under "Messages" in `ROUND.md`.

28 December 2026, c:
- **"All tests pass" and "only my own files" cannot both hold for a new file in `js/`**, because the page has to name it. I have kept to my own files and pushed with that one test failing, as said above. No other test fails.
- **Trotting openly down a street behind somebody ends in a scream after about 12 seconds**, and I have left it so. Whoever is followed looks round every 9 to 15 seconds, the watch is about, and the roofs and the dark sides of the streets are there for it. A wolf who simply trots 400 behind him in the middle of the street was dead within a minute in eight games out of eight. If that is too hard once the pin is there, the numbers are `T.look` and `T.see` in `marks.js`.
- The carter leads the horse on foot, at her head, and does not sit on the board: so the wolf can take hold of him, and the slow pace is good to follow. His way goes along the lanes of the carts from the west gate to behind the steward's house. When the stable of thread b is there, its place can be the first of his `walk`.
- I have named him who comes after the last one only by where he lives: "the child next door to Agnes". The child has no name and is not shown.
- The clerk's way ends at the door beside the steward's stair, not up in the room: he goes in there and is gone. If the player should see him hand the book over, say so.
