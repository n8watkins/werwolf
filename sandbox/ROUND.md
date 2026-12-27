# This round: heavier, more serious, and nothing without a price

Read `BUILD.md` first, it says how the game is built.
This file says who owns which file right now and what each place is building.
Where the two disagree, this file wins.
The PC joins everything on `claude/feel`, tests it on a graphics card and updates the game page.

## Rules for everybody
- Every file has one owner. Need a change in somebody else's file: write down the file, the line and the exact change, and hand it in with your report.
- Push every finished piece by itself, as soon as its tests pass. Do not save up a whole round.
- Merge `claude/feel` into your branch before each push, and run all tests after the merge.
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
The full story comes in its own document. Nothing below depends on its details.

## Owners

| Who | Files |
|---|---|
| PC | `js/body.js`, `js/camera.js`, `js/config.js`, `js/aim.js`, `js/moves.js`, `js/beast.js`, `js/wolf.js`, `js/figures.js`, `js/mood.js`, `js/gfx.js`, `js/voices.js`, `tools/voices/` and their tests (`body`, `moves`, `chomp`, `hides`, `ledges`, `bodies`, `wolf`, `figures`, `gfx`) |
| Thread a | `js/guards.js`, `js/boss.js`, `js/fight.js`, `js/night.js`, `js/sim.js`, `js/view.js`, `js/main.js`, `index.html`, `js/audio.js` and their tests (`guards`, `boss`, `fight`, `night`, `play`, `senses`, `screen`) |
| Thread b | `js/city.js`, `js/geo.js`, `js/mesh.js`, `js/draw.js`, `js/crowd.js`, `js/animals.js`, `js/wood.js`, `js/draw_wood.js` and their tests (`city`, `geo`, `crowd`, `wood`) |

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
4. **The words of a talk** on the screen, once thread b has pushed `s.talk`.

## Thread b
In this order, each pushed by itself:
1. **The village outside the walls.** Eight to twelve poor cottages with a well, a small chapel, pens, strips of field and the lord's mill, and a road to the west gate. Low, crooked, thatched, dark, and clearly poorer than anything inside the walls. One cottage is his home. New: `spots.village` and `spots.home`, and by day the man starts there.
   The picture budget stays: under 700,000 triangles and 50 MB. The town is close to it now, so save somewhere else first and say where.
2. **Rooms.** First his home and one tavern that people really use, with a hearth, tables, benches and a back door. The tavern stands in the village, on the west road: no curfew watch goes there, so people sit in it and talk at night as well. By the rules above. A test walks the wolf and the man in through every door, round the room and out again.
3. **Names, homes and families** for everybody. Whoever is dead does not come back, is missing from his door and his trade, and his people look for him by name.
4. **Talking**, as above, by day and by night: two to four lines from what that person knows and has seen, in plain natural speech. Someone who is afraid does not want to talk. Someone who saw him change runs.
5. **What happens to the dead.** Somebody finds a body, screams, people gather, a sheet is laid over it, two men carry it off. A body that was eaten from is worse than one that was not, and they say so.

## PC
1. Nobody grows any more: one height, and strength that shows in fur, shoulders, scars and eyes.
2. Weight: he starts, stops and turns like a heavy animal, and strikes with a wind-up one can see.
3. Round a corner at a run his hind legs go out, he glides, his paws scrabble for a hold, and then they catch. Worse on wet stone.
4. Head and prey: slow heavy throws of the head, each a little different, and a limp body that follows the jaws late and drags on the ground. A meal in pulls. A body that shows what was done to it, under torn cloth.
5. The camera and the light in rooms, once the first room is there.
