# This round: the last quiet evening

Read `BUILD.md` first, it says how the game is built.
This file says who owns which file right now and what each place is building.
Where the two disagree, this file wins.
The PC joins everything on `claude/feel`, tests it on a graphics card and updates the game page.

## Rules for everybody
- Every file has one owner. Need a change in somebody else's file: write down the file, the line and the exact change, and hand it in with your report.
- Push every finished piece by itself, as soon as its tests pass. Do not save up a whole round.
- Merge `claude/feel` into your branch before each push, and run all tests after the merge.
- Read this file again from `origin/claude/feel` before you start each new piece. It changes while you work, and nobody can send you a message.
- Commit messages are plain, with no co-author lines and no session links. The repository is public: no private names, paths or addresses in it.
- Never loosen a test to make it pass. If a rule has changed on purpose, change the test to the new rule and say so.
- Take things out for real. No dead code behind a switch.
- Words on screen are short and plain, and nobody is funny.
- Dark and serious, but held back: weight, sound, shadow and what is left behind, not detailed gore. Children are never hurt.
- At most four helpers at once in the cloud, and no picture tests there beyond a quick look: the PC does those on its card.

## Where the game is going
The player found it arcade-like, too quick, and killing too easy: a feeding frenzy without consequences.
It becomes a dark, grounded story. A poor farmer from a village outside the walls is cursed, and looks for his child in a town that belongs to a few hidden lords.
He does not grow any more. He gets stronger, hairier and more like a wolf, but he always fits through the same doors, because he will go into houses.
People have names, homes and families. Whoever he kills stays dead, lies where he fell, is found, and is missed.
The people, the lords, the tone and the care rules are in `docs/WORLD.md`. Read it before you write a single word that somebody says.
The first scene that has to hurt is in `sandbox/LANE.md`.

## Owners

| Who | Files |
|---|---|
| PC | `js/lane.js`, `js/body.js`, `js/camera.js`, `js/config.js`, `js/aim.js`, `js/moves.js`, `js/beast.js`, `js/wolf.js`, `js/figures.js`, `js/mood.js`, `js/gfx.js`, `tools/voices/` and their tests (`lane`, `body`, `moves`, `chomp`, `hides`, `ledges`, `bodies`, `wolf`, `figures`, `gfx`), and `look/` on `claude/look` |
| Thread a, rules (`claude/third-person`) | `js/guards.js`, `js/boss.js`, `js/fight.js`, `js/night.js`, `js/sim.js`, `js/view.js`, `js/main.js`, `index.html`, `js/audio.js`, `js/tempt.js`, `js/story.js` (new) and their tests (`guards`, `boss`, `fight`, `night`, `morning`, `play`, `senses`, `screen`, `talk`, `tempt`, `story`) |
| Thread b, places (`claude/world`) | `js/city.js`, `js/geo.js`, `js/mesh.js`, `js/draw.js`, `js/wood.js`, `js/draw_wood.js` and their tests (`city`, `geo`, `rooms`, `indoors`, `alley`, `wood`, `wood.draw`) |
| Thread c, people (`claude/people`) | `js/names.js`, `js/talks.js`, `js/crowd.js`, `js/animals.js`, `js/evening.js` (new) and their tests (`names`, `talks`, `crowd`, `animals`, `evening`) |
| Thread d, film (`claude/film`) | `film/` and `docs/FILM.md`, nothing in `sandbox/` |

Numbers in `config.js` that only your files read: say which value you want, or keep them in your own file.

## Names the lanes share
A name here may be added to, never renamed.

**Strength.** `p.might` 0..3 takes the place of `p.size`. It says how strong he is and how much of a wolf he looks, never how big he is.
Every wolf is 80 tall upright, 46 on all fours and 17 in radius. `CONFIG.wolf.scale` is gone.
How he gets there stays as it is for now (`p.growth`, `CONFIG.wolf.grow`).

**A meal goes in pulls, and the body stays.** `p.eat` is `{id, t, total, on, n, k}`.
`n` counts the pulls and `k` runs 0..1 through each. One pull lasts 1.1 s: he bites in, braces his front paws and tears back.
The event `tug {x, y, z, id, n}` comes at `k` 0.55, when it gives way.
A person or a guard is eight pulls, a deer, a cow or a boar six, somebody great ten, a hare two.
Only what he can swallow whole is gone afterwards: birds, squirrels, rats, mice.
Hunger, health and strength come with every pull and not at the end, so he can stop after any of them.
`o.eaten` 0..1 stays on the body for good. At 1 there is nothing left worth having (`o.done: 1`): it cannot be eaten again, but it can be dragged, hidden and found.
The body never goes under and never turns `gone` because of a meal.
`fight.js` keeps these numbers, `beast.js` and `figures.js` draw from them.

**The dead.** `s.dead[]` is `{id, name, who, x, y, z, how, eaten, t, found, by}`: `how` is `claw`, `bite`, `fall`, `throw` or `trap`, `found` is null or the time, `by` who found him.
`fight.js` adds the line when somebody dies, `crowd.js` and `guards.js` fill in `found` and `by`.
A body lies there until somebody carries it off. At most 24 lie about; the one furthest away that nobody has found goes first, and its line in `s.dead` stays.

**Names.** Every person has `name`, `home` (the number of a door, or null) and `kin` (ids). Guards have a `name`. No name twice in one night.

**Rooms.** `geo.world.rooms[]` is `{id, kind, name, x, y, a, hw, hd, floor, ceil, doors, lamps}`: a box one can walk into, given by its inside.
`doors[]` is `{x, y, a, w, open}`. `lamps[]` is `{x, y, z, r}`, a hearth or a candle.
`geo.room(x, y, z)` gives the room a point is in, or null.
Doors are at least 48 wide and 92 high, ceilings at least 112, and between the furniture there is a way at least 52 wide, so that the wolf gets in and out on all fours and upright.
Walls, lid and furniture are ordinary solid parts, so everything that asks `geo` keeps working.
The PC does the camera and the light inside, and writes `p.room` (the id, or null).

**Talking.** As a man, E next to somebody who is not running talks to him.
`s.talk` is null or `{id, name, lines, i, t}`: `crowd.js` starts it, goes on with every press of E, and ends it when he walks away or somebody screams.
`crowd.js` sets `s.tip = {key: 'E', text: 'Talk to Alice', act: 'talk'}`. `view.js` paints the name and the line at the bottom of the screen, large enough for a phone.
While `s.talk` is set the crowd's other words are not painted.

## Where this round stands
Everything that was finished by the evening of 27 December 2026 is joined on `claude/feel`: threads a, b and c with all their pieces, except thread c's last one (up the stairs, in `crowd.js`).
What each piece does is in `BUILD.md`. The old lists are in the history of this file.
Merge `claude/feel` before you begin. Do not use `claude/preview`, it is only the PC's workbench.

**This round builds the first part of the story as a scene that can be played: "The last quiet evening".** One part, done properly, before the next one is begun.
His home, the village, Agnes, Wat, the steward and the goat's talks are there already. What is missing is an evening that leads from one thing to the next.

### The last quiet evening, as it is played
The player is Tom, in the late light, and walks through it himself. No clock, no map, no counter, and nobody tells him what to feel. About four minutes.
1. He comes home from the fields along the village street. People greet him shortly. The steward's round is over, and one hears it in what they say.
2. The goat has got out and stands at the neighbour's fence. He brings her back to her pen. (E, and she goes with him.)
3. Agnes counts at the table: what is owed, what they have. The sum is wrong by one, and she knows it. "It was never that many." The stick goes on its nail beside his father's.
4. Wat shows him the small wooden horse. One leg is not done yet. Tom may sit down with him, as long as he likes. Wat whistles and stops before the last note.
5. Three bowls. They eat. Nothing happens, and that is the point.
6. The bell, far away. Everybody in the street stops for one breath, and Agnes goes on filling the third bowl. Then hard light falls through the cracks of the door, and hooves. **Here the played part ends and the film begins.**
Whoever does things in another order, or walks off, is never scolded and never stuck: the next thing waits for him.
The owner may still want the film to begin earlier or later. So every step stands by itself and can be left out.

## Names this round shares
**The story.** `s.story` is null (the free night, as it is now) or `{part, step, t, seen}`: `part` is `evening` for now, `step` the name of the step, `t` seconds in it, `seen` what he has already done. Only `story.js` writes it.
`WW.story.part(name, {start(s), step(s, inp, dt), done(s)})` puts a part in. While `s.story` is set, the night, the guards, the bosses and the hunger stand still unless the part asks for them.
**The dead of other days.** `s.before[]` is the list of lines of `s.dead` from earlier nights, each with `night`. `crowd.js` reads it already (`lostTo`), and nobody fills it yet.

## Thread a: rules, the night, the screen
Owner of the files in the table above, and of the new `js/story.js` and `js/tempt.js` with their tests.
**Hunger was changed on the PC, on 28 December 2026.** The loss of control is gone: there is no `p.rage`, `p.woke` or `p.lull` any more, no events `rage`, `calm`, `evade` or `rival`, and no `WW.rageSays`.
Do not build on any of them. Read `WW.hunger(p)` and `WW.starving(p)`, both 0..1; "Hunger" in `BUILD.md` says the rest.
0. **Your hand-in.** It exists only in your session. Put it on GitHub as `sandbox/HANDIN.md`, only what is still open after the merge of `claude/feel`, sorted by whose file it is.
1. **One night follows from the last.** `s.before`: whoever he killed stays dead the next day and the next night, is missing at his door and his trade, and is asked for. What he has lost of Wat, his strength, his hunger and the number of the night go on as well.
   It is kept in the browser by itself, at every dawn and at every step of the story, as plain JSON with a version number. A damaged or older entry never stops the game: it begins anew and says so in one line.
   The first page then offers "Go on" and "Begin again". "Begin again" asks once. This is also the way back for somebody who has lost all five pieces of Wat.
   With tests: three nights in a row; saved and loaded in the middle of a day; a damaged entry; a browser that allows no storage.
2. **The frame of the story**, `js/story.js`: the parts in their order, the step he is at, saving at each step, and a way to start any part from the address (`?part=evening`) for tests. Perkin's lane stays as it is and keeps `s.lane`.
   Push it early with an empty part `evening` in it, because thread c waits for it.
3. **The screen in the story.** Words of the people as in the lane. Hints only when somebody has not known for a while what he can do. At the end of the evening a dark picture that waits for the film: `WW.story.film(name)`, which for now shows the title and goes on.
4. **The night watch and the tavern.** At night two men now walk past the tavern's door. The tavern lives from no watch coming there. By night they turn round before it, out of earshot. By day they may pass.
5. **What the next day says.** The morning page of a later night does not repeat the dead of the earlier ones. It says in one line that they are still missed.
After 5 stop and say so.

## Thread b: places
Owner as in the table above. The picture budget is 40 MB, and at most 45 after this round.
1. **The tanners' yards**, where he wakes on the first morning. Pits with planks over them, hides on frames, a shed, a heap of rubbish that one can lie behind unseen, a ditch down to the river. Two ways out: past the place where the watch will stand, and a wet one along the ditch. Room for the watch, a clerk at a small table and a sheet that covers somebody.
   New: `spots.tanners` `{x, y, a, wake, watch, clerk, sheet, ways}`, each a place with a direction.
2. **The washing place by the river**, as a real place. Thread c has put Hawise on the bank outside the west wall already, with a plank, a bush and a line that `crowd.js` draws itself (`washPlace`, `linen`). Build it there: worn steps to the water, two planks, posts with a line, a willow, a path to the west gate.
   New: `spots.wash` with the same places inside that `washPlace` gives (`scrub, wring, hang, line, clothes, bush, wake, edge, top`), so that thread c can take its own out.
   From there one sees the rock where the map ends (`crag`, on the far bank): tall dark slabs with the sky through the cracks between them. Close the cracks, and let it read as a wooded hill, not as a wall of planks.
3. **His home in the evening.** A pen for the goat, a fence at the neighbour's where she stands, a nail for the sticks by the hearth with two old ones on it, three places at the table, a door with cracks that light can fall through, and before the door free ground for two riders and a closed carriage that can turn there.
   The table can be taken apart later, so it is a part of its own with a key. New: `spots.home` gets `pen, fence, nail, table, seats[3], hearth, crack, riders`.
4. **The neighbour's door**, for the end of the demo: a cottage in the village with a child's things before it, and open, level ground of 20 m for a fight, with two things he can throw or be thrown against. New: `spots.neighbour`.
5. **The new look.** Wait until the PC has pushed the first street and a note here on how it is built.
After 4 stop and say so.

## Thread c: people
Owner of `js/names.js`, `js/talks.js`, `js/crowd.js`, `js/animals.js`, the new `js/evening.js`, and their tests.
What the PC changed in your files while joining: a dog no longer goes under a cart that holds a crossing (`cowed`, `c.node`). It stood there for up to 26 seconds, and every other cart waited, one of them for 69. Now nobody waits longer than about 30.
1. **Up the stairs, in `crowd.js`.** It was the last piece of your old list. The code it needs is on `claude/feel` now, it was not on GitHub before. The `go` of `crowd.js` gets one more last argument `z`, the height of the goal or undefined for the street, and hands it and `o.z` on to `geo.walkable` and `geo.route`. Then Osbert can go up to his room, and a guest to his bed.
2. **The last quiet evening**, `js/evening.js`, by the steps above. It is yours from the first word to the last: who stands where, who says what, what he can do, what happens when he does nothing.
   Until thread a has pushed `story.js`, write it as a part with `start`, `step` and `done`, and drive it from your own test. Until thread b has pushed the new places in the home, use the ones that are there and keep yours in one list.
   Agnes and Wat are warm and short. Nobody explains anything. No word about vampires, wolves or curses, and nobody is afraid yet: only the sum, and the steward who counts one too many.
   No child is ever in danger on the screen in this part. What happens to Wat is told by the film.
   With a test that plays it to the end in five different orders, and one that does nothing at all.
3. **The day after.** The seven talks for a next day that nobody can hear yet, and ten more: about whoever is missing, by name, about the watch, about the price of a lantern. They need `s.before` from thread a.
4. **Hawise in thread b's place**, once `spots.wash` is on `claude/feel`: take `washPlace` and `linen` out, keep everything she does.
After 4 stop and say so.

## Thread d: the film
Owner of `film/` and of `docs/FILM.md`.
**The owner wants both: the whole film in ink first, and then the same film realistic.** Both test shots were good enough to go on with.
1. **`docs/FILM.md`**: "The look", "Making it" and "First step" describe the rejected try. Write them anew for the two ways, from what you learnt with "The shadow". Short.
2. **The whole film as an ink storyboard**: one drawing for each of the 14 shots, 1280x720, in the way of `film/ink/`, and all of them on one sheet, `film/out/board.png` (under 4 MB). Then the same drawings as a film of 90 seconds with the right lengths, the sounds that exist and the words as subtitles, `film/out/board.mp4` (under 6 MB).
   This is what the owner looks at first, so show it in the chat as soon as it is there, and go on with 3 without waiting.
3. **The shots in ink, moving**, each pushed by itself and shown: first shot 1 (the lantern, the hands, the stick that is cut and split), because hands and wood show whether the pen can do more than a wall. Then 4, 5 and 6, the riders, Tom on his knees, Wat who walks to the carriage. Then 9, which is "The shadow" and is there already, longer. Then the rest.
   People are the hard part. They must have weight, real proportions and faces one believes, mostly in the dark, never cute and never a caricature. If a face does not hold, show the hands, the back or the edge of light instead, and say so.
4. **After the ink film is complete**: the same shots realistic, in the same order. Not before.
The care rules of `docs/WORLD.md` hold for every outline: no long noses, no purses, no pointed hats, no sign of any faith. The lords are read by a hawk on a fist, spurs, fur edges and a dragon on the carriage door.
No child is ever shown hurt. Wat is calm, and that is the terrible thing.

## PC
1. Join, test on the card, update the game page and the one on Cloudflare.
2. The art test on `claude/look`: the people of the lane made anew, fewer of them, more room to move, and a leap.
3. Then that way of drawing in the game: the wolf, Tom and one street, with a note here for thread b.
4. Perkin's lane: what Perkin does, closed eyes, the lantern he puts down, and the wolf held back by himself. Fewer words over the body: "He is cold already. We are not." and the words at the first swing go.
5. How the evening looks: the light through the cracks, the fire, three people at a table.
6. Strength that shows on his body.
7. The voices, once the owner has picked them by ear.
