# This round: heavier, more serious, and nothing without a price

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
| PC | `js/lane.js` (new), `js/body.js`, `js/camera.js`, `js/config.js`, `js/aim.js`, `js/moves.js`, `js/beast.js`, `js/wolf.js`, `js/figures.js`, `js/mood.js`, `js/gfx.js`, `js/voices.js`, `tools/voices/` and their tests (`body`, `moves`, `chomp`, `hides`, `ledges`, `bodies`, `wolf`, `figures`, `gfx`) |
| Thread a | `js/guards.js`, `js/boss.js`, `js/fight.js`, `js/night.js`, `js/sim.js`, `js/view.js`, `js/main.js`, `index.html`, `js/audio.js` and their tests (`guards`, `boss`, `fight`, `night`, `play`, `senses`, `screen`) |
| Thread b, places | `js/city.js`, `js/geo.js`, `js/mesh.js`, `js/draw.js`, `js/wood.js`, `js/draw_wood.js` and their tests (`city`, `geo`, `wood`). Until the rooms are pushed also `js/crowd.js` |
| Thread c, people (`claude/people`) | `js/names.js` and `js/talks.js` (new), `js/animals.js` and their tests. `js/crowd.js` and its test from the moment thread b's rooms are on `claude/world` |
| Thread d, film (`claude/film`) | `film/` (new), nothing in `sandbox/` |

`figures.js` is the PC's this round, because bodies in the jaws, dragged and eaten belong together with the wolf's movements.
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

## Thread a
In this order, each pushed by itself:
1. **No more score.** Points, chains, multipliers, the three goals of a night, ranks, best moments and everything on the screen that belongs to them are gone. On the screen stay health, breath and hunger, and those only while they matter. `WW.points` stays as an empty function until the last caller in the other lanes is gone.
   In the place of the results, the morning says plainly what he did: who is dead, by name, who was found and who is only missing, and who saw him.
2. **A meal in pulls, and the body stays.** The rules above, in `fight.js` and `night.js`. `s.dead`. Sounds for `tug`: cloth, a low growl, breath. Nothing wet for its own sake.
3. **Killing is hard, and it costs.** A guard who sees him coming is a real fight: the weakest wolf loses about a third of his health against one man with a bill, two are dangerous, three are a reason to run. Unseen, from behind or from above, one man still goes down in one move.
   A scream is heard and answered by guards who really walk there from somewhere. Nobody appears out of nowhere.
   What a street has seen it does not forget after a minute: it stays warned until dawn, with more light, fewer people and men in pairs.
   The PC makes the wolf slower to start, to turn and to strike at the same time. Do the rules first and the last fine tuning once that is on `claude/feel`.
4. **The words of a talk** on the screen, once thread c has pushed `s.talk`.
5. **Perkin's lane:** what `LANE.md` lists under "What thread a hands in". Do it right after piece 2 and 3 are pushed, before the words of the crowd's talks. Build against the names in that list, the PC pushes `js/lane.js` itself.
6. **From the PC, with the heavier movement** (`claude/feel` from 91b9644 on), at your next push:
   - The numbers have shifted. Losing control without help is survived in 28 of 90 games now, it was 57. Bring that back to about where it was, by the rage itself and not by a faster wolf. The hunter against a clumsy player fell from 25 to 8 of 100.
   - The slide has new events: `skid {x, y, z, v, wet, slip}` while he slides and `grip {x, y, z, v, wet}` when the paws hold again, `v` and `wet` from 0 to 1. Suggested, not tried in the game:
     - `view.js`, the shake table: `grip: 1.5` beside `whip: 3`.
     - `view.js`, in place of `else if (f.k === 'skid') dust(2, 40);`: dust by `v`, less of it and grey-blue spray when `wet` is over 0.3, and on `grip` one short burst.
     - `audio.js`: `skid` louder and higher with `v` and duller with `wet`, with claws on stone about every 0.09 s; `grip` one claw and one dull thump.
   - `moves.js` and `animals.js` no longer call `WW.points`, and their tests no longer ask for points. The empty function, its test line and `CONFIG.points` can go.
7. **From thread b's rooms** (`claude/world` from 2902b52 on). Check each one first, they are reports and not yet proved here:
   - `sim.js:59`: people count as arrived one point too early.
   - `guards.js:219` and `:244`: patrols never go west of x 5900, and guards who search never look into rooms.
   - `audio.js:210` and `:213`: the ground of the village should sound like earth, the steward's floor and stair like wood.
   - `view.js:157`: the map leaves out the low cottages.
   - Not needed: lamps in rooms by day. The PC does the light inside, it comes with its next push.

8. **What eating a person costs.** By "Killing, eating, hunger" in `docs/WORLD.md`. A person or a guard fills and heals him for this night and gives no lasting strength (`p.growth` stays as it was); animals and the great ones go on as now.
   Each one he has eaten from takes a piece of Wat. New: `s.lost`, a number that goes up by one at half of `o.eaten`, and the event `lost {n}`. It is kept from night to night with the rest of what is saved. The morning page says in one plain line what he no longer knows of the boy, from a fixed list in a fixed order: the tune, the colour of his eyes, his laugh, how old he is, and last his name. Never a joke, never a number.
9. **Starving.** By the same section: starving, he turns by himself toward the nearest beating heart, and the player can only lean him away. Whoever is nearest counts, not whoever is worth most. What he does to a great one in that state stays as it is. Children are never a target and never near.
10. **The wolf's voice, as words.** By "The wolf and the voice" in `docs/WORLD.md`: at most once in five minutes, at most ten words, no name beside it, silent near Agnes and near children. Shown like `s.lane.word`, in the middle of the screen. About 30 lines by what is happening: he smells blood, he hears a heart behind a door, he is refused, he starves, he has eaten. The sound comes after the owner has picked a voice.
   In Perkin's lane the voice speaks too often over the body, and it says "we" there already. Say what you would take out, the PC changes `lane.js`.
11. **Up the stairs.** Thread b's ways with heights are on `claude/preview` (`BUILD.md`, "Ways with heights"). Nobody uses them yet, so a guard cannot follow the wolf into a room upstairs, and people far away drop to the ground floor. Merge `claude/preview` first. Then, by thread b's list, each one checked before it is changed:
   - `sim.js`, `settle`: far from the player the floor comes from `geo.level(o.x, o.y, z)`, with `z` the higher one of his own height and that of the point he walks to, and no longer from `world.ground`.
   - `sim.js` `go` and `guards.js` `way`: one more last argument `z`, the height of the goal or undefined for the street, and with it `geo.walkable(o.x, o.y, x, y, o.z, z)` and `geo.route(o.x, o.y, x, y, limit, o.z, z)`.
   - `guards.js`, where he decides whether he can get at the wolf: somebody upstairs counts as within reach (`geo.indoors`), somebody on a roof does not. The search may then go into rooms upstairs as well.
   With a test: the wolf goes in at the steward's window, a guard who saw it comes up the stair, and goes down again after the hunt.

## Thread b
In this order, each pushed by itself:
1. **The village outside the walls.** Eight to twelve poor cottages with a well, a small chapel, pens, strips of field and the lord's mill, and a road to the west gate. Low, crooked, thatched, dark, and clearly poorer than anything inside the walls. One cottage is his home. New: `spots.village` and `spots.home`, and by day the man starts there.
   The picture budget stays: under 700,000 triangles and 50 MB. The town is close to it now, so save somewhere else first and say where.
2. **Rooms.** First his home and one tavern that people really use, with a hearth, tables, benches and a back door. The tavern stands in the village, on the west road: no curfew watch goes there, so people sit in it and talk at night as well. By the rules above. A test walks the wolf and the man in through every door, round the room and out again.
3. **Two more rooms.** Osbert's upper room in the steward's house (a window one can get in by, a table, the lord's halves of the debt sticks on pegs) and the cold kitchen in the yard behind it (spits, barrels of salt, a nail with a belt). By the same rules. New: `spots.steward` and `spots.kitchen`.
4. **Lantern Alley as a place.** Perkin's step, his shutter and a bench by his door, and room for the closed carriage at the far end, at the coordinates in `LANE.md`. The way over the low north roofs stays open. New: `spots.perkin`.
5. **Room in the picture budget.** 49.7 of 50 MB are used, and the new look will need some of it. Bring it down to 40 MB or less, with no difference one can see from the street or from a roof, and with every climbing hold where it is. Say what was saved where.
6. **Ways into rooms.** `geo.route` with heights, so that a guard or a guest can walk to an upstairs room and back, with a test. Then hand thread a the call it needs in `sim.js` and `guards.js`.
7. **The new look.** The owner has said yes to the direction on 27 December 2026: dark, wet, lit by windows, as in the preview on `claude/look`. The order is the wolf first, then the town street by street. Wait with the houses until the PC has pushed the first street of the game in it and a note here on how it is built. Stop after 6 until then and say so.
   Pieces 1 to 6 are done and joined.

Once your rooms are pushed, `js/crowd.js` and its test go to thread c. Hand it over with a clean test run, and write in `BUILD.md` what is open in it.
Names, talking and what happens to the dead are thread c's now.

## Thread c
Work on the branch `claude/people`, made from `claude/feel`. In this order, each pushed by itself:
1. **Names, homes and families**, in the new file `js/names.js`: for a seed it gives everybody a name, a home and kin, by the names above. True English and Norman names of the 1200s, no name twice in one night. It is a file of its own with its own test, so you need nobody for it. Joining it to `crowd.js` comes with piece 3.
2. **What people say**, in the new file `js/talks.js`: who says what, by trade, place, time of day, what he has seen and what the night before did to him. Two to four short lines a talk, at least 40 different talks, none twice in one night. It also gives the lines of `docs/WORLD.md` their place: "He's in service. He's well placed." from three different mouths, the carter's wax, the wife whose husband has paid. The rules for debt and care there are strict.
3. **`crowd.js`**, once thread b's rooms are on `claude/world`: merge that branch, take the file over, and join in names and talks. As a man, E talks, by day and by night, also in the tavern (`s.talk` as above). Someone who is afraid does not want to talk. Someone who saw him change runs. Whoever is dead does not come back, is missing from his door and his trade, and his people ask for him by name.
   The rooms are on `claude/world` now, so the file is yours. Thread b reports a bug in it, reproduce it first: at `crowd.js:344` someone who trips while he flees gets up and screams as if the wolf were there, and the whole market can bolt with no wolf about. The village has no animals of its own yet either (`animals.js`).
4. **What happens to the dead.** Somebody finds a body, screams, people gather, a sheet is laid over it, two men carry it off. A body that was eaten from is worse than one that was not, and they say so. A man who was hidden well is missing, not murdered.
5. **What a street has seen.** After an attack fewer people are out until dawn, and those who are walk in twos and look round.

Pieces 1 to 5 are joined and on the game page. What the PC changed in your files while joining, so that you do not put it back:
- `crowd.js`: whoever finds a body that was eaten from always cries out. Before that it could pass without a word.
- `crowd.js`: the sheet, the folded cloth and the two poles are drawn in `figures.js` now, where the sheet lies on the body as it fell and the bearers hold the poles. Your rules for it are as they were.
- `crowd.test.js`: the drunk test began to count while somebody was still speaking. The rule was right.

Go on with these, each pushed by itself. Read `docs/WORLD.md` again first, the people, the care rules and "What one is told to want":
6. **His own people.** Agnes and Wat, by day, in his home and before its door. They are people like the others, with fixed names, `job: 'agnes'` and `job: 'wat'`, and never in the lists of `names.js` a second time.
   Agnes works at the hearth, the table and the well. She is half deaf: she does not turn to a call, only when he stands before her. She counts things aloud, and her sums are right.
   Wat carries water, sits with his small wooden horse, and whistles a tune that he never finishes (the event `whistle {x, y, z, id}`, thread a makes the sound). When Tom comes home he comes to him.
   At least 20 talks with the two of them, short and warm without being sweet: the only place in the game where somebody is glad to see him.
   **No child is ever in the street at night, and no child can be hit, seized, dragged or frightened by the wolf.** With a test that tries all of it. How a child is drawn comes from the PC: set `look: 'child'`.
7. **The steward and the stick.** Osbert goes from door to door in the village by day, with a man who carries the sticks. He cuts one notch more than is owed: "And one for the counting." People have the sum ready, go quiet when he comes, and speak about it when he has gone. What the crier says has to be bought is in his store, on the stick. Talks before, during and after. He is under no spell, he just does it.
8. **Signs that something is wrong**, by "How one notices the spell". The same sentence in the same words from several mouths is there already. New: at the curfew bell a whole street stops for one breath and goes on as if nothing had been. A woman sets four bowls for three people. Dogs crawl under carts when a closed carriage passes. Nobody ever says what it is.
9. **Hawise** by the river, washing, by day. She leaves clothes out where he will wake. She says little and knows more, and never says what she is.
10. **Up the stairs, in `crowd.js`.** Ways with heights are on `claude/preview` (`BUILD.md`, "Ways with heights"). The `go` of `crowd.js` gets one more last argument `z`, the height of the goal or undefined for the street, and hands it and `o.z` on to `geo.walkable` and `geo.route`. Then Osbert can really go up to his room, and a guest to his bed.

After 10 stop, and say so in the chat.

## Thread d
Work on the branch `claude/film`. The story and the shots are in `docs/FILM.md`.
The lamplit outlines are rejected. The change from man to wolf is only seen as a shadow.
**The same shot, "The shadow" in `docs/FILM.md`, is made twice: once as an ink comic and once realistic.** The owner puts the two side by side and picks. Trying and trying again is part of it, so show early.
Set up the realistic one first, and while it renders, draw the ink one.

### Once in ink
The measure is the comic picture the owner puts into the chat. Never commit it, the repository is public. What makes it work:
- About two thirds of the picture are solid black. Paper white is warm, not pure white. Between them there are almost no flat greys, only strokes: close together is dark, far apart is light.
- **Every stroke follows the form it lies on:** round a barrel, down a beam, along a muscle, with the fur. Strokes swell and thin out, break off, cross in the deep parts. Even parallel lines or a filter laid over a picture look dead at once.
- Light is scratched out of the black: rain, rim light on hair and shoulders, the edge of a beam.
- Outlines are of uneven weight, heavy on the dark side and gone on the lit side.
- Red is the only colour besides the warm light of a flame, and there is one red thing in a picture. Here it is the flame of the lantern or a rag, never blood.
- The rejected try failed because its people were flat paper. So build the room and the bodies as simple solid forms first, light them with the one lantern, and keep for every point which way the surface runs and how much light it gets. Then draw thousands of single strokes along those directions, long where the form is long. Draw outlines from the edges of the forms.
1. One picture, 1920x1080: the third swing, the jaw pushing forward. Put it beside the owner's picture and go on until it holds. If the way of drawing does not get there after two honest tries, change the way, not the numbers.
2. A comic page, 1920x1080: four narrow panels on top, one for each swing, and below them one wide panel with the wolf's shadow on the wall, the bowl on its side and the strip of moonlight under the door. Crooked gutters of paper white.
3. The same six seconds as in the realistic one, drawn on twos (12 drawings a second), the strokes a little different in each drawing so that it lives, but calm, never flickering all over.
4. Push `film/out/ink-1.png`, `ink-page.png` (under 4 MB each) and `ink.mp4` (under 6 MB). The code goes into `film/ink/`.

### Once realistic
Rendered with real light (path tracing).
1. The tool to try is Bloodshot (https://github.com/anomalyco/bloodshot, MIT), a film studio in code. It is two days old, so treat it as an experiment.
   - Only on the cloud machine. Take the official release or source at a fixed commit, check its SHA-256, and never pipe an installer into a shell.
   - Render on the processor (`BLOODSHOT_TRACE=cpu`). Its folder and its build output stay out of the repository. Our own film code goes into `film/shadow/`.
   - **Time limit: if there is no first picture of our own wall after about an hour, stop with it** and make the same shot with Blender's Cycles on the processor (the `bpy` package). Write down what went wrong. The shot matters, not the tool.
2. The bodies cast the shadow and are hardly seen. The wolf: `look/js/wolf_mesh.js` on `claude/look`, he may be posed anew. The man: simple solid forms with right proportions, a long shirt and real hands. The two shapes between them are bodies of their own, each fully in light once. Judge them by their shadow only: it must be readable as a man, and then as a beast, within half a second.
3. Three pictures first, 1920x1080: the man, halfway, the wolf. Look at them hard: does the wall look like a photograph of a wall, is the edge of the shadow soft where it should be, does the smoke hold the light? Go on until they do.
4. Then the six seconds, 24 pictures a second, 1280x720 or smaller, whatever the machine manages in about three hours. Sounds from `sandbox/js/audio.js`: the lantern on the floor, breath, wood, rain.
5. Push `film/out/shadow-1.png`, `shadow-2.png`, `shadow-3.png` and `film/out/shadow.mp4` (each under 6 MB), and say plainly: which tool, how long one picture takes, what it is good at, and what it cannot do for the shots with people.

### Then stop
Show both in the chat, the ink one and the realistic one, as soon as each has its first picture. No other shot before the owner has picked.

## PC
1. Nobody grows any more: one height, and strength that shows in fur, shoulders, scars and eyes.
2. Weight: he starts, stops and turns like a heavy animal, and strikes with a wind-up one can see.
3. Round a corner at a run his hind legs go out, he glides, his paws scrabble for a hold, and then they catch. Worse on wet stone.
4. Head and prey: slow heavy throws of the head, each a little different, and a limp body that follows the jaws late and drags on the ground. A meal in pulls. A body that shows what was done to it, under torn cloth.
5. The camera and the light in rooms, once the first room is there.
6. Perkin's lane, `js/lane.js`, by `LANE.md`. The rules are in and tested. Still to draw: what Perkin does (his acts in `BUILD.md`), closed eyes, the lantern he puts down, and the wolf held back by himself.
7. The new look. The direction is approved (27 December 2026). First the preview on `claude/look` comes closer to the owner's picture, the wolf before all. Then the PC brings that way of drawing into the game with one street, and thread b goes on from there.
8. A child's body in `figures.js` for `look: 'child'`: seven years old, real proportions, no small grown man.
