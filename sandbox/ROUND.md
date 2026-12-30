# This round: one night, one person

Read `BUILD.md` first, it says how the game is built.
This file says who owns which file right now and what each place is building.
Where the two disagree, this file wins.
The PC joins everything on `claude/feel`, tests it on a graphics card and updates the game page.

## Rules for everybody
- Every file has one owner. Need a change in somebody else's file: write down the file, the line and the exact change, and hand it in with your report.
- Push every finished piece by itself, as soon as its tests pass. Do not save up a whole round.
- Merge `claude/feel` into your branch before each push, and run all tests after the merge.
- Read this file again from `origin/claude/feel` before you start each new piece and before each push. It changes while you work.
- Nobody can talk to you while you work. "Messages" below is how the PC reaches you, and "Questions" in `sandbox/HANDIN.md` is how you reach the PC.
- Commit messages are plain, with no co-author lines and no session links. The repository is public: no private names, paths or addresses in it.
- Never loosen a test to make it pass. If a rule has changed on purpose, change the test to the new rule and say so.
- Take things out for real. No dead code behind a switch.
- Words on screen are short and plain, and nobody is funny.
- Dark and serious, but held back: weight, sound, shadow and what is left behind, not detailed gore. Children are never hurt.
- At most four helpers at once in the cloud, and no picture tests there beyond a quick look: the PC does those on its card.

## Messages
The PC writes here, and the newest message for each thread stands first.
A message counts more than the lists further down.
Do what it says before your next piece, and answer in the text of your next commit with "Message 1 done" or with what stands in the way.

**How to ask back.** Put your question under "Questions" in `sandbox/HANDIN.md` on your own branch, with the date and your letter, and push it at once.
Take the simplest reading and go on: do not wait.
The PC reads every push, and the answer comes here.

| To | No. | Date | Message |
|---|---|---|---|
| a | 11 | 29 December 2026 | Your question about the clerk's door: the owner says yes, fewer of the watch there, and the PC has done it. The watch changes at the door they set out from (`relief` in `lead.js`, `WW.relieve` in `guards.js`); nothing else in the town is different. Merge `claude/feel` before anything else, a lot has changed under you: blows go where he aims and can miss, and cost breath (`whiff`), claws weigh more and are slower, the great ones have less health to match, scent trails make him faster (`trail`), and Space with a body by the leg takes it up walls (`heave`). The three new events have sounds. All of it is in `BUILD.md`. Play your twenty chains again with that and write the new numbers next to the old ones. Do not touch `T.heard` for it. |
| a | 10 | 29 December 2026 | Your twenty chains are joined, thank you: they found three real faults, and all three are mended. Nobody he follows dies under his landing or by the E that would hold them any more (`his` in `moves.js`), and he steps round a front that stands out (`sidle` in `body.js`): of 80 straight runs 8 stuck, now only the 4 straight at a blank wall. Your question: leave `T.heard` at 480 for now. Merge `claude/feel` and run the same chains again first, because 13 of 35 ended by those accidents and part of the lost ones by the corners. If the careful one still needs more than ten nights for the three then, turn `T.heard` down in steps of 60 until he needs six to ten, and write down what you chose. The people of the town have sculpted bodies now (`js/folk.js`); the rules are the same. |
| b | 9 | 29 December 2026 | Boards, shutters and the stool are joined, thank you. The owner has approved the new look for the whole town: every street is paved and wet now, and it needs no switch any more (`?look=old` shows the game as it was). What gives the houses away now is their shape, so that is your next piece. Read `docs/ART-DIRECTION.md` and "The new look" in `BUILD.md` first. Your list, one push for each: **1.** A lamp that is a lamp: a frame, a little roof and a hook or a foot, instead of a bare glowing block. The light stays where it is and as strong as it is. **2.** Fronts with depth: upper floors that stand out over the street, beams that are not quite straight and stand out from the plaster, window frames and sills, doors set back into the wall, walls that lean a little. No two neighbours alike. **3.** Roofs with an edge: slates that end in a line, gutters, ridge tiles, worn chimneys. **4.** A kerb or a gutter where the paving meets a wall. **5.** The market is dim: two or three lamps or fire baskets, where the watch would want them. Points 1 to 4 are drawing only: ledges, routes, solid parts and doors stay where they are, and nothing he climbs may look as if it stood more than 4 units from where it is. The picture budget is 50 MB for town and wood together, and not one more: save on what nobody sees from the street or from a roof. In the cloud there is no graphics card, so do not judge brightness there. The PC looks at every push on its card. Then stop. |
| a | 7 | 28 December 2026 | Everything of a, b and c is joined on `claude/feel`, all tests pass. Points 1 to 5 of your list are done. Your list now, one push for each: **1.** Message 4, all of it. **2.** Play twenty whole chains by script, from the first morning to the end of the third person, with a careful player, a clumsy one and one who kills at once. Write down how many nights each needs, where a chain gets stuck, and how often nobody by day tells of the next one. Repair what lies in your files, and give the rest to `HANDIN.md`. **3.** After the third person the lead ends quietly: the morning page says in one line that what Alwin said leads to his own village, and no new one begins. Then stop. |
| b | 8 | 28 December 2026 | Your water, the stable and the salt store are joined, all tests pass. Diving comes from the PC next. Your list now, one push for each: **1.** `s.town.shut` is seen: closed boards over the front windows of such a house. **2.** After the bell the stalls of the market are empty and the shutters of most houses are closed, with light in the cracks; by day it is as now. Some windows stay lit and open, because the night takes its light from them. **3.** `piece: 'stool'` on the stool under the table, as `HANDIN.md` has it. Then stop. Put no other street into the new look yet. |
| a | 4 | 28 December 2026 | The town's answer, the morning page, the carter Wilkin and Alwin from the cold kitchen are all joined. Merge `claude/feel`, delete the stand-ins in `lead.js` and let your tests run on the real three. Your question: no, the first night does not begin with a lead already known. He finds it by day. But whoever begins with a night must hear of it: on the first morning without a lead the morning page says in one plain line that people talk by day, and the next day begins near somebody who tells of the clerk. `p.pin` comes next from the PC. |
| b | 5 | 28 December 2026 | Your rooms and crowns are joined. He is hidden in a crown now when he lies still, no body goes in there, and no guard pokes about in one: that is done in `moves.js`, `body.js` and `guards.js`. Your question: yes, the ground floors stay shut. New: `?look=new` shows the new look of the night, see "The new look: how a street gets it" in `BUILD.md`. Your next pieces, in this order: `s.town.shut` must be seen (closed boards, first point under Thread b in `HANDIN.md`), empty stalls and closed shutters after the bell, then deep water. Put no other street into the new look yet: the owner looks at the first one before. |
| c | 6 | 28 December 2026 | The carter and the man of the cold kitchen are joined, all three stand. That a wolf who trots openly behind them is seen stays as it is: it is what the night is about. The child next door to Agnes is only ever spoken of, is never shown in danger, and is nobody he can follow or touch. Next: what people say by day about what he did the night before, by `s.lead.last` (talked, killed, eaten, away, and whether the body was found), three or four short talks for each, from people who live near. Nobody knows more than they can have seen. |
| c | 3 | 28 December 2026 | The clerk is joined and works together with the lead: `tests/follow.test.js` plays it from the porter by day to the morning after. The page loads `marks.js`. He is called Ingram, and that stays. Go on with the carter, then the man of the cold kitchen, and push each as soon as he stands. Your question: the player need not see the book handed over, the door beside the stair is enough. For a new file that the page must name, do as you did: one failing test and a line in `HANDIN.md`. |
| a | 2 | 28 December 2026 | The lead is joined with the real clerk. Four small places in `lead.js` have changed, so merge `claude/feel` before you go on. Two things for you. One: leave the stand-ins until the carter and the man of the kitchen are in, then delete them and let your tests run on the real ones. Two: until then the chain ends after the clerk, as `over`. When the next one is there later, a kept `over` has to go on to him the next day. |
| all | 1 | 28 December 2026 | This is the mailbox. Nothing to do but to read it before each piece and before each push. |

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
| PC | `js/lane.js`, `js/body.js`, `js/camera.js`, `js/config.js`, `js/aim.js`, `js/moves.js`, `js/beast.js`, `js/wolf.js`, `js/figures.js`, `js/man.js`, `js/man_mesh.js`, `js/folk.js`, `js/folk_mesh.js`, `js/hero.js`, `js/wolf_body.js`, `js/wolf_mesh.js`, `js/mood.js`, `js/gfx.js`, `tools/voices/` and their tests (`lane`, `body`, `moves`, `chomp`, `hides`, `ledges`, `bodies`, `wolf`, `figures`, `gfx`), and `look/` on `claude/look` |
| Thread a, rules (`claude/third-person`) | `js/guards.js`, `js/boss.js`, `js/fight.js`, `js/night.js`, `js/sim.js`, `js/view.js`, `js/main.js`, `index.html`, `js/audio.js`, `js/tempt.js`, `js/story.js`, `js/lead.js` (new) and their tests (`guards`, `boss`, `fight`, `night`, `morning`, `play`, `senses`, `screen`, `talk`, `tempt`, `story`, `lead`) |
| Thread b, places (`claude/world`) | `js/city.js`, `js/geo.js`, `js/mesh.js`, `js/draw.js`, `js/wood.js`, `js/draw_wood.js` and their tests (`city`, `geo`, `rooms`, `indoors`, `alley`, `wood`, `wood.draw`, `home`, `neighbour`, `tanners`, `wash`) |
| Thread c, people (`claude/people`) | `js/names.js`, `js/talks.js`, `js/crowd.js`, `js/animals.js`, `js/evening.js`, `js/marks.js` (new) and their tests (`names`, `talks`, `crowd`, `animals`, `evening`, `marks`) |
| Thread d, film (`claude/film`), **paused** | `film/` and `docs/FILM.md`, nothing in `sandbox/` |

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
Joined on `claude/feel` on 28 December 2026: everything from threads a, b and c up to "The last quiet evening", and the new wolf, the new Tom and the new way of leaping from the PC.
What each piece does is in `BUILD.md`. The old lists are in the history of this file.
Merge `claude/feel` before you begin.

**Two large changes from the PC are in now.** Look at them before you go on, they change what your part stands on:
- **Hunger and the hunt.** Hunger never takes the controls away. Starving he strikes harder, but his breath comes back at half the speed and his wounds do not close. G shows hearts through walls, scent and blood (`js/hunt.js`, `js/hunt_look.js`).
- **The first night.** The wolf is slower and weaker, and earns his strength. The houses are taller. After the curfew there are about 35 people, 4 carts and 14 guards (20 later in the night).
  - Ask `WW.strength(p)` how fast, how high and how far he can, and `WW.running(p)` whether he runs. Never write a speed as a number.
  - What he wins in a night is his at dawn, through `WW.keep`. A night that kills him takes it back.
  - A scream calls the watch from 22 m, and from 65 m in a street that is already warned.
- The tests of the town are ten files now (`tests/crowd*.test.js`), and what they share is in `tests/crowd.sim.js`.

## How a night plays
The owner has decided it. This is what the game is, and everything in this round serves it.
1. By day, as Tom, he finds a lead: a name, a door or a cart.
2. At night he follows that one person as the wolf, through a town that is too dangerous to fight.
3. He chooses: he scares them into talking, he kills them, or he eats them.
4. He gets away before dawn. In the morning the town answers, and that gives the next lead.

What follows from it:
- **He follows, he does not mow down.** Roofs, trees, water and rooms are ways to stay near somebody without being seen. A fight with the watch is what happens when it goes wrong.
- **No choice is a dead end.** Every end leads on, but each costs something else and tells him something else.
- **Nothing points the way.** No arrow, no mark on the map, no counter. Scent, hearts, light, a voice and what he was told by day are enough. What he knows can be read in one or two lines on the pause page.
- **It is never forced.** Whoever ignores the lead has an ordinary night, and the lead is there again the next day.
- **The one he follows is a person**: a name, a trade, somebody at home. Never a child, and none of the lords.

| End | What he learns | What it costs |
|---|---|---|
| talked | everything: who is next, where and when | the witness lives and tells it. The next one is warned and does not walk alone. |
| killed | only what the dead one carried: a place, but not when | he is found and missed. More men at that place. If the body is hidden well, nobody is warned. |
| eaten | the same as killed | the same, and it feeds and heals him and takes a piece of Kester |
| away | nothing | the person reached the door. Tomorrow the same way, with company. |

### The three people of the first chain
They follow the order in which the player finds things out in `docs/WORLD.md`.
1. **The clerk** who wrote "five" at the tanners' yards. By night he takes the book to somebody. He knows who sends the letters with plain wax: they come with a carter.
2. **The carter** of the closed carriage. By night he sees to his horses and then drives a way that no honest cart drives. "Same wax on the next manor. And the one past that."
3. **The man from the cold kitchen** behind the steward's house. He salts what he is told to salt and does not ask. He knows for whom a place has been made ready next: the neighbour's child. That leads to the end of the demo, in front of the door.

## Names this round shares
**The story.** `s.story` is null (the free night) or `{part, step, t, seen}`, see `BUILD.md`. In a part of the story there is no lead.
**The dead of other days.** `s.before[]` is the list of lines of `s.dead` from earlier nights, each with `night`.

**The lead.** `s.lead` is null or `{mark, state, t, end, warned}`. Only `lead.js` writes it, and `WW.keep` carries it from day to night to day.
- `mark` is the key of the person: `clerk`, `carter`, `kitchen`.
- `state` is `known` (told by day), `out` (on the way), `held` (the wolf has him), `over`. `t` is the seconds in it.
- `end` is null, `talked`, `killed`, `eaten` or `away`. `warned` 0..2 says how careful the next one is.
- The event `lead {mark, state, end}` comes at every change.

**The person followed.** `WW.MARKS[key]` in `marks.js` is plain data: `{key, name, trade, hint: {who, lines}, walk: [{at, act, s}], company, talks, carries: {what, line}, next}`.
`at` is the name of a place in `spots` or `rooms`. `WW.marks.put(s, key, warned)` sets him out on his way and gives his id, `WW.marks.where(s)` gives the person or null.
A night lasts 420 seconds. He sets out between second 50 and 90, is on his way for 150 to 220 seconds and stops three or four times.

**Held and not bitten.** `p.pin` is null or `{id, t}`: the wolf holds a living person down and does not bite. It is built (`moves.js`, see BUILD.md) and sends `pin {id}` and `unpin {id, how}`: `how` is `lift`, `let`, `bite` or `torn`. Carried unbitten they are held too, and go on talking.
Until it is there, set it yourself in your tests.

**Hiding in a crown.** An entry in `geo.world.hides` of the kind `crown` is `{x, y, r, z, h, kind, tree}`: between `z` and `z + h` nobody sees him from below as long as he lies still. The PC makes `p.hidden` ask for the height.

**Under water.** `geo.world.bed(x, y)` is the height of the ground under the water, or null. `p.dive` 0..1 is how far he is under, `p.breath` 0..1 how much air he has left. The PC builds both in `body.js`. Whoever is under is neither seen nor smelled.

**Ways into a room.** `rooms[].ways[]` is `{x, y, z, a, w, h, kind}` with `door`, `shutter`, `hatch` or `water`. Every new room has at least two, and one of them is not the door.

## Thread a: rules, the night, the screen
Owner of the files in the table above, and of the new `js/lead.js` with `tests/lead.test.js`.
**Hunger was changed on the PC, on 28 December 2026.** The loss of control is gone: there is no `p.rage`, `p.woke` or `p.lull` any more, no events `rage`, `calm`, `evade` or `rival`, and no `WW.rageSays`.
Do not build on any of them. Read `WW.hunger(p)` and `WW.starving(p)`, both 0..1; "Hunger" in `BUILD.md` says the rest.
1. **The lead**, `js/lead.js`, by the names and the table above: from the day into the night and on into the next morning, kept by `WW.keep`.
   Push it early, with one plain person in it who walks from the market to the church, because thread c waits for it.
   With tests: each of the four ends leads on; somebody who ignores the lead for three nights; dying while he holds somebody; saved and loaded in each state; a mark who dies in another way, by a fall or by a cart, counts as killed.
2. **Scared into talking.** Held for about three seconds without a bite he begins to speak by himself, out of fear, in two or three short lines. Bitten in the middle, he is dead and the rest stays unsaid.
   Somebody who shouts for the watch while he is held is heard. So he has to be taken where nobody hears it, and that is the game.
   Let go, he runs home and lives. He counts as `talked` only if his last line was said.
3. **The town answers.** What the next night changes, by `end`, `warned` and whether the body was found: company for the next one, one or two men at his door, a lantern in his street, a shutter that is barred. Two changes a night at most, and each one can be noticed.
4. **The morning page** says in one line what the town knows about it, and in one line what he has got out of it. The pause page says what he knows. No list of tasks.
5. **What is left of your hand-in list** in your own files, and `sandbox/HANDIN.md` brought up to date.
After 5 stop and say so.

## Thread b: places
Owner as in the table above. The picture budget is 45 MB, and at most 50 after this round.
1. **From thread a's hand-in**: the seven squares beside the outdoor stairs in `buildNav`, with the lines given there, and the two ways that end short of the west gate road, with a gap in the wall.
2. **Trees to hide in.** About 150 of the trees that stand where a night leads past: along the village street, in the churchyard, by the river, in gardens and yards beside roofs one can leap from.
   Each gets two or three boughs that carry him, and a crown thick enough that one cannot see him from the street: leaves in layers, near by single twigs, farther off fewer. From inside he looks out through gaps.
   Put them into `hides` as `crown`. A leap from a roof into a crown and on to the next roof must be possible in at least twelve places. Leave the other trees as they are.
3. **Water deep enough to dive.** `geo.world.bed`: the river 4 m deep in the middle and shallow at its banks, the pond 2.5 m. Weed, stones and a sunken boat on the ground, posts under the quay that one can hide between.
   Three ways into the town under water, each at most 12 m long: the ditch of the tanners, a water gate in the wall with a bar missing, and one into the cellar of the steward's house. New: `spots.waters[]` with `{x, y, a, z, to}`.
4. **Rooms for the people of the chain**, each with furniture, a light, a dark corner in which he can change his shape unseen, and something to hide behind:
   the clerk's room over an archway; the carter's stable with a loft, stalls for the horses and room for the closed carriage; a store beside the cold kitchen; and four ordinary houses that lie on the ways between them and have an upper floor.
   Doors, ceilings and ways through as said under **Rooms**. The wolf gets into each of them by a way that is not the door.
5. **The new look.** Wait until the PC has pushed the first street and a note here on how it is built.
After 4 stop and say so.

## Thread c: people
Owner of the files in the table above, and of the new `js/marks.js` with `tests/marks.test.js`.
1. **From thread a's hand-in**, everything under "Thread c" in `sandbox/HANDIN.md`. The most important: people who died nights ago are no longer spoken of as "last night"; Agnes is not cut off when she says "It was never that many."; no talk of bad nights on the last quiet evening; a dead animal stays, as a person does.
2. **The three people of the chain**, `js/marks.js`, by the names above: who they are, who tells Tom about them by day and in which words, the way they go at night, where they stop and what they do there, who is with them when they have been warned, what they say when he holds them, what they carry.
   Until thread a has pushed `lead.js`, put them on their way from your own test. Until thread b has pushed the rooms, use places that are there.
   They must be good to follow: they look round, stand still and listen, go round a light, talk to somebody, wait for the watch to pass. Somebody who has heard something goes faster, and somebody who has seen him runs for the next light.
   Their words are short and true. The clerk is ashamed, the carter is afraid of the wrong thing, the man from the kitchen has stopped thinking about it. Nobody says what the lords are.
   With a test that lets each of them walk his way to the end in ten nights, and shows that nobody gets stuck.
3. **Horses are food, but the street hears it.** A cart horse that is struck screams, rears and pulls, and is heard for 45 m. The driver jumps down and runs or shouts. If she falls, she lies in the shafts, the cart stands there, and people have to go round it.
   She is a body like a cow: `eaten`, eight pulls. She feeds him well and costs him nothing of Kester. A loose horse in a stable is the same without a cart, but the other horses are heard as well.
   The rest of the street is not afraid of horses, only for them: somebody weeps over her in the morning, because without her there is no bread.
4. **One home, not two.** Thread b has built the pen, the neighbour's fence, the nail with the two old sticks, three seats and the way of the carriage (`spots.home`). Take your own out of `evening.js` and use those.
   The third seat is a stool that stands under the table, because Agnes counts at that end: she pulls it out when she sits down.
5. **What people say the day after** about the ends: a clerk who did not come to write, somebody who came home and will not say what he saw, a dead horse in the lane. Ten to fifteen talks, by name.
After 5 stop and say so.

## Thread d: the film (paused)
**The owner has paused the film on 28 December 2026. Nobody works on it in this round.**
Everything is on `claude/film`, and `film/REPAIRS.md` there says what comes next. What follows is the list for later.

Owner of `film/` and of `docs/FILM.md`.
**The owner wants both: the whole film in ink first, and then the same film realistic.** Both test shots were good enough to go on with.
The ink film and its storyboard are on `claude/film` since 28 December. Go on with 4.
1. **`docs/FILM.md`**: "The look", "Making it" and "First step" describe the rejected try. Write them anew for the two ways, from what you learnt with "The shadow". Short.
2. **The whole film as an ink storyboard**: one drawing for each of the 14 shots, 1280x720, in the way of `film/ink/`, and all of them on one sheet, `film/out/board.png` (under 4 MB). Then the same drawings as a film of 90 seconds with the right lengths, the sounds that exist and the words as subtitles, `film/out/board.mp4` (under 6 MB).
   This is what the owner looks at first, so show it in the chat as soon as it is there, and go on with 3 without waiting.
3. **The shots in ink, moving**, each pushed by itself and shown: first shot 1 (the lantern, the hands, the stick that is cut and split), because hands and wood show whether the pen can do more than a wall. Then 4, 5 and 6, the riders, Tom on his knees, Kester who walks to the carriage. Then 9, which is "The shadow" and is there already, longer. Then the rest.
   People are the hard part. They must have weight, real proportions and faces one believes, mostly in the dark, never cute and never a caricature. If a face does not hold, show the hands, the back or the edge of light instead, and say so.
4. **After the ink film is complete**: the same shots realistic, in the same order. Not before.
The care rules of `docs/WORLD.md` hold for every outline: no long noses, no purses, no pointed hats, no sign of any faith. The lords are read by a hawk on a fist, spurs, fur edges and a dragon on the carriage door.
No child is ever shown hurt. Kester is calm, and that is the terrible thing.

## PC
1. Join, test on the card, update the pages. The hunger and the hunt are joined; the first night follows.
2. The wolf's part of this round: held and not bitten (`p.pin`), diving and swimming under water (`p.dive`, `p.breath`), lying in a crown, getting through shutters and hatches, and the horse as prey in `moves.js`.
3. The scent of the one he follows: what he held in his hand by day is what the wolf smells at night (`hunt.js`).
4. The camera while he climbs, hangs and pulls himself up, and in rooms. Thread a's hand-in for the PC is done, except the lane and the screen test.
5. The way of drawing from `claude/look` in the game: one street, with a note here for thread b.
6. The evening: light through the cracks and the fire. The late light and the goat are there, and `js/evening.js` is on the page now: it had been forgotten there.
7. Perkin's lane: what Perkin does, closed eyes, the lantern he puts down, more light under the arch. Fewer words over the body.
8. The voices of the watch into the game. Then the wolf's.
