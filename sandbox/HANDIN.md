# Hand-in from thread a

What is still open in files that belong to somebody else, checked against the code after the merge of `claude/feel`. Whoever has done a point takes it out.

## The PC

Done and taken out: everything that stood here for `moves.js`, `body.js`, `camera.js`, `mood.js`, `figures.js` and `config.js`.

### js/moves.js, holding somebody without biting
- `js/lead.js` waits for `p.pin`: `{id, t}` while he holds them, null when he does not. It asks for nothing else, no event is needed. While held `o.held` has to be 1, because the crowd then leaves the person alone, and the watch hears them less through walls. He needs about ten seconds: one cry, then three lines.
- Until then E does it already: `p.hold` without `bit` counts the same, and C lets go. When `p.pin` is there, take `|| p.hold` out of `holds` in `js/lead.js`, or tell me: otherwise somebody he only carries in his arms goes on talking.
- **He should be able to go somewhere with them** when he holds them with `p.pin` too, as he can with `p.hold`. Where nobody hears them is the whole question, and it is seldom where he caught them.

### js/lane.js
- The voice over the body still says `WORDS.cold` at the start and speaks at the first of the two swings. Both are on the PC's list already.
- "There is a carriage. Listen." has to go as well if the five minutes between two words of his are to hold in the lane. I would keep it, because it starts the lane.

### tests/screen.real.js
- `sizes` and `phone` need a real graphics card. They have not been run since the words of the talks, the wolf's voice and the lower word on low phones came in.

## Thread b

The squares by the stairs and the two ways that ended short are done and joined.

### js/draw.js
- **A barred house does not look barred.** `s.town.shut[h] > s.time` says that house `h` has its shutters closed. `crowd.js` sets it after a fright, `lead.js` for a whole night when somebody has got away twice. One hears it fall shut, but the shutters are part of the fixed picture and stay open. Closed boards over the front windows of such a house, drawn like the lanterns that `WW.lanterns` hangs out, would do.

<<<<<<< HEAD
=======
## Thread c

### js/marks.js
- Ingram works with everything `js/lead.js` does (`tests/follow.test.js`, `tests/answer.test.js`). What the next two need so that it all fits: `trade` with its article ("a carter"), `carries.line` that can be read by itself, because the morning page says "You looked through what the carter carried." before it, and a last place in `walk` whose nearest door can be barred or have a man standing at it.
- In `talks` the last two lines are read again on the morning page and on the pause page. They have to make sense without the first.
- As soon as the carter and the man of the kitchen are in, the stand-ins at the end of `js/lead.js` go. That is mine to do.

### js/crowd.js
- **What a part lets Agnes say is cut off in one line out of three**, because her own counting speaks over it (15 to 21 of 49 lines of four seconds). That hits "It was never that many." Three places, tried together:
  - `hisDay`: `if (s.time - G.met > T.his.turn && d < 90 && !s.said.some((v) => v.id === o.id)) {`
  - `hisDay`: `if (!wat && near && s.time > o.next && !c && !s.said.some((v) => v.id === o.id)) {`
  - `his`: `s.said.length > 2 || A.lines || W.come` becomes `s.said.length > 2 || s.said.some((v) => v.id === A.id || v.id === W.id) || A.lines || W.come`
- **On the last quiet evening the street already speaks of bad nights**, barred shutters and more guards: six to ten such lines in seven minutes. Tried, with this none is left:
  - above `fresh`: `const UNEASY = /roof last night|whole sheep|It’s the nights|dogs wouldn’t stop|Twice the guards|before dark|bar the shutters|hour’s sleep|walk when it’s light|if you’re afraid/;`
  - at the start of `fresh(s, l)`: `if (s.story && s.story.part === 'evening') { const c = l.filter((q) => !UNEASY.test(typeof q === 'string' ? q : q.join(' '))); if (c.length) l = c; }`
  - in `mind`, before the last `return [t, q]`: `if (s.story && s.story.part === 'evening') t.push('quiet');`
  - `js/talks.js`: `quiet` into `TAGS`, and `!quiet` to the tags of `dogs-cart`, `keeper-ale` and `day-sleep`.
- **The night watchman passes the tavern.** The watch turns round before it by night now, out of earshot. The watchman among the people (`job: 'watch'`) does not: looked at again today, with seed 8 he comes to 323 units from its door and is within 480 for 19 of 150 seconds. If he counts as the watch, he should turn round as well.
- **A friend between two carts.** With seed 5 by day somebody hurt on the bridge is pulled towards door 163. A cart stops at (10801, 10591) and a closed carriage at (11035, 10590), almost nose to tail. He goes to and fro before the gap until his 40 seconds are over, and lets go. `round` in `crowd.js` should go round the end of the two, or wait for longer.
- **Trotting openly down a street still ends in a scream after about 12 seconds** in 17 of 20 games. The first seconds are quiet now. Somebody he follows has to be followed from the roofs or in the dark: see whether that is enough for your three.
- **The stalls of the market are full of goods at midnight**, and the shutters of the houses stand open after the bell (`js/draw.js`, whoever has the look of the town).
- **Bearers at the well.** With seed 6 a body at (10942, 7363) is lifted three times, set down each time at (10942, 7378), and stays there. Fifteen other tries (seeds 1 to 8, there and at the market) end well or find no bearers in time. It looks as if one of the two is stopped by what stands beside him.

### js/animals.js
- **A bird to leap at is marked while he holds somebody**, often in the middle of the picture, while the clerk talks. In the line that begins `if (p.form !== 'wolf' || p.eat || s.over || p.stun > 0`, `s.over ||` becomes `s.over || p.hold ||` (and `p.pin` when it is there). Tried: both the sign and the glow are gone, `animals.test.js` and `hunt.test.js` pass.
- `hunt`, `huntend` and `rare` are sent, but neither the screen nor the sound listens to them since the points are gone.
- `tests/wood.score.js` measures the streak of leaps (`s.hunt.best`), which is shown nowhere since then. Both can probably go together.

>>>>>>> origin/claude/third-person
# Hand-in from thread c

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

<<<<<<< HEAD
28 December 2026, c:
- **Trotting openly down a street behind somebody ends in a scream after about 12 seconds**, and I have left it so. Whoever is followed looks round every 9 to 15 seconds, the watch is about, and the roofs and the dark sides of the streets are there for it. A wolf who simply trots 400 behind him in the middle of the street was dead within a minute in eight games out of eight. If that is too hard once the pin is there, the numbers are `T.look` and `T.see` in `marks.js`.
- The carter leads the horse on foot, at her head, and does not sit on the board: so the wolf can take hold of him, and the slow pace is good to follow. His way goes along the lanes of the carts from the west gate to behind the steward's house. When the stable of thread b is there, its place can be the first of his `walk`.
- I have named him who comes after the last one only by where he lives: "the child next door to Agnes". The child has no name and is not shown.
=======
- 28 December 2026, a: **Whoever only ever plays nights never hears of the clerk**, because a lead begins with a talk by day. The pause page says "You have heard of nobody yet. People talk by day." and nothing else does. Is that enough, or should the first night begin with a lead already known? Until then it stays as it is: `ROUND.md` says that he finds it by day.
>>>>>>> origin/claude/third-person
