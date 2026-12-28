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

## Thread c

### js/crowd.js
- **`s.before` is filled now**, and holds the dead of all nights before, each with its `night` and with `found` as it was in the morning. A kill by day carries the number of the night before it. Three places read it as if it were only last night (all three tried, with these changes they are right):
  - In `mind`, `was`: whoever died in the first night is still said to have died "last night" in the fifth, and the widower buries his wife again every day. Add `&& v.night === s.night.n - 1` to the filter, or lines of their own for those who died longer ago.
  - In `mind`, `gone` and `was`: whoever nobody found is mourned as buried the next day. `gone = mine.find(...) || (s.before || []).find((v) => v.found === null && f.kin.includes(v.id))`, and in the filter for `was` also `&& v.found !== null`. Then his people ask for him, as in the night itself.
  - In `woodman`: a man in the wood takes the name of one who is dead since the night before. `!s.dead.concat(s.before || []).some((v) => v.name === q.name)`.
- **What a part lets Agnes say is cut off in one line out of three**, because her own counting speaks over it (15 to 21 of 49 lines of four seconds). That hits "It was never that many." Three places, tried together:
  - `hisDay`: `if (s.time - G.met > T.his.turn && d < 90 && !s.said.some((v) => v.id === o.id)) {`
  - `hisDay`: `if (!wat && near && s.time > o.next && !c && !s.said.some((v) => v.id === o.id)) {`
  - `his`: `s.said.length > 2 || A.lines || W.come` becomes `s.said.length > 2 || s.said.some((v) => v.id === A.id || v.id === W.id) || A.lines || W.come`
- **On the last quiet evening the street already speaks of bad nights**, barred shutters and more guards: six to ten such lines in seven minutes. Tried, with this none is left:
  - above `fresh`: `const UNEASY = /roof last night|whole sheep|It’s the nights|dogs wouldn’t stop|Twice the guards|before dark|bar the shutters|hour’s sleep|walk when it’s light|if you’re afraid/;`
  - at the start of `fresh(s, l)`: `if (s.story && s.story.part === 'evening') { const c = l.filter((q) => !UNEASY.test(typeof q === 'string' ? q : q.join(' '))); if (c.length) l = c; }`
  - in `mind`, before the last `return [t, q]`: `if (s.story && s.story.part === 'evening') t.push('quiet');`
  - `js/talks.js`: `quiet` into `TAGS`, and `!quiet` to the tags of `dogs-cart`, `keeper-ale` and `day-sleep`.
- **The night watchman passes the tavern.** The watch turns round before it by night now, out of earshot. The watchman among the people (`job: 'watch'`) does not: with seed 8 he comes to 283 units from its door and is within 480 for 21 of 200 seconds. If he counts as the watch, he should turn round as well.
- **A friend between two carts.** With seed 5 by day somebody hurt on the bridge is pulled towards door 163. A cart stops at (10801, 10591) and a closed carriage at (11035, 10590), almost nose to tail. He goes to and fro before the gap until his 40 seconds are over, and lets go. `round` in `crowd.js` should go round the end of the two, or wait for longer.
- **Trotting openly down a street still ends in a scream after about 12 seconds** in 17 of 20 games. The first seconds are quiet now. A lead has to be followed from the roofs, or in the dark: see whether that is enough for somebody who follows one person.
- **The stalls of the market are full of goods at midnight**, and the shutters of the houses stand open after the bell (`js/draw.js`, whoever has the look of the town).
- **Bearers at the well.** With seed 6 a body at (10942, 7363) is lifted three times, set down each time at (10942, 7378), and stays there. Fifteen other tries (seeds 1 to 8, there and at the market) end well or find no bearers in time. It looks as if one of the two is stopped by what stands beside him.
- People do not go up stairs into rooms yet. The watch does: `way(..., z)` in `guards.js` and `settle` in `sim.js` are free for use.

### js/animals.js
- **An animal that a part of the story puts somewhere.** `kind: 'goat'` stops the rules at once, and any animal is gone after a walk to the town, so an evening that waits for her could never go on. Not `own: 1`: those are the hounds, and they pant and growl. Tried with a flag of its own, `part: 1`: in `people()` `< KEEP || o.rare)` becomes `< KEEP || o.rare || o.part)`, and in the loop of `step` `if (o.own) continue;` becomes `if (o.own || o.part) continue;`. It does not move by itself then, and it is still there when he comes back. Her shape is the PC's (`js/figures.js`).
- Dead animals vanish after 60 seconds (`if (o.t > 60) { o.mode = 'gone'`). The body should stay, as it does with people.
- `hunt`, `huntend` and `rare` are sent, but neither the screen nor the sound listens to them since the points are gone.
- `tests/wood.score.js` measures the streak of leaps (`s.hunt.best`), which is shown nowhere since then. Both can probably go together.

# Hand-in from thread c

## Thread a

### index.html
- **`js/marks.js` has to be on the page.** After line 215, `<script src="js/crowd.js"></script>`, add `<script src="js/marks.js"></script>`. Until then nobody is followed in the browser, and one test fails on `claude/people`: "the page loads every file of the game, each once, and only files that exist" in `tests/play.test.js`, because the file is there and the page does not name it. Tried in a copy: with this one line every test passes.

### js/sim.js
- Line 42, `TRADE`: add `clerk: 'a clerk'`. Without it the page of the morning calls him "one of the townspeople".

### js/lead.js: what the people followed offer
- `WW.marks.at(s)` is the second of the night in which he sets out, 50 to 90, always the same for one seed. `WW.marks.put(s, key, warned)` sets him on his way at once and gives his id, or 0: he is about already, or he has died in this night or an earlier one.
- `WW.marks.where(s)` is the person while he is alive and outside, also while he is held. When it is null, `WW.marks.end(s)` says why: `there` he went in at the last door (`away`), `home` he was let go and got home, `hurt` he was clawed and somebody brought him in (I would count that as `away`), `''` he is dead: then his line is in `s.dead`.
- Let go he runs home by himself, in the first step in which `p.pin` is null. While he is held whoever was with him runs away. What he says from `talks` is yours, by `say(s, o, line)`.
- By day a porter or a carter tells of him, one of them a day. In that step `s.talk` begins with `s.talk.lead = 'clerk'`: that is the moment for `known`. `WW.marks.hint(s)` says whom Tom could be told about now: the clerk if `s.lead` is null, after `over` the next one, or the same one after `away`.
- `carries.what` lies beside him as `s.litter {kind: 'book'}` for as long as a night lasts, and `carries.line` is what it tells.

## The PC

### js/figures.js
- The act `read`: both hands before him at about 42, an open book lies in them (`goods` in `crowd.js` draws it), head bent. The act `stand`, before the church: still, head down. Until then he stands there with his arms hanging.
- `LOOKS` has no `clerk`: a long dark coat (`hem: 6`), a hood, no beard would do. Until then he is dressed like anybody without a trade.

## Questions
- **"All tests pass" and "only my own files" cannot both hold for a new file in `js/`**, because the page has to name it. I have kept to my own files and pushed with that one test failing, as said above. No other test fails.
- The clerk's way ends at the door beside the steward's stair, not up in the room: he goes in there and is gone. If the player should see him hand the book over, say so.
