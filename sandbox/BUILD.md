# Werwulf sandbox: how it is built and who works on what

Third-person browser game. You are a werewolf in a walled quarter of London in 1247. Plain JavaScript, raw WebGL 2, no libraries, no build step, no downloaded files. Open `index.html` to play. `node --test tests/*.test.js` runs the rules without a browser.

## Two places, no collisions
The PC builds the player. The cloud builds the world around the player.
Every file has one owner, and nobody edits a file they do not own: write down what you need changed and where, and the coordinator passes it on.
`ROUND.md` says who owns what and who builds what in the round that is going on now. Where it differs from the table below, `ROUND.md` wins.

| Owner | Files |
|---|---|
| PC, movement | `js/body.js`, `js/dive.js`, `tests/dive.test.js`, `js/camera.js`, `js/config.js`, `js/aim.js`, `tests/body.test.js`, `tests/limbs.test.js`, `tests/edges.js` |
| PC, skeleton | `js/beast.js`, `js/wolf.js`, `js/hero.js`, `js/stir.js`, `js/wolf_body.js`, `js/wolf_mesh.js`, `tests/wolf.test.js`, `tests/stir.test.js`, `tests/hero.test.js`, `tests/hide.test.js`, `tests/hero.look.js`, `tests/bodies_film.js`, `tests/air.test.js`, `tests/air.look.js` |
| PC, Tom | `js/man.js`, `js/man_mesh.js`, the man in `js/wolf.js`, `tests/man.test.js`, `tests/man.look.js`, `tests/pack_man.js`, `tests/bodies_card.js` |
| PC, townspeople | `js/folk.js`, `js/folk_mesh.js`, `tests/folk.test.js`, `tests/pack_folk.js` |
| PC, the Black Knight's body | `js/knight.js`, `js/knight_mesh.js`, `tests/knight.test.js`, `tests/knight_film.js`; on the branch `claude/knight-look`: `look/tools/knight_sculpt.js`, `knight_bake.js`, `knight_poses.js` |
| PC, attacks | `js/moves.js`, `js/wary.js`, `tests/moves.test.js`, `tests/wary.test.js` |
| Cloud, enemies | `js/guards.js`, `js/boss.js`, `js/fight.js`, `js/night.js`, `js/sim.js`, their tests, `tests/play.test.js` |
| Cloud, world | `js/city.js`, `js/geo.js`, `js/mesh.js`, `js/draw.js`, `js/crowd.js`, `js/animals.js`, `js/wood.js`, `js/draw_wood.js`, `js/figures.js`, their tests |
| Cloud, screen and sound | `js/view.js`, `js/forge.js`, `js/hud.js`, `js/pause.js`, `js/main.js`, `index.html`, `js/gfx.js`, `js/mood.js`, `js/audio.js` |

PC work lands in `claude/feel`, cloud work in `claude/third-person`.
They meet by pull request at the end of a round.

## Units and axes
40 units = 1 m. Rules use x east, y SOUTH, z up. Drawing uses (x, height, y). A heading `a` points along (cos a, sin a). One step is 1/60 s. A man is 68 tall, the wolf 80 upright and 46 on all fours, at any strength.

## Files, in load order
- `config.js` every shared number. `geo.js` solid parts, floors, sight, routes. `mesh.js` builds packed triangles. `city.js` lays out the whole region from a seed.
- `sim.js` state, step order, helpers for everyone who is not the player. Then one rules file each: `night.js` (clock, hunger, the morning), `body.js` (the player's movement), `fight.js` (harm, falling, eating), `wary.js` (how strangers who have seen him save themselves; no step of its own), `moves.js` (what the player does to others), `crowd.js` (people, carts), `guards.js`, `boss.js`, `animals.js`, `tempt.js` (what the wolf says to him), `story.js` (which part of the story is played), `lead.js` (the one he follows), `scent.js` (the trail that leads him to them), `aloud.js` (the wolf speaks). Each adds `{ init(s), step(s, inp) }` to `WW.mod`. Order: night, body, fight, moves, crowd, guards, boss, animals, tempt, lead, scent, aloud; in a part of the story, story, body, fight, moves, crowd, animals and what the part needs.
- `street_look.js` the look of the night, and `?look=old` in the address takes it away (see "The new look: how a street gets it"). `country.js` trees, ground and walls outside the town (see "The country outside the walls"). `yards.js` what stands in the yards of the town (see "The yards of the town"). `gfx.js` WebGL. `mood.js` light. `draw.js` the fixed world. `beast.js` wolf skeleton. `hero.js` draws bodies with a skin, hair and cloth. `wolf_body.js` the player's wolf as such a body. `figures.js` people, guards, bosses, animals and carts. `man.js` people as such a body, so far only Tom. `wolf.js` the player and the change between his two bodies. `camera.js`. `aim.js` the mark where a leap comes down. `view.js` screen. `voice.js` the script's lines spoken (see "The lines spoken"). `audio.js`. `main.js` input, clock, panels, touch.
- `words.js` has the words of the story (see "The words of the story"). It comes before `talks.js` and adds nothing to `WW.mod`.
- `instincts.js` is what he can learn (see "The twelve instincts"). It comes after `marks.js` and before `story.js`, and adds nothing to `WW.mod`.
- `load.js` is the first of all and says how much is there (see "Loading"). `menu.js` comes just before `main.js` (see "The menu and the free hunt"). The tests load neither, unless they ask for the menu.
- `evening.js` is the first part of the story, after `story.js`. It adds nothing to `WW.mod`: `crowd.js` calls it.

**Bodies with a skin.** The player is a sculpted net with hair and cloth, as the wolf and as Tom; everybody else is round-ended cones.
The rules and the rig in `beast.js` lead: `pose()` in `wolf_body.js` hangs his bones on the rig after every step, and paws, hands and jaws stay where the rig has them.
`hero.js` knows nothing of wolves: it unpacks, places bones, lights and draws any such body, in the picture and in the near shadow map.
His net and pictures are in `wolf_mesh.js` (3.2 MB, packed by `tests/pack_mesh.js`), which is loaded after the page and unpacked behind the title; a night begins when `view.F.body.ready` and `view.F.man.ready` are true.
Whoever begins before that sets `WW.hurry`, and the unpacking takes more of the time.
When the card has lost its picture, `view.js` calls `again()` of both bodies, and a paused night goes on by itself once both are ready.
Whoever plays him sees him from behind and above: `tests/hide.test.js` holds his ears over his back, his hands on the ground and his rags hanging.
Far off his locks are drawn fewer, wider and more alike (`uGrain`), or his coat turns to grain.
Look at him with `tests/hero.look.js`, which takes single views and film strips and measures what he costs.
What his talents make of him is `MADE` in `wolf_body.js`: how thick he is round each bone, how long his mane is and how light his coat, for the three paths and the monster.
`WW.wolfMade(p)` says how much of each he has: in a free hunt from `p.build`, in the story from his step of strength, which makes him broader and shaggier and never taller.
`tests/builds.test.js` holds that; the small pictures in the menu (`art/styles`) are the game's own pictures of the six styles and are taken again when he changes.

**Tom.** `man()` in `figures.js` still says how he moves, as for everybody, by filling a body of cones; nothing of those is drawn.
`read()` in `man.js` takes the turn and place of his hips, chest, head, hands and boots from both ends of the cones, and `Posture` hangs his bones on them.
A boot that stands stays where it came down, and small differences of length are taken up in the knees and hips.
What the cones cannot say comes with the call of `show()`: palms and boots at an edge (`hold`, `steps`), the knees and the doubled back of the change (`kneel`, `fold`), a hand on his belly (`belly`), whom he looks at (`see`).
Anybody else with a net of the same kind is one call: `WW.makePerson(G, name of the data under WW, its file)`.
`man_mesh.js` (3 MB) is packed by `tests/pack_man.js` and never edited by hand.
In the change both bodies stand in one place, the man on his knees, and `K.melt` lets one come and the other go in dark clumps from between the shoulder blades.
The card finishes a program only at its first use, which takes a good part of a second: so he is drawn once unseen behind the title (`warm()`), and counts as ready only after that.
Look at him with `tests/man.look.js`: everything he does as film strips, by the real rules, by day, at night, in a room, in rain, fog and at dawn.

**The townspeople.** `person()` in `figures.js` still says how each of them moves, by the same cones, and `js/folk.js` hangs one of 21 sculpted figures on them.
`fit()` chooses the figure by trade, age and number, dyes its clothes, and says what it carries; Agnes, Hawise, Wilkin and Alwin always look the same.
The arms keep the hold they were sculpted with as long as they carry their own goods or have nothing to do, and follow the cones for everything else.
What is carried is a net of its own, which is not drawn once it has been dropped or put down.
A new gesture therefore needs nothing here: say it with `arm()` as before, and name its act in `AWAY` when it takes both hands.
The watch wears one of them as well, the watchman: `guard()` says how he stands and strikes, his hands are exactly where it has them, and each kind of man has colours of his own (`WATCH` in `folk.js`). Weapons, shield and lamps are still shapes.
Whoever has no figure (children, the bear, the huntsman) and everybody whose data is not there yet is drawn with cones.
`folk_mesh.js` (3 MB) is packed by `tests/pack_folk.js` from the art test's people (branch `claude/look`) and never edited by hand.

**The Black Knight.** `knight()` in `figures.js` says how he stands, strikes and staggers, and `js/knight.js` hangs a sculpted body on those cones, as `folk.js` does for the town.
The fight never asks the body: reach, times, sword and shield are where `figures.js` has them, and `tests/knight.test.js` holds the skin to it in every blow.
What is his alone: two hands with fingers, the sword and the shield as bones of their own, a cloak on the three strips that `cloak()` moves, and the rags at his helm.
`mantL` and `mantR` carry the cloak over his shoulders and follow his arms only a little way; with all of it the cloak stood up like two bags when he lifted the sword.
Until his mesh is there, and without a graphics card, he stays cones.
His death is written in `knight.js` and not in `KNIGHT_POSES`: `KNEES` and `PRONE` are the two holds, and `fallen()` goes from how he stood last to the first in 0.4 s and to the second by about 1.0 s.
If the wolf takes the body in his teeth, the falling doll takes over (`o.loose`), and the way back is eased.
He is black and still has to be told from a dark wall: `q.rim` in `knight()` gives him his edge, and the last lines of `made()` in `knight.js` put the sky and the moon, broad and dull, on whatever is wet on him.
Make him lighter there and not in his colours.
He has no breath in the cold: `WW.bossArt` lets cold sink off his shoulders to the ground instead, and the thicker it is the fewer blows he has left in him.
The ember in the slit is `m.eye`: dull, stronger while he winds up a blow, out when he is dead.
`uKnight` carries it to the shader together with the light that runs along the blade and the rim of the shield before a blow lands, which is only there with signs in a fight.
He stands 2.6 m tall: `size` in `WW.BOSS.knight` scales the cones, and the body follows them.
The cold line on the edges of the blade is the moon and the lamps on wet steel (material 6 in `made()`): it is brightest where the blade lies across the light, and it says nothing about a blow.

**Signs in a fight.** `WW.signs` is off until the player turns it on in the settings (key J, kept in `werwolf-set`).
It switches everything that announces a blow: the closing ring, marked ground, glowing weapons and eyes, the light along the blade, the gold line under a bar that says how a guard stands, slow motion and every word about dashing.
No rule reads it, so a fight is the same with it and without it.
The dust ring of the bear is no sign but the thing that hits, and is always drawn.
Without signs the body has to say it all, so for every blow, his and that of the watch, two things hold.
- The first pose of the wind-up is there within a third of the time and has an outline of its own from the front, where the player stands.
  A weapon that points at the player is a dot, so whoever will thrust holds it across himself first, over his head or over the edge of the shield, and brings it straight only at the end.
- The steel tells the truth: what the blade of the Black Knight is seen to go through is hit, and nothing else is.
  `reach`, `half`, `wide` and `ahead` in `boss.js` and the poses in `KNIGHT_POSES` belong together: change one and `tests/knight.test.js` says by how much they are apart.
  His blow from above is therefore the line in which the sword lies on the stone, without a wave round it.
A broken guard is told by the body as well: he staggers, and the shield hangs from his arm.

**Somebody large before the camera.** A boss or one of the watch who stands between the camera and the player and covers him thins out in 0.2 s to at most 68 in 100, with the dither that melts trees and leaves (`between()` in `gfx.js`, the one place for all of them).
`WW.covers` in `camera.js` says who covers, `cam.thin` how far he has gone, `view.js` hands that to `F.before(k)`, and `figures.js` draws the next figure with it as a fade below 0 (a fade above 0 is the camera coming too near).
His outline stays (`thinned()`), and so do his forearms, his hands and what they hold, because the body is the only warning; a sculpted body names the bones that stay in `held`.
Shadows come from other programs and know nothing of it, and with nobody in the way the fade is 0 and no other program is used.
With the lock on the camera stands so that the knight and the wolf are both in the picture from 50 to 300 units, in an upright phone too; `tests/lock.test.js` holds it to that.
`knight_mesh.js` (0.4 MB) is written by `node look/tools/knight_bake.js game <file>` on the branch `claude/knight-look` and never edited by hand; `node look/tools/knight_poses.js <sandbox> <picture> slam,dead:0.5,dead` paints him in clay on the game's own poses, without a graphics card.

## The world (`geo.world`, also `WW.world`)
`parts[]` is everything solid: `{kind, x, y, hw, hd, a, base, top, roof: flat|gable|hip|lean, rise, peak, climb, low, soft, round, thin}`; (x, y) is the middle, hw/hd half sizes, a the heading of its length. Low parts (fences, stalls) do not block sight. Also `houses[] {x, y, a, hw, hd, floors, eave, rise, roof, jet, sty, door, out, seed}`, `trees[]`, `hides[] {x, y, r, kind}`, `lamps[]`, `stalls[]`, `streets {nodes, edges {a, b, w, name, village}}`, `spots {start, market, church, keep, pit, hall, gate, north, farm, clearing, home, village, tavern, steward, kitchen, perkin}`, `places[]`, `ground(x, y)`, `water(x, y)` (level or null). `WW.onMap(w)` (view.js) is the list of what stands on the round map: every house, however low, with the ways through under it open, and whatever else is tall.
`geo`: `near(x,y,r)`, `floorAt(x,y,z)` (sets geo.on), `push(x,y,r,z,tall)` -> {x,y,nx,ny,hits} (same object every call), `clear`, `ray(...)` 0..1, `sees(x0,y0,z0,x1,y1,z1)`, `dark(x,y,z)` 0..1, `route(ax,ay,bx,by,limit)` -> [[x,y]...] or null, `walkable`, `free`, `face(p,x,y)`, `topOf(p,x,y)`, `placeName`, `moving` (carts, rebuilt by crowd.js).

**How high the houses are.** `buildWorld` lays the town out with low storeys and chooses boards and washing lines by those heights and the dice; then `grow` gives every house its real height (`STOREY`, `ROOF`, `MOST` at the top of `city.js`).
So the heights can be changed and no house, door, lamp or number of a house moves. The rooms, doors and everything one can stand in keep their size.
Holds follow the storeys: the first at most 132 up, then at most 118 from one to the next.

**A house that is barred.** While `s.town.shut[number of the house]` lies ahead of `s.time`, `WW.boards(G, s, see)` in `draw.js` draws closed leaves over every window and shop of its front, with a bar across them and one across the door, by day and by night. What there is to close is written down while the houses are drawn (`fronts`), so a new kind of front only has to add its windows there. The houses with a room upstairs get the bar at the street door alone: the wolf's window stays open. `tests/shutters.test.js` looks at every front.

**What is there only by day or only by night.** After the bell the stalls of the market are empty, the wares are gone from the shops, and the houses are shut: closed leaves in the frame, and light through the crack between them where somebody is still up. `m.day` and `m.night` in `draw.js` are meshes beside `m` with the same frame (and `f.day` beside `f`): whoever draws a thing that is there only then draws it into those. They come out of `WW.buildMeshes` as squares of their own with `when: 'day'` in the list, and `when: 'night'` in `list.night`, which a picture that does not know of them leaves alone and shows the day. `shuts(w, h)` says who closes: seven of ten houses, by their number and always the same ones; never the inns, the smithies, Perkin's, the rooms and the houses with a room upstairs. In a house that is shut one lit window of five stays open all the same. So of the lit windows and shops in the fronts not quite half still throw light into the night. On the sides of a house only the lit windows get leaves, the dark ones just lose the shutter that stood open beside them: the budget had no room for more. By night both lists count, and the tests of the budget add them up.

**Lamps.** Whatever stands in `w.lamps` gets its body from `lamp` in `draw.js`: a plate, four bars, a roof with a knob, and by day horn in its sides. The flame itself (7 wide, 9 high, at `l.z`) is drawn by `view.js`, and nothing stands in it. `hangs(w, l)` finds out what holds it: at the door of a house an arm from the wall, or from under the upper floor where that stands out, and without a wall behind it a post with a foot. So a new lamp needs nothing but its entry in `js/city.js`. An awning beside a lamp leaves room for it (`m.lamp(h)`). `WW.lantern(G, l)` is the same thing smaller, for what somebody hangs out for a while. `tests/lamps.test.js` looks at all of it. In `w.lamps` `fire: true` makes a fire basket of a lamp: three legs, a cage and wood in it, with flames by night only round the bright box of `view.js`, best at `z` 50. `on: [x, y]` hangs a lantern on whatever stands there, as on a post. Three such lights are meant for the market; the lines for `js/city.js` stand in `HANDIN.md`. `tests/market.test.js` puts them there itself until they are in.

**Fronts.** `stands(h)` in `draw.js` says how a town house stands in the picture: `lev` as in `h.lev`, `set` (how far the ground floor is drawn further in, 2.6 to 3.8, for most houses that have no upper floor standing out by themselves), `lean` (what `js/city.js` leans leans as it did, all others by a hair, never more than 3 units at the eaves) and `crook(i)`, a number from -1 to 1 that is always the same for the same beam. It rolls no dice, so the lit windows are where they were. The drawing knows no place and no number of a house, only what stands in `h`, so it fits a house that is moved or made narrower (tried with every house down to 58 wide). Whatever is drawn on a front reads `stands(h)`, not `h.lev` and `h.lean`. The picture stays within 4 units of the solid wall, and every ledge is drawn exactly where the hold is. The timber of a front is built as such houses are: posts from floor to floor, hewn round on the lower two floors, set aside where a door is; under an upper floor a bracket at every post and the ends of the joists between them; and above one of five patterns by the seed of the house (long braces, spread feet, crosses under the windows, short studs, or none). Doors stand 5 back in the wall under a lintel, windows of the lower two floors have a sill and shutters that stand open, each by a different angle. What pays for it: the bar in front of the glass is gone, for the light of the new look draws lead of its own; away from the street the ledges have two faces instead of three, and backs and sides have fewer posts. `tests/fronts.test.js`.

**Roofs.** A tiled roof ends in `m.eaves` (`mesh.js`): the lowest row of slates lies on the others and ends in a line that is not quite even, and under it hangs a wooden gutter, open above, no further out than `LIP`. The ridge is a row of tiles, each a little higher at one end. Thatch keeps its thick edge and has no gutter, as it was. Every chimney has moved a little, has a crown of one or two rows of flat stones with a corner gone, and a pot that stands askew, all of it by where it stands. The solid roof, its edge and the chimney one bumps into are where they were. `tests/roofs.test.js`.

**Kerb.** Along the foot of every front lie flat stones, one step (about 3 units) above the ground, as far out as the paving begins, at most 30; `kerb(w, h)` in `draw.js` measures that. Nothing solid belongs to it, so it must stay that low, and it leaves the way under a house free. `tests/kerb.test.js`.

**Rooms.** `geo.world.rooms[]` is `{id, kind, name, x, y, a, hw, hd, floor, ceil, doors, lamps, ways}`: the inside of a house one can walk into, `doors[]` `{x, y, a, w, open}` with `a` pointing out, `lamps[]` `{x, y, z, r}`, `ways[]` `{x, y, z, a, w, h, kind}` with every opening, windows too: `door` or `shutter`.
`geo.room(x, y, z, wide)` gives the room a point is in, or null, `wide` counts that much of the walls in. `geo.door(x, y, r, z)` gives the nearest door within r.
`geo.route` finds the way in and out through the doors by itself. A room's walls, lid and furniture are ordinary parts with `room` set to its id. Its squares are 40 wide; two that touch only at a corner are joined where the straight line between their middles is clear (`slip`), and a square beside the foot of an outdoor stair is never free (`flight`), so nobody climbs one by mistake.
Benches and tables are higher than a step, so people cannot walk over them.
There are nine: `home`, `tavern`, `steward` (Osbert's upper room, floor 84 above Fish Street), `kitchen` (the cold kitchen in the yard behind it), and upstairs `clerk` (over an archway in the west half), `weaver` (by Lantern Alley), `cooper` (between the west gate and the tanners), `widow` and `carder` (by the river). What stands in them is the table `INSIDE` in `city.js`.
**A room upstairs** counts only for those who say how high they are: without `z`, `geo.room`, `geo.door` and `geo.free` mean the ground, and under the steward's room there is a shut store. Its door has `way`, the places from the foot of the stair to the landing. A window has `window: true`: the wolf climbs in there, routes never use it.
**Ways with heights.** Always say how high somebody is when you ask for his way: `geo.route(o.x, o.y, x, y, limit, o.z, z)`, `z` the height of the goal or undefined for the street. Every point upstairs or on the stair is then `[x, y, z]`, the others stay `[x, y]`. It works from halfway up a stair too: he goes on by it and does not step off its edge. `geo.walkable(ax, ay, bx, by, az, bz)` with heights is never true from one floor to another. `geo.indoors(x, y, z)` gives `{r}` in a room, `{r, d, k}` on the stair up to its door `d`, and null in the street: so it also says whether a man on foot can get to somebody who is up there, which he cannot on a roof. `geo.level(x, y, z)` is the floor for people far from the player, who are moved without being pushed out of walls: the room upstairs or its stair if `z` is up there, otherwise the ground. Give it the higher one of his own height and that of the next point of his way. `sim.js`, `guards.js`, `night.js` and `crowd.js` use the heights: `sim.go(s, o, x, y, speed, dt, near, z)` takes the height of the goal as its last argument and is there only when he is on that floor, and `sim.settle` asks `geo.level` far from the player. In `crowd.js` it is the same: `go(s, o, x, y, speed, dt, near, z)`, a goal of `walkTo` or the `via` of a post may have a third number, its height, and whoever is frightened upstairs or on the stair runs down to its foot first (`leave`).
**The five rooms upstairs** (seed 7, `LOFTS` in `city.js`) lie in ordinary houses that were there before: their numbers, street doors, names and roofs stay. Only the upper floor is open. Below, people go on living behind their shut door. An outdoor stair leads up from the yard behind, and the wolf also gets in by a window (`shutter`) on the street side.
Each has `dark`, `cover` and `seat`, all `{x, y, z}`: the corner in which nobody at the door or the window sees him change his shape, the place behind the cupboard, and where the one who lives there sits. The cupboard is only 52 high, because a higher one pushes the camera on to his neck; over it hangs a cloth (`curtain`), thin and without `room`, so that eyes stop at it and the camera does not. `spots.clerk`, `spots.weaver`, `spots.cooper`, `spots.widow` and `spots.carder` are `{x, y, a}` on the ground at the foot of the stair, looking up it.
From far away the yards of the widow and the carder are a long search for `geo.route` (over 400000 squares from the tavern). Whoever goes there gets there in pieces, or by a place on the way.
The steward's room and the kitchen were built in the one town the game is played in (seed 7), after everything else and without throwing dice, so no other house moved. In other towns they are missing.
In the steward's room the pegs with the sticks are on the wall opposite the table, at (65, -5) in the measures of the room; in the kitchen the belt hangs on the right wall at (70, -8), 68 high, and the hearth is on the left. `geo.at` with the room's x, y and the cos and sin of its `a` gives the place in the town.

**The tanners' yards** (seed 7), in the corner between the west wall, the river and the backs of the houses in Westwall. `spots.tanners` is the gate, seen from the quay. With it come `wake` behind the rubbish heap, `watch` just inside the gate, `clerk` on the stool at the small table (the stool is 17 high), `sheet`, free ground of 60 all round for whoever lies there, each `{x, y, a}`, and `ways`, two of `{x, y, a, way}`: `x, y` is where it leaves the yard, `way` the points from `wake` on.
The first leads past the watch and out at the gate. The second goes down the ditch, under the quay, through the river and round the end of the wall to the bank outside. Crouched in the ditch nobody by the gate sees him, upright they do. The one under the sheet is not built: whoever plays the scene draws him.
**The washing place** (seed 7), on the bank below the end of the west wall. `spots.wash` has the same places as `washPlace` in `crowd.js`: `x, y, a, edge, scrub, wring, hang, line, clothes, bush, wake, top`. Steps (`washstep`), two planks (`washplank`) and the willow are parts. The steps go on under water down to -90, or whoever comes out of the river stands before a wall. Between steps and planks the wolf fits through. The posts, the line and the bush are only drawn (`dress` of kind `line` and `bush`), just over what `linen` draws, because `washPlace` looks for bare ground there. Once `crowd.js` reads `spots.wash` and draws only the washing, they become parts too.
**Trees to hide in** (seed 7, `CROWNS` in `city.js`). 141 trees have `boughs` (two or three of `{a, len, top}`, the first ones toward the nearest roofs) and a crown at least 104 wide: all 33 in the town and the churchyard, the others along the village street, the roads, the paths outside the wall and the river. The other trees are as they were.
In `parts` a bough is of kind `bough`, and in `hides` each of these trees stands as `{x, y, r, z, h, kind: 'crown', tree}`, `tree` its number in `trees`: nobody sees him from below while he lies between `z` and `z + h`. A crown is no place for a body and none that a guard looks into from the ground.

**Limbs in the wood** (seed 7, `LIMBS` in `city.js`). About a thousand other trees have `limbs`, two or three of `{a, len, top}` like the boughs, the first ones toward the next trees, and `stand`, the height where the trunk ends for him.
They are parts of kind `bough` with `live: 1`, and `leaf` is 0 in a tree that `country.js` draws bare: it hides nobody.
`js/stir.js` draws them near him only, because they move, so they are not in the mesh of the country and cost no memory there.
`p.perch` is the number of the limb or the trunk he stands on plus one, 0 elsewhere.
Left alone he lies down along the limb, walking he keeps to its middle, and who lets go of the stick stops at once (`settle` in `body.js`).
Their bark is painted by the card: `mat` 21 and 22 (birch) of `G.cap`, where `rim` says which way the limb goes and not how strong a rim light is.
The boughs of a crown get the same limb round them while he is near.
Four trees between the cottages (`village` in `city.js`) stand there for the leaps: from tree to tree to roof he reaches eight of the village's roofs, and `tests/limbs.test.js` goes six of these ways.
None may stand on the neighbour's ground (`spots.neighbour.fight`) or in the way of the closed carriage (`spots.home.carriage`), which turns round the one by the chapel.

**Alleys and dark places.** `alleys[]` are the ways under houses and between them in the town of seed 7: `{kind, house, w, l, room}`.
`kind` is `dead` (ends at a wall), `crooked` (leaves at the other back corner), `through` (straight into the yard), `open` (between two houses) or `pen` (three walls of boards on open ground, backs to the street).
`l` is the way as points from the street inward, `w` how wide it is (never under 90), `room` the two points of its hidden corner, `[in front of it, in it]`; `open` ones have none.
They are not thrown but written down in `WAYS` in city.js, found once by a search over the finished town, so whoever moves houses must run `tests/alleys.test.js`.
A house with a way under it has `legs`, what stands on the ground in its own frame as `[x0, y0, x1, y1]`, the piece with the door first; the floors above it stay.
A part with `plain: 1` (the wood and the boards in there) is drawn with few triangles, because nobody sees more of it in the dark.
Where one of them stands between two free squares of the way-finding, the nearer square is shut (`bar` in geo.js), so nobody is led through it.
In `hides` the corners stand as kinds `woodpile`, `passage` and `midden` with `two: 1`: room for him and somebody he holds.
Guards search them like any other hiding place, and at every fourth corner of his beat a guard looks into an alley close by (`o.peek`, seconds he still stands there), so none of them is ever quite safe.
**How hidden a place is.** `geo.dark(x, y, z)` says it from 0 to 1, `z` his feet: 0 in a street, under a lamp or in plain sight of a street close by, 1 where no street and no lamp sees him and walls stand round him.
Above 0.6 one is out of sight there with somebody.
It is remembered for every square of 12, so it may be asked at every step; carts, doors and people do not count.
In the new look `lair()` in `country.js` draws them all, in the town as in the village, out of cards of leaves: `WW.crowned` in `draw.js` hands them on.
What follows in `WW.crowned` is the old look (`?look=old`): a dark heart of material 8, which is drawn from outside only, and loose sprays of flat triangles round it.
Either way the crown is closed from the street and has gaps from within.
`tests/country.test.js` measures that for the leaves, `tests/crowns.test.js` for the old look; that one also climbs every tree and leaps from a roof into a crown and on to another roof: that works in 31 places on the first night.
The boughs lie 8 above the top of the trunk. Any lower, and he knocks his head on one before his paws reach the edge.
**The store and the stable** (seed 7, `TRADE` in `city.js`). `store` stands in the yard of the cold kitchen: its door looks toward the kitchen, at the back is a broad `hatch` for the sacks, 12 above the ground, and behind the cupboard the dark corner. `spots.store` is before its door.
`stable` is the big barn of the farm outside the west gate, as big and as high as before, with a door 120 wide and 118 high in the east end. Under its loft the ceiling is 112, elsewhere it is open to the roof. One opening is no door: a `hatch` in the west gable, 134 above the ground. The wolf jumps in there from outside, the man gets up to the loft by two treads. `spots.stable` is `{x, y, a, bay, stalls: [2], loft}`: before the door, where the closed carriage stands (its front to the door), the horses' places, the middle of the loft. No horse and no carriage stands there yet, and nobody works there.
Both rooms are `apart: true`: `geo.free(x, y)` says no in there, so that no cow and no stroller is set down inside by chance. `geo.route` leads in as into any room, and `geo.clear` says where there is space.
**Deep water** (seed 7, `DEEP` in `city.js`). `geo.world.bed(x, y)` is the height of the ground under the water, or null where there is none. The river is 1.6 m deep at the quay and 4 m from about y 11250 to 11380, the pond 2.5 m. `tests/water.test.js` measures it and leads a body as big as the wolf along everything named here.
On the ground lie stones (`sunk`), weed (`dress` of kind `weed`) and a sunken boat (`strake`, two sides). Posts (`pile`) stand under the five jetties and under a new timber quay (`wharf`, at 11400): under that one he can put his head out and nobody on the quay sees it.
**Diving** (`js/dive.js`, numbers in `WW.dive.D`). The wolf goes down for as long as C is held in water deep enough, and comes up by himself when it is let go, faster with Space.
His air is his breath: 18 seconds for a full bar, half of that when he swims hard.
Without air he rises whatever is held, and only while something over him keeps him down does it cost him health.
From under a narrow thing he slides out by himself, under a wide one he has to swim.
`p.sub` is 1 while he is under, `p.dive` 0..1 how far, `p.breath` 0..1 how much air is left, `p.over` 1 while something is right over him.
`p.hidden` is true from half way down: nobody sees or smells him.
He cannot strike, take hold or change there.
Events: `dive` and `surface` (`gasp: 1` when he had little air left).
`WW.dive.murk` makes the light for an eye below the surface; the camera is always wholly above or wholly below it.

`spots.waters[]` are the three ways in under water: `{ name, x, y, a, z, to: {x, y, z}, way: [[x, y], ...], room }`. `x, y, a, z` is where he goes under and which way, `to` where he comes up, `way` every corner between, `room` the room it ends in or null.
- `tanners`, 5.5 m: the old ditch, from y 10640 on deep enough to be under water in it. It stays open above, as before.
- `gate`, 7.8 m: a cut along the foot of the east wall, bars under the wall, a small dock behind it. One bar is missing, and a beam lies at the surface: whoever does not dive does not get in.
- `cellar`, 3.1 m: the shaft in the steward's yard, under his back wall into the cellar.
`geo.world.cellars[]` has one entry, `cellar`, in the form of a room: floor -40, ceiling 74, no doors, and as `ways` one `water` and one `hatch`. It is a list of its own because everybody who reads `rooms` expects a door. `geo.room(x, y, z)` finds it with its height, so `p.room` names it. The steward's store is hollow for it, but whoever stands in the street (z is 0) finds the house as solid as before. The hatch leads up into his room and stands open: `rooms[].open` is `{x, y, c, s, r}`, and `geo.route` leads nobody over it. The wolf gets up through it on the first night, a man does not.
`dig` may be called more than once. A hole with `level: null` is dry, `from` is how deep a sloping one begins. A room below the ground counts for `geo.room` only if one asks with a height.
**Where the map ends** (`rim` in `draw_wood.js`) the rock is the foot of a wooded hill, one skin from piece to piece. Its height depends only on how far along the edge a place lies, so two pieces always meet. The parts of kind `crag` stop him, the drawing does not. They are 600 higher than the hill looks, so that nobody leaps out of a tree on to them and stands in the air, and nothing is drawn past their east ends.
**His home in the evening** (seed 7, `EVENING` in `city.js`). `spots.home` still is where he starts, and now also has `pen` (`hw, hd, gate`), `fence` (the goat, nose to the neighbour's fence, and `beside`), `nail` (`z`, and `under`, where one stands), `table` (`key`, and `part`, its number in `world.parts`), `seats` (three, `z` is how high one sits), `hearth`, `crack` (the front door: `w, h, boards, torch`), `riders` (two) and `carriage` (`step`, `way`). All of them have `x, y, a`.
The rails of the pen may not be moved by a few units without `tests/home.test.js`: the way-finding goes from square to square and looks along a line only every 16 units, and a rail that lies between two free squares is a way for it. Whoever takes it stands at the rail for good.
There is no room to turn before the house, the street is 140 wide there. So the closed carriage comes from the north, goes past the door, turns west of the chapel and comes back to the door. `carriage.way` is the line for the horse, by the rule `crowd.js` drives carts with; 12 are free on every side with both riders standing there. Where it stops it covers the place at the neighbour's fence: the goat has to be gone from there before it comes.
**What may be taken away while one plays** has `piece` (a part, or a line of `dress`) and lies in a mesh of its own that carries the same name: `table` with all that lies on it, `stool`, the one under the table that Agnes pulls out for supper, and `door`, the leaf of his front door as it stands open by day. A shut door is drawn from `crack.boards`: from the hinge at the north side on, with the cracks between them, standing on `crack.x, crack.y` in the middle of the wall, and no thicker than 1, or no light comes through to the nail. `crack.torch` is where a light has to be so that it falls through one of them on to the nail. A part that stands still must not be given a `key`: `body.js` looks for those among what moves.
**The neighbour's door** (seed 7, `COTTER` in `city.js`). `spots.neighbour` is the place before a second, drawn door in the back of house 1180, on the green under the town wall: `door`, `child` (where a child can stand), `between` (where he can stand before it), `from` (from where one sees it), `fight` (`x, y, r`: the ground, exactly level, 390 all round, with the cottages and the well at its edge) and `things`, the two solid things in it: `kind, x, y, a, hw, hd, top, part` and `key`. A fight there has to use `fight` as its middle, not the spot itself.
The things are 74 and 78 high on purpose: whoever is thrown from the ground flies over anything lower than 72 (thrown out of a leap he flies over these too). For now a boss who has one of them between himself and the wolf strikes at it and does not come round: `boss.js` goes by the distance alone when it begins a blow. Both have `piece`, `wagon` and `tun`, so they can be taken out of the picture and thrown; whoever does that also has to take the part out of `world.parts` and call `geo.use`. The street door of the house stays as it is: the steward's round, the names and the posts of the village hang on the list of doors.
**Holes** (`world.holes`): `{x, y, hw, hd, deep, level, ramp}`, pits and ditches in level ground, `level` is where the water in it stands. `world.ground` and `world.water` know them, no way leads through them, and `world.plain` has both as they are without the holes. A deep one needs parts of kind `lining` round it, or he would simply snap up to the ground, and a kerb higher than a step where people hunt, because only the way-finding keeps them out of it: whoever chases, circles or flees does not ask it. A pit people may step into is no deeper than a step (12).
**Lantern Alley** (seed 7, for `LANE.md`). `spots.perkin` is where somebody stands before Perkin's step, `a` looks out into the alley. With it come `house` (his number in `houses`), `seat {x, y, z, a}` on the upper stone, `bench` under the shutter, `shutter {x, y, z, a}` in the wall, for the small knock, and `carriage {x, y, a}`, headed for Bridge Street, with room for a box of 112 by 54 and a horse 104 ahead of its middle, also turned round.
Nothing stands on his beat or at the far end. The low roofs behind him lead from (9139, 6806) over (9269, 6774) and (9415, 6725) down to the carriage; `tests/alley.test.js` runs over them.

## The state `s` (plain data only: it is saved as JSON)
`mode` 'night'|'day', `night {t, length, n}`, `over` null|{why: 'dawn'|'dead', t, by}, `dead[]` and `saw[]` (who died tonight, who has seen the wolf), `before[]` (the dead of the nights before), `player`, `people[]`, `guards[]`, `bosses[]`, `carts[]`, `animals[]`, `bolts[]`, `said[] {id, text, t}`, `noises[]`, `stains[]`, `fx[]` (what happened in this step), `rng` (use `WW.rnd(s)`, never Math.random in rules).
Everyone: `id, group: person|guard|boss|animal, kind, look, x, y, z, px, py, pz, r, tall, heading, hp, mode, t, speed`. `mode` 'dead' lies there (and can be eaten until `done` is 1), 'gone' is removed, 'in' is indoors.
Player: `form` man|wolf, `state` free|dodge|climb|hang|pull|change, `ground, low` (1 on all fours), `turn` (rad/s), `brake` (0..1 sitting back into a stop), `charge` (0..1 held jump), `crouch, climb {nx, ny}, stamina, tired, hp, hurt, stun, attack {k: claw|heavy|pounce, t, n: 0..2 which claw}, eat {id, t, total}, hunger 0..100, starve, raw, heart (see Hunger), growth (points from animals and from the great ones; people and the watch give none), might 0..3 (how strong, never how big), hidden, on, wet, seen`.
Input: `x, y` (world axes), held `run, jump, use, drop, claw`, pressed `attack, heavy, dodge, change, stance, howl, rush`, `aim`.
Guard: `aware` 0..100 (the bar), modes post|patrol|wary|search|chase|attack|back|down, `wind` (seconds until the blow lands), `rest`, `last {x,y}` where they think you are.
Harm: `WW.hurt(s, target, n, {down, heavy})`, `WW.hurtPlayer(s, n, from, {push, stun})`. `WW.feed(s, what)`, `sim.who(o)` (his name and what he is), `sim.noise(s, x, y, r, kind, by)`, `sim.say(s, who, text)`, `sim.sight`, `sim.walk`, `sim.go`, `sim.pace` (far away people move less often).
Events in `s.fx` (`{k, x, y, z, ...}`): jump whiff trail heave land skid grip grab up drop dodge splash hurt change changed swing hit clang kill eat tug fed grow scream spotted windup strike losing gotaway lost boss crash snatch flap scurry hungry growl bell dawn dead miss whip drag letgo braced torn flanked stagger fetch clack. `windup` has `behind` (a blow from behind your back), `throw` has `warn` (the first stone, which misses). `gotaway`: nobody hunts him any more. `lost {n}`: he has eaten half of somebody, a person or a man of the watch, and it took a piece of what he knows of his son; n is `s.lost`.

## The wolf: names the PC builders share
Rules write these on `s.player` (`p`), the skeleton and the screen only read them.
All of it is plain data.
A builder may add a field, but may not rename or repurpose one.

**Stance.**
`p.stance` is 0 on all fours (the default) or 1 upright by choice; `inp.stance` switches it.
`p.low` runs smoothly from 0 to 1 and stays the one number for how far down the wolf is.
Attacks that rise on the hind legs set `p.rear` (0..1), and `low` follows it.

**Holding attack.** `inp.attack` is the press, `inp.claw` is true for as long as the button is down. `inp.heavy` and `inp.bite` are the same for the bite.
**A meal.** `p.eat` is `{id, t, total, on, n, k}`: it goes in pulls of 1.1 seconds (`WW.FN.pull`), `n` counts the pulls behind him, from 0, and `k` runs 0..1 through the one he is at. Eight for a person or a guard, ten for somebody great, six for a deer, cow or boar, two for a hare; a bird, a squirrel, a rat or a mouse he swallows whole. At `k` 0.55 it gives way: event `tug {x, y, z, id, n}`, and that pull feeds him at once (`WW.feed(s, what, part, o)`), so he can stop after any of them. `o.eaten` 0..1 stays on the body, a meal that was broken off goes on there, and at 1 `o.done` is 1: no meal any more, but he can still be dragged, hidden and found. `fed` is the end of a whole meal. `WW.food(s)` is only who can still be eaten.
**The dead stay.** Whoever dies lies where he fell until dawn. Everybody dies through `WW.fight.die(s, o, how)`. No more than 24 of the town lie about (`WW.FN.lie`): then the one furthest away goes, first of all one that nobody has found, and never the one the wolf is busy with.
**E on somebody who lies there.** A tap eats him. Held for 0.18 s it takes him by the leg: `p.drag` is `{id, t, back, v, sling}`, he has `held: 1`, `dragged: 1` and `grip {x, y, z}`, where the jaws are.
`body.js` keeps `back` and `v`, everything else in it belongs to `moves.js`. Events `drag` and `letgo {id, hidden}`.
A dead body let go of within 70 of a hiding place is slung into it (`p.drag.sling`, then `p.tuck`) and has `stash: 1`: guards and people do not find it. In hay, in a cellar and in a cart it also has `sunk: 1` and is not drawn.
Space with somebody by the leg takes him up in the jaws (`p.drag.borne`, `bearing` in `moves.js`, event `heave`): from then on the wolf leaps, climbs and gets over edges as ever, only slower and at more breath, and the body hangs from his jaws beside him and comes up over the edge after him.
As soon as he stands and has him beside him he goes on dragging. Whoever lets go of E on the way lets him fall. A guard who lives, and anybody broader than 16, is too heavy for that.
Nobody in the street sees who lies on a roof.
Nobody hides by standing on a hatch.
A press claws at once; still holding when that claw ends starts the charge, so a tap is never late.

**The dash and circling.** Q dashes the way he is pushed, or straight ahead without a direction. `p.state` is `dodge` meanwhile, and nothing hits him (`T.hop` in `config.js`).
A dash may go straight at an enemy: he comes out behind him.
With nobody to watch he turns into the dash; with a foe he keeps facing him.
`p.hop` is `{side, ahead, n, z}`: side and ahead are -1..1 seen from the body, n counts hops in the chain, z is how high the hop is now (already part of `p.z`).
`p.dodgeT` and `p.dodgeA` are a dodge pressed too early and its direction (`body.js`), `p.lungeT` the seconds left to lunge back in after a hop back.
`p.foe` is the id of the enemy the wolf keeps facing, or 0; `p.strafe` is -1..1, sideways steps while circling.

**Lock-on** (`body.js`, `LOCK`). `inp.lock` (middle mouse, right stick pressed, the Lock button) takes the enemy nearest to the middle of the view into `p.lock`, or lets go. `inp.swap` -1 or 1 (the wheel, right stick flicked) goes on to the next one to that side.
`p.lock` stands above `p.foe`: he faces that enemy also at a walk backwards, and blows aim there but still have to reach.
It ends when the enemy is out of sight for `LOCK.blind` seconds or too far off; when he dies the nearest hostile one takes his place. Events: `lock {id}` (0 is let go) and `nolock` (nobody there: the camera comes round behind him).
`camera.js` looks past his shoulder at that enemy, and `cam.steer` counts from the enemy: ahead is toward him.

**The howl** (`body.js`, `HOWL`; `crowd.js`, `PACK`). `p.howl` counts its seconds down. `s.pack` are the far dogs that answer (event `dogcall {far}`); dogs near by come, sit round him, follow for a while and never bark at him again (`o.kin`).
`p.dogs` is how many dogs he has eaten, kept over the nights: from the first one on every dog runs from him (event `whimper`), and few answer.

**Weight, and the slide.** Getting going, stopping and turning take time (`config.js`: `push, accel, burst, coast, brake, grip`).
The faster he goes, the wider he turns: his paws hold `grip` sideways, `wet` on wet ground.
Walking and trotting never slip: the way he goes is `p.heading`.
Flat out (from `slide` on) with the stick more than `sharp` off his way he glides: his nose swings ahead of the way he goes by `p.slip` radians (left or right, never more than `CONFIG.wolf.slip`), and `p.glide` counts the seconds, 0 when his paws hold.
While he glides `atan2(p.vy, p.vx)` is the way he goes, and `p.heading` is only where he looks.
`p.graze` is 1 while he touches a wall.
The paws leave scratches where they slide (`wolf.js`, `scratch`).
Events: `skid` has `v` (0..1, how hard) and `wet` (0..1), in a slide also `slip`; `grip` says that the paws hold again, with the same `v` and `wet`. Dust, spray, the scrape and his claws on the stone go by those two numbers (`view.js`, `audio.js`).
An event keeps its name in `k`, so nothing else may be called `k` in it.

**Down a roof.** Where the wolf comes down on something slanted, `p.slide` is `{x, y, k, id, t}` until his claws hold: how fast he slides which way, how steep it is, and the part he is on.
`CONFIG.slide` has the numbers. Part of his fall carries him down the slope and part of his way carries him along, further in the rain and on straw.
Slow at the eaves he stops, fast he goes over them and hangs from the edge.
The stick held on the way he flew runs on and only slips, held against it brakes.
`skid` has `roof: 1` and the way he slides, `dx` and `dy`, in it, and `grab` has `slid: 1` when he caught himself like that.

**What flies up.** `js/stir.js` hears `skid`, `land`, `grab` and his steps and throws up what lies there, from the paws that touch and the way they slide.
`WW.groundOf(x, y, z)` says what lies there: `stone`, `dirt`, `grass`, `leaves`, `water`, `wood`, `thatch` or `slate`; how wet the night is turns dust into spray and earth into mud.
There are never more than 460 pieces, 120 on a phone. Nothing in the rules reads any of it.
The marks he leaves (`scratch` in `wolf.js`) stay 8 seconds: a furrow in earth, claws on stone and wood where they grip hard, a dark broken streak where it is wet.
Dust is `G.puff(x, h, y, size, c, a, floor, seed)`: ragged, and thinner toward the floor and round his body (`G.body`, set once a picture), so it never cuts him off along a line.
Leaves and the lip of water before his paws are plain triangles (`G.tri`), whose light `stir.js` works out itself.
That lip is only there on level stone, because no water stands on a roof.
The dark spot that shows where a leap comes down (`view.js`) and the one under his feet (`mood.js`) are left out while he climbs, hangs or pulls himself up, or they lie through his body as a disc.

**Stopping and drifting.** `beast.js` mixes two rows by how fast he still is: `brace` while he is fast (weight back, front legs out ahead, hind end low, head down) and `sit` as he comes to rest.
In a drift he is turned round his shoulders, not his middle, so the hind end swings out, and he leans into the corner.

**Climbing.** `CONFIG.climb.ledges` says how: 1 from hold to hold (the page starts with this, and the pause menu has a switch), 0 the old way, with claws in any wall.
From hold to hold: claws only take trees and masts (`CLAWED` in body.js).
On a house he springs to a ledge (`part.ledges`), hangs from it, and springs on to the next; `p.climb.led` is the number of the ledge plus one, 0 for the edge of a roof.
A sprint goes on by itself, without one he hangs there and Space takes him up, back lets him down to the ledge below, C lets go.
While he is between two holds `p.leap.n` is the way the wall faces, and `p.leap.z` and `p.leap.top` are the lowest and the highest hold he will take.
In a tree `p.climb` is `{id, nx, ny, n, k, far}`: n counts the claws set so far, k 0..1 is how far the moving one has come.

**Strength.** `p.might` 0..3 is what he has earned (animals and the great ones make him stronger, `night.js`), and he starts at 0.
`WW.mightOf(growth)` turns his growth into the step (`C.wolf.grow`); one of the great is worth `C.wolf.great`, four: a step at the beginning, half a step at the end.
What he wins in a night is his at dawn. `WW.keep.after` in `story.js` keeps it with everything else that goes from night to night; `s.had` is what he had at nightfall, and a night that kills him leaves him that. "Make it day" counts as a morning. "Begin again" forgets it.
`WW.CONFIG.steps` has a number for each of the four steps: speed, how soon he is at it, breath, the leap up and ahead, climbing. His size is in none of them.
`WW.strength(p)` (`sim.js`) gives `WW.CONFIG.wolf` with the numbers of his step in it; whoever wants to know how fast he runs or how high he leaps asks there and nowhere else. Out of his mind he has the last step.
His life (`WW.maxHp`) and the weight of his blows (`harder` in `moves.js`) grow with the same steps.
On the first night a sprint is 8 m/s for 7 seconds (a guard runs 6.5), a held leap 2.9 m up; at the last step 11 m/s and 6.6 m.
Whether he is running is asked with `WW.running(p)`, never with a number of your own, or it holds for the strong wolf only.
In `tests/body.test.js`, `both(...)` runs a test for the wolf of the first night and for the strongest.
`node tests/start.bots.js body|roofs|watch|fights|cross [step] [games]` measures all of it.

**Speed.** `WW.running(p)` says whether he counts as running for eyes, ears and hooves: a sprint or a leap, never the wolf's ordinary trot.

**Going over an edge.** `p.state` is `pull` and `p.grab` is `{phase, t, x, y, z, nx, ny, low, over}`; `over` is a vault across something thin.
`phase` is one of `catch`, `swing`, `kick`, `chest`, `legs`, in that order, and `t` runs 0..1 within each.
(x, y, z) is the point on the real edge between the two paws; n points out of the wall; `low` marks a short wall.
Hanging still is `p.state` `hang`, with the same `grab` point.
A leap that will reach an edge sets `p.reach` `{x, y, z, t}`, so the arms go out before the paws arrive.
Every paw looks for its own height on what is really there (`lies` in `beast.js`), and leans with it: `f.lx` and `f.ly` say how steep it is under a paw to the east and to the south.
`tests/stir.test.js` measures it: on a flat edge, a slope, a ridge, a step and a limb a paw that is still lies within 2 cm of it.

**Charged jump.** `p.charge` 0..1 as before. `p.arc` is null or `{pts: [[x, y, z]...], end, from, kind, n, edge, v, a, vx, vy, vz, launch}` from the first step of the press: the way of the leap, where it ends, where it ended a step ago, what he comes to (`floor`, `edge` or `wall`), which way that faces, how fast over the ground and which way it goes. Letting go makes this very leap. In the air `p.leap` is null or `{z, a, off, end, kind, n, pts}`. `p.gather` is how he aims and `p.jumpT` a remembered jump press; a key still held stays remembered until the leap. Both belong to `body.js`. `aim.js` draws the mark: `WW.aim.draw(G, s, me, dt, alpha)`. Event `spent {x, y, z}`: a dodge he had no stamina for.

**In the air.** `WW.mod.body.falls(p)` follows the way he is really going, from where he is now, and says where it ends: `{kind, end, n, t, at, pts}`, `t` in seconds.
`wolf.js` asks it every third step and hands it to the skeleton as `A.land` (the fields are named over `LAND`): how long he still has, the place he comes down on, whether that is a floor, an edge, a wall or somebody he leaps at, how steep it is there and how closely he goes over something on the way.
`flight()` in `beast.js` runs one clock from take-off to that landing; when the landing changes, the clock runs faster or slower and never jumps.
`sail()` moves the legs on it, `place()` says where each front paw is going, and out of the landing the gallop goes on with that same paw.
`f.push` puts a hind foot that is in the air at take-off down under him first, so he always jumps off his hind legs.
`this.down` is the time since he came down and `this.weight` how hard: the shoulders sink first and the back rounds after them.
`A.land.went` is the rules' time since the last picture, so that the clock also keeps step while time runs slowly.
`falls(p, true)` leaves out the walls: `landing()` asks that when he is at a wall and has not taken it.
In a hop (`mode` `dodge`) `A.t` is how far it is, 0..1, and `A.go` how far he still has to go.
None of this decides anything: how far, how high and how fast he jumps is `body.js` alone.
`tests/air.test.js` holds a hundred jumps to it without a card, and `tests/air.look.js` films every kind of jump from the side and from behind (`BONES=1` needs no browser).

**Charged attack.** `p.power` 0..1 while it builds and `p.level` 0..3.
Letting go starts `lunge` (1), `spin` (2) or `slam` (3).

**Attacks.** `p.attack` is `{k, n, t, wind, over, end, hit, id}`: it lands between `wind` and `over` and is finished at `end`, all in seconds.
The skeleton times itself by those numbers and never by its own.
`k` is one of: `claw` (n 0 left, 1 right, 2 both), `lunge`, `spin`, `slam`, `bite`, `shake`, `throw`, `pounce`, `drop`, `back`, `shred`, `reap`, `uproot`.
`end` may change during a blow (a slam in the air, a shred on a man who dies), so read it every frame.
A blow goes where he aims, and it can miss. Nothing carries him to anybody any more: it steps so far as `N.step` in `moves.js` says, and only whoever is within its reach and not further aside than `N.half` is turned to a little (`N.help`).
Whoever hits nobody has to wait a little longer before the next one (`N.miss`), and there is the event `whiff {kind, x, y, z}`.
Every blow costs breath (`N.breath`). With none left it is worth `N.faint` of itself.

**The chomp.** A bite on a bystander, an animal or somebody nearly dead: `p.attack` is `{k: 'bite', chomp: true, beat}` and `beat` goes `clamp`, `shake`, `rip`.
It takes 2 s for a person and 0.9 s for an animal.
The victim has `bitten: 1` and `held: 1` and hangs from the jaws; the event `chomp {x, y, z, id, beat}` comes with each beat.
In `shake` he whips him from side to side: `p.attack.whip` is `{side, n, t}`, `t` from 0 to 1, and each one is the event `whip {x, y, z, id, side}`. Steering left or right drives the side, and `inp.bite` held keeps it going up to 1.5 s longer.

**Strangers who have seen him** (`js/wary.js`, numbers in `WW.wary.W`, lists by his strength).
Whoever has not seen him dies as easily as before: that is what stalking is for.
Whoever has, and still has his legs and his wits (`WW.wary.saw`), saves himself in three ways, most of all on the first night:
- He throws himself aside once from a claw, a bite or a pounce (`o.ducked` is when, `o.aside` 1 if it worked; event `dodge` with his id).
- In the jaws he pulls: `p.attack.fight` is how fast, `p.attack.grip` 1..0 what is left of the hold. Each press bites down again and takes breath. At 0 he is out, bleeding like one clawed as he ran (event `loose {id, bitten}`). From the beat `rip` on he pulls no more. Held in the paws he kicks himself free after `p.hold.arms` seconds.
- A pounce fells him and does not kill him, until the third step of strength.

A smith, a porter or a carter with some nerve who sees somebody in the jaws comes with a staff (`o.fear` is `stand`), strikes twice at most, 8 each time, which breaks a chomp or a meal, and runs.
Never more than two at once, and nobody any more at his strongest.
Marks, Agnes and Kester, the people of the wood and the lane are left out of all this.

**Held down and not bitten** (`press1` in `js/moves.js`).
E takes hold of somebody (`p.hold`). Standing still for 0.3 s he presses them to the ground: `p.pin` is then `{id, t}`, `p.hold` stays, `o.held` is 1 and nothing hurts them.
Nobody kicks himself free from there; the time in his arms (`W.arms`) only counts while he walks about.
As soon as he goes on he takes them up again, so he can carry them to where nobody hears them.
Events: `pin {id}` and `unpin {id, how}` with `how` `lift` (he goes on and still has them), `let` (let go or thrown), `bite` (eaten) or `torn` (somebody made him let go).
Animals, guards and the great are only held, never pressed down.

**Somebody alive, dragged along** (`along1` and `dragging` in `js/moves.js`, `pull`, `tame` and `hush` and the numbers `WW.wary.D` in `js/wary.js`).
E still held since he took them, and he goes on: they come along by the leg, always backwards and his eyes on them.
He stands still or lets go of E: they are in his paws again (`p.hold`), and then pressed down.
`p.drag` has besides `will`, 1..0, what is left of his hold; `calm`, seconds they hang still; and `jerk`, seconds of the shake.
At `will` 0 they are loose (`loose`), sooner when he is out of breath or they are strong.
A click shakes them and a right click strikes them (event `yank {id, hard}`): they hang still, it hurts, and it never kills.
`hush(s, o)` says how much of a cry gets out: 0.4 in a hiding place, 0.55 in an alley where `geo.dark` is above `D.dark` (0.6), 1 anywhere else.
`carries(s, o, r)` is how far it goes then.
The watch comes from that much less far as well (`screams` in `js/guards.js`).
In those places somebody held also talks sooner (`T.on` and `T.hidden` in `js/lead.js`).
What he has said one night he has said (`s.lead.last.said`): if he gets away, he only owes the rest the next night.
A thrown stone or a staff only loosens his hold on somebody alive (`small` in `WW.hurtPlayer`, added up in `shook`): at 1 they are free.
A man with a staff takes 0.34 each time and strikes twice at most, so it takes two of them; one blow of the watch is enough.
Children, guards, the maimed and the bleeding are left out (`sound`).

**What fear does to people** (`feel` in `js/wary.js`, numbers `WW.wary.A`, words `VICTIM` in `js/crowd.js`, poses `fears` in `js/figures.js`).
Everybody has one way of being afraid, by his id and without dice (`trait`): `runs falls begs stiff pulls hammers`.
`o.fear` knows besides the old ones `back` (away from him on hands and heels), `plead`, `sob`, `hammer` (at a barred door) and `towed` (`o.tow` pulls him along and has `o.pulls`).
One leads to the next, and `o.did` keeps what he has been through on this flight.
Let go of by the wolf's own will (`o.freed`), he crawls away first and then runs.
Whoever stays in the street longer for fear must not make the night harder: beating on a door calls nobody of the watch, and nobody screams twice at the sight of him within `A.once` seconds.
E takes the one he follows before anybody nearer and before a body, and whoever kneels or crawls there last (`prey` in `js/moves.js`).
Events: `plea`, `sob`, `hammer`; the voices are `mouth` in `js/audio.js`, a woman's or a man's by the names of the town, and a kill cuts them off (`shut`).

**Claw combos.** `p.fury` 0..100 is the meter, `p.combo` the presses so far, `p.next` null or `{key, text}` for the button to show next, `p.known` the finishers learned.

**Abilities.** `p.howl` and `p.rush` count down in seconds; `inp.howl` is F, `inp.rush` is R. `p.sprint` 0..1 is how far into a sprint; `p.stalk` 0..1 is C.

**Events added to `s.fx`:** `stance hop catch kick over sprint bowl charge level howl rush combo shake chomp back slam`.
`bowl {who, id}` is somebody run down in a sprint, `level {n}` a charge reaching its next step.

**Keys.** Click claw, hold click charge, right click bite, Shift sprint, Space jump (hold: charged), Q dash, middle click lock on (wheel: the next enemy), E use and carry, C stalk, X stand up or drop down, F howl, R blood rush, T change shape, N day or night.

## The world side: names the cloud builders share
Player fields that belong to the world's files, so do not reuse them: `p.caught` ('net' or 'trap' while held fast; tear free with any key), `p.hold {id, t}` (somebody carried), `p.lit` 0.45..1, `p.starve`, `p.raw`, `p.heart` (see Hunger).
**Two marks, not one.** `s.mark` is the id of whoever a blow would hit (set by `moves.js` every third step). `s.ring` `{x, y, z, r, ready, id, kind, hold, need, air}` is the mark on a bird (set by `animals.js`): it sits on the bird itself, on the one nearest to where the player looks.
`s.tip` is `{key, text, act}`, the one thing worth pressing now. `moves.js` sets it every third step; in a net the world sets it.
`WW.can = { stance: 1, howl: 1, rush: 1 }`: the keys page lists those three only once the PC says they work.

**Guards.** kind bill, bow, captain, lantern. `max, open` (s, wide open), `firm`, `wear` 0..100, `block, move` (stab, cut, shot, stone, butt), `wind` of `full`, `spot {k, x, y}, gaze, up, knows, see, d`. Anyone: `held`, `air {vx, vy, vz}`. `s.watch {trouble, alarm}`. `s.bolts[].kind` shot or stone. `act` is what a guard is about when he is not striking: '' | circle (keeps his distance and goes round you) | ready (the next one in) | brace (his bill planted: run into it and you are hurt) | cover | order. Two at most hold a turn at once (`press`, three against a strong wolf), the others go round and wait. A claw stops a blow once; after that he is `firm` (seconds left) and no claw stops the next one, only a bite, a throw or a hit from behind. Falls, throws and walls hurt men in mail more than twice as much (`stout`). `stands` in `WW.GUARD`: below that step of strength both paws do not throw him off his feet, they only bring him nearer to stumbling.
**Killing is hard.** A man of the watch who sees the wolf coming can be bitten and held, but he wrenches himself out after 0.7 seconds (`WW.FN.wrench`, and never less than `grace` after the jaws are free to throw him) and hits back; torn by E, dragged by the leg, thrown, or leapt upon where he stood ready, he hits back as well. He can be eaten only under `weak` of his health (a bill 0.35), when he was thrown or his guard was broken, or when he never saw it coming: unseen, from behind or from above one man still goes down in one move. That holds for 0.3 seconds after you break out of a hiding place (`burst` in `guards.js`). `node tests/guards.bots.js` measures how the scripted players fare; the strength of the blows is `dmg` and `hard` in `WW.GUARD`.
**Nobody appears out of nowhere.** There are the men of the first watch, two who have the village, those who are asleep (`s.night.off`) until midnight or until the bell rings, and two more at midnight (`count`, `asleep` and `more` in `C.guard`), and whoever dies is not replaced. That is 12 in the streets of the town at nightfall, one at each of the six posts and three pairs on their rounds (`o.with` is the one he walks beside), and 18 later. The second watch steps out of a house of the watch that cannot be seen from where the player is.
**Four at a time.** In the first minute of fighting no more than four go for him, those he has killed counted in; after that as many more as he has killed, up to eight (`places` in `guards.js`, `s.watch.at`, `fell`, `fought`). Only the seconds count in which somebody is at him, not those in which they look for him. When nobody has seen him for six seconds and no bell rings, it is a new hunt and both start at nothing. Whoever is one too many stays where he is and looks that way, unless the wolf comes within 4 m.
**Who is called.** The bell calls up to three of the nearest living men who have nothing better to do (`help {n}`), a scream the two nearest within 22 m, or three within 65 m in a street that is warned already (`answer {n}`), and they come on foot; `o.called` is until when they do not lose heart on the way. Only a scream from somebody who saw it is answered (`gen` 0, 1 or none).
**Where the watch goes.** On its rounds as far as the west road and the village, not into the wood (`town` in guards.js); a man who hunts the wolf follows him there. Two men have the village (`ward: 1`, a bill and a lantern): they walk all of it, at a fork to where they have not been for longest (`o.went`), are never asleep, take no beat in the town and go back there after a hunt. He turns back only where there is no other way, and at a fork neither goes after the other. `newGame` sets them out last of all (`WW.village`) with ids from 1e6 on, and gives the dice back, so that everybody else has the night he would have had without them.
**No watch at the tavern.** By night nobody on his rounds comes nearer to a door of the tavern than `EARSHOT` (480, twelve metres): `rounds(s, n)` says which corners are open to him, and whoever stands closer goes away from it. So by night only the two of the village are out there; the others would have to pass the tavern. By day everybody may pass. A man who is called, who hunts or who searches goes by it at any hour.
**A search** goes to `spot {k, x, y, a}`: `last`, `hay`, `stall`, `roof`, `alley` or `room`. `room` is a pace inside the door of a room, on the ground or upstairs; from there he looks round. Last seen on the roof, they look up first. **Upstairs in a room** you are within reach as in the street: they come up the stair and fight you there, and when you are gone they go down again. `upstairs(q)` in `guards.js` says so for anything with x, y and z. On a roof you are out of reach, also on the one above that room.
**What a street has seen.** `s.watch.warned` is `{number of the street in geo.world.streets.edges: since when}`, by night only and until dawn. A scream, somebody killed in the open, a body found and the sight of the wolf put a street into it (`WW.warn(s, x, y)`, event `warned {n}`). There people hang out lights at their doors (`WW.lanterns(s, f)` calls f(light, how bright) for each that burns; the guards see the wolf better in them and view.js paints them), three men instead of two answer a scream, from further off, and the three streets warned last are walked by two men side by side (`o.beat`, `o.mate`), from `o.ends[0]` to `o.ends[1]`. Not the streets of the village nor those by the tavern: there the two who have the village go on with their rounds.
**Bosses.** knight, bear, hunter. `act` and `k` (0..1 through a blow), `open, poise, phase`, `block`; `s.nets[]`, `s.traps[]`. The huntsman's hounds stand in `s.animals` with `own` (boss.js moves them). `o.soon` is how many seconds until harm reaches you. Every blow has an `act` of its own (knight: sweep back slam shove spin lunge hurl, then tired, reel; the bear also stun, choke, pant; the huntsman fumble). `o.tell {shape: arc|disc|line|ring, x, y, a, r, half, w, k, key}` is the ground a blow will hit, and what is drawn with signs in a fight; `WW.within(tell, x, y, more)` says whether a place is in it. `o.reel` of `o.reelOf` seconds of staggering, `o.big` 0..3 the strength of the wolf he has measured himself against, `WW.BOSS[kind].match` how much harder he is then. None of them is made easy for a weak wolf: on the first night a middling player loses about two duels in three. `WW.mod.boss.begin(s, o, 'slam')` starts a blow, for tests and pictures. `node tests/knight_film.js holds out.png` draws the knight in every blow.
**People.** `job`, `act`, `carry`, `talk`, `gaze`, `fear`, `knows` (saw you change). `wild` marks the wood's own people: `wood.js` moves them, `crowd.js` leaves them alone. `s.town, s.litter[], s.stones[], s.strays[]` (dogs and rats). Carts: kind cart or carriage, `hx, hy, ha` the horse, `loose`; `C.carts` says how many are about by day and by night.
**Night.** Nobody counts points. Health, breath and hunger are on the screen only while they matter: `WW.makeBars()` in view.js says which. `s.dead[]` is `{id, name, what, who, x, y, z, how, eaten, t, found, by}`: one line for everybody who died tonight, for good. `who` is person, guard or boss, `what` says it in words, `how` is claw, bite, fall, throw or trap; `found` is null or the time and `by` the name of the finder. `fight.js` writes the line; whoever comes upon a body calls `WW.foundDead(s, body, finder)`. `s.saw[]` is `{id, name, what, t, face}`: who has seen the wolf, `face` 1 if they saw him change. `s.over {how}` says how the night ended and `WW.morning(s)` gives the page after it: `{head, how, sum, missed, boy, found[], missing[], saw[]}`, each line `{name, text}`. Only the dead of this night are counted and named; `missed` says of those in `s.before` in one line that they are still missed, or is ''. `boy` says what he no longer knows of his son, or is ''. It goes by `s.lost`, how many people he has eaten from in all his nights: once for each body, at half of `o.eaten`. `sim.newGame(seed, {lost})` takes it over from the night before; main.js keeps it with the rest of what goes on (`werwolf-kept`). Perkin's lane counts for itself and keeps nothing. Every man of the watch has a `name` (`WW.christen(s, id)` gives one that nobody has tonight). `s.hunt {n, best}` counts small prey. Weather is in `s.night.weather {kind, k, wet, peak, from, to, rain, sky, flash}`: `kind` is `rain`, `storm` or `fog`, `k` 0..1 how strong (plain rain stays near a half, a storm goes to 1), `wet` 0..1 how wet the ground is. Seven nights in ten it rains from the first minute to the last but one, with an hour of storm as its peak; the others have an hour of fog. `sky` is what comes down now, or ''.

The strongest wolf gets `s.deed {id: 'bell', x, y, z, k, done, bell}`: hold E on the church tower to pull the great bell down. While `s.deed.done` nobody can ring the alarm. `s.tally` is the diary of the night (metres, meals, first use of each control, seen, lost); `WW.summary(s, how)` makes a plain record of it and `WW.nightText(list)` turns records into text. main.js keeps the last 30 under `werwolf-nights`. `WW.hungerRate(p)` is hunger per second for the strength you have. `WW.mod.night.late(s, inp)` runs after all other rules, so a tip set there is not wiped by moves.js. `WW.still` is true when the player wants less motion: no kicks, flashes or beating. Events: `bellfall {text}`, `clang {bell: true}` while the bell is being torn at. `node tests/night.test.js bots [nights] [seed0] [skill] [tough]` plays whole nights at three levels of skill, and one player who eats nobody. Hunger comes faster with every step of strength: C.hunger.rate is only the base, so play the bots again when it or `C.wolf.grow` changes (goal: whoever eats now and then hardly ever starves, whoever eats nobody starves for the last third of the night and is still playing at dawn).

**Hunger.** It is a price and a power, and it never takes the controls: nothing but the player's fingers moves the wolf, turns him, makes him strike, eat or change, at any hunger.
All numbers are in `C.hunger` and `C.eat`. Whoever eats nothing starves after about four and a half minutes of the seven, and one person eaten is enough for about three.
Read it through two numbers, both 0..1: `WW.hunger(p)` (1 is starving) and `WW.starving(p)` (0 until he starves, 1 once his health sinks). Do not read `p.hunger` against numbers of your own.
- Fed, his wounds close slowly (`mend`), the slower the hungrier he is, and not for `raw` seconds after a blow (`p.raw`).
- Starving (`p.starve` counts the seconds), no wound closes, his breath comes back at `breath` of its speed, and he strikes `harder` times as hard. In the hunt he hears hearts from furthest away (`js/hunt.js`).
- After `deep` seconds of it his health sinks to `least`, a third, and no further. Hunger alone never kills, and whoever is hurt worse than that is left as he is.
- So he is at his strongest in the first minute of it and at his weakest after two. Scripted duels with the three great ones (`tests/boss.sim.js`, 36 each): fed he won 29, just starving 35, starving for two minutes 10.
- Food heals by `heal`: a pull at a person gives about 7 of 100, three pulls more than one blow of the watch takes, a whole person about half of him.
- In whole nights eating seems to buy time, but that is not certain yet, and that it brings the dawn is not proven. Scripted players of two skills played 16 nights each. Whoever ate whenever he could lived 57 seconds longer on average than the same player who ate nobody (give or take 29), whoever ate once 48 (give or take 31). 6 and 3 of 32 saw the dawn, against 4 of 32 who ate nobody. Most of them die in fights, not of hunger.
- The good player keeps what a meal gives him (73% of his health before it, 84% after it, 82% a quarter of a minute later). The middling one eats with the watch near and is worse off than before (69%, 75%, 54%).
- The first mouthful ends all of it. A meal can be broken off at any moment, and nobody eats who did not press the key.
- With somebody in his jaws the card says how to eat or shake him before any lesson, unless a blow is on its way (`card()` in view.js).
- The dark closes in from the rim of the picture with his heart and draws back between two beats (`#rim`, view.js), and he hears it (audio.js). Both take the beat from `WW.beat(p)`, 0..1, the first of its two sounds at 0. With `WW.still` the rim stands still, and in the hunt it steps back.
- `p.heart` is the id of the nearest heart, or 0. Only while he starves as the wolf, and only for eyes and ears: with no key down his head and ears go to it (wolf.js) and it is heard (audio.js). Nothing in the rules may read it, and a test holds that.
- `WW.heart(s, p, now)` finds it: the great ones, the watch, townspeople, and beasts from the size of a fox, but not the huntsman's hounds. `now` is the one it was so far, which it leaves only for one that is nearer than 0.8 of the way. `WW.kin(o)` are his own and every child, `WW.cold(o)` whoever has no heart that beats: a kind of the great ones (`WW.BOSS.knight.cold`) or a field `cold` on anybody. Neither is ever found, nor anybody within 400 of a child. `WW.hurt` does nothing to a child, whoever strikes.
- Events: `hungry {level, text}` once for each of four steps (1 hungry, 2 very hungry, 3 starving, 4 his health sinks), `growl {level}` now and then. `s.tally.starved` counts the seconds, and the diary says them.

**The hunt.** G, LB or the Hunt button switches it, for the wolf alone. The rules are in `js/hunt.js` and all numbers in `WW.hunt.N`, the picture is in `js/hunt_look.js`.
- `s.sense {on, k, chase, red, near, beat, scent, blood, since, trail, lost}` is plain data. `k` 0..1 is how far it has come up, `since` when, and `chase` 0..1 how long he has been on a trail. `scent` and `blood` are lists of `[id, x, y, z, t, n]`, n counted for each person.
- `trail` is the id of whoever he follows. Everybody leaves a scent for `N.scent` seconds. Who runs along one, within `N.follow` of it and the way it leads, is on it (event `trail {id, x, y, z}`), and gets faster the longer he stays on it, trotting and at a run. The one of the night (`s.lead.id`) comes before all others.
- In the picture a trail is one thin red thread of smoke: dark when cold, a little brighter when he follows it or when it is the one of the night. Besides those two only the `FEW` nearest are drawn. Pressing G sends a wave of light out over the ground. How many there may be goes by the quality (`MOST` in `hunt_look.js`).
- `WW.hunt.hearts(s)` lists the hearts he hears. A sleeper (`e.lies`) counts only within half his reach, at most eight of them, and dull. Whoever ran in from him and stands behind a door is as loud as in the street.
- When a list is full, what is both far off and old goes first, so that near him the scent hangs there for its whole half minute. Somebody who fights on one spot leaves one drop there and not a hundred.
- On a red trail he gets faster (`speed`) and the running costs him half the breath (`effort`).
- What it costs: no colour, small lamps, no far sight, and the marks over a man who only begins to notice him, or who searches, are pale. The red mark of one who attacks stays as it is. In fog, in a storm and on low quality the picture is darkened less.
- When the night is over `sim.step` still runs the hunt until `k` is 0, so that the morning is seen as it is.
- Clawed while he already runs, four in five of the townspeople keep their feet on the first night, two in five at his strongest (`fleet` in fight.js: a number out of the id, no dice; `W.runs` in wary.js). `o.cut` is when that was. He bleeds and runs slower and slower, thinks of a door only after ten seconds, and after 15 to 22 goes down and is one of the maimed (`torn` and `T.cut` in crowd.js). The next blow fells him at once. In the lane it does not happen.
- It is told once, as soon as he can walk (`scent` among the things learnt). Whoever is hunted without a pause is told after half a minute.
- Pictures and times: `node tests/hunt.look.js <folder>`.

**Marks.** `inp.look {yaw, pitch, x, y, z}` is where the player looks: pitch up is positive, x y z is the eye it looks from (without it the player's own head counts, and without `look` the way the wolf faces). `s.ring {x, y, z, r, ready, hold, why}`: white is wait, gold means that a leap now, and one a quarter of a second later, catches this bird; the leap then goes for it by itself if the player looks its way. `why: 'high'` is out of reach (dim, "climb"). A boss may set `o.tell.key` to `dodge`, `jump` or `go`: the ring over it then shows that key. When `s.over.why` is `dawn`, main.js shows five seconds of morning before the page with the names.

**What the figures read.** Guards: `act` 'ready', 'circle', 'brace', 'cover', 'order' or '', `block` above 0 (guard raised), `reel` of `reelOf` (seconds of a stagger left), `rise` 0..1 (getting up), `held`, `air`, `bitten`. Every field may be missing. What somebody had in his hands lies beside him when he goes down and comes back when he gets up.
**The wood's trees.** `draw_wood.js` draws the common trees itself, near and far; `draw.js` still gets the whole list, for the shade and litter under them. A chunk may name `near`: how far away its light version may take over (`gfx.js` does not read it yet).
**The picture budget.** Town and wood together may take 50 MB on the card and not one more (72 bytes a triangle, near and far versions together, so 694,000 triangles); `tests/wood.draw.test.js` holds it there and prints where it stands. What to keep to when you draw something new:
- What nobody can see is not drawn: `covered(p, k, out, a, b, z0, z1)` in draw.js says whether a building stands right against a piece of a wall. In the slots between two houses that nobody fits into (less than 30 units) the walls have no windows and no timber. Things lying on something need no underside (`less` in `m.beam`), thin ends inside a crown run to a point (`r1` 0 in `m.trunk` and `m.limb`), and a crown inside a bigger one leaves out what the bigger one hides (`into`).
- One board behind another is cheaper than a frame of four: a window is a board for the shutters, one for the frame, the glass and its bar. Timber (material 10) is drawn 0.6 nearer to the eye, along the line of sight. So of two things on a wall the outer one must lie further out by itself, and further out by more than 0.6 if the inner one is timber and it is not; otherwise it vanishes at a slant or from straight in front.
- `WW.land` lays the land with as few faces as the ground allows: 0.8 units off at most near by, 4 from afar.
- `m.tuft` is a ball of leaves for a third of the faces of `m.blob`; for whatever hangs at the end of a limb.
`tests/hunger.look.js` shows hunger as the player sees it. `tests/figures.look.js` and `tests/beasts.look.js` paint every pose on sheets, `tests/wood.far.js` compares near and far trees.

**Sound.** A new event name needs a line in ON in js/audio.js; tests/senses.audio.test.js lists the ones without a sound and fails from four on.
**Events added to `s.fx`:** door shut gasp spill bump stone clack fetched whoa neigh bark yelp, alarm quiet order shoot throw thud broken perfect grabbed poke giveup help dropkill, thunder midnight stagger phase net trap trip tired, hunt huntend rare hoot snort, fed.
**Storeys** of a house each stick out a hair more than the one below, so a climber's claws pass on to the upper one instead of hanging at the joint.

**The wolf's voice.** `tempt.js`: `s.voice {wait, last, n, due, word: null|{text, t}}`. `word` is what stands in the middle of the screen, painted like `s.lane.word`, with the event `word`. At most once in 300 seconds, once in 45 while he starves, and never in the first minute of a night; `WW.tempt.keep(s)` carries the rest of that time into the next night (`voice` in `sim.newGame`), all of it after Perkin's lane. Two lines for each of six moments in each of three voices, in `WW.tempt.LINES`: `refused` (he had somebody, was hungry, let him go or lie of his own will and went away, with nobody after him), `starves` (as soon as he starves), `sinks` (once his health sinks), `eaten` (half or more of a person or a man of the watch, and he is no longer hungry), and what lies in the air when nothing else weighs more: `blood` (somebody who lives bleeds 140 to 900 away) and `heart` (somebody is behind the door he has before him). It says you, from two pieces of Kester on (`s.lost`) we, from five on I. Silent within 600 of a child (`look: 'child'`) or of somebody whose name begins with Agnes, as a man, by day, over a meal, in a talk, in a fight, and in Perkin's lane. It rolls no dice, so a night goes the same way with it or without. Ten words at most, never a name, never funny, and never something that is not there.

**Not stuck.** `main.js` turns fingers into the input of a step. A direction still held when a meal begins counts for nothing for 0.25 s, then it ends the meal, on keys, pad and touch alike (a stick or thumb pushed halfway is enough); Space during a meal counts as a dodge. When a panel closes, the ways still held go on. A press shorter than a picture is kept for the next step (`taps`). `s.prev` is what the fingers held in the step before. The slow motion of the dodge lesson says that it is one, comes twice at most (`slowed` in `werwolf-learnt`, set back only by "Teach me again"; one broken off counts too) and never with a boss or more than two guards near. While `p.tired` the stamina bar says "Winded: no running yet"; the white mark on it is where that ends.

## The new look: how a street gets it
The approved look is a dark, wet night street lit by windows, and since 29 December 2026 the whole town has it, without any switch.
`?look=old` in the address takes it away: `js/street_look.js` reads that once, and `WW.look` stays null.
Then the game makes the same calls to the card as before, and a card that cannot draw into bright targets gets the same, so keep every new line behind `look` or `#ifdef LOOK`.
It is drawing only: no rule, ledge, route or solid part knows of it.

**What the whole town has already.**
The light is in metres now: a lamp is strong close by, a third of that four steps on, and nothing at the end of its reach.
All lit windows are painted once into a map of the town seen from above (`warm()`), and walls and ground read their light from it, so a street gets it by having windows.
The ground of the town is level, so one mirror at height 1.7 serves every paved place in it.
A ground that lies higher or lower than that mirrors only the sky and the lamps, not the houses.
Haze, lit air round the lamps, bloom, the tone curve and the grain come at the end of every picture (`end()`).
Walls get streaks of rain (`worn()`), slates and plaster lose their colour (`night()`), and windows get lead and depth (`panes()` for lit ones, `dark()` for the others).
A dark window is known only by the colour `PANE` of `js/draw.js`: change it there and in `blind()` together, and use it for nothing but glass.

**What a street needs of its own.**
1. Nothing for the paving: every street of the town is paved, by day too. What must keep the ground it had goes into `BARE` in `js/street_look.js`, by its name in `js/city.js`. The lanes of the village stay earth by themselves.
2. Look at it from the player's camera on all fours, from a roof and in a sprint, in rain, after three seconds of play, for the rain comes in over two.
3. Hold the five brightness numbers beside the target: 1, 10, 50, 90 and 99 of 100 dots are darker than about 3 to 6, 8 to 13, 28 to 40, 78 to 105 and 158 to 212.
4. If it is too dark, it lacks lit windows or a lamp, so give it one in `js/city.js` or `js/draw.js`. Do not turn up the light of the whole town for one street.
5. If it is too bright, it has pale walls close to a lamp: `night()` takes them down, by how pale they are, and where two lamps stand close together their light is held back before it is added up.
6. What the shapes of a street are made of is told under "Lamps", "Fronts", "Roofs" and "Kerb".

**Where the numbers are.**
`MOODS` and `RAIN` say what the sky gives, in the words of `js/mood.js`.
`near` in them is the little extra light round the player: it keeps ledges and beams in sight, so do not take it away to get a darker picture.
The strengths of lamps, windows and haze are in `start()`, those of bloom, exposure and dark edges in `end()`.
`DAMP` is how wet the streets are on a night without rain.

**What to keep to.**
- The scene is drawn into light without a ceiling, so a colour above 1 blooms. A lamp or flame gets its strength from `em`, never from a paler colour.
- A mark or a glow in `F_SPR` either covers or adds. Whatever shines must add, or it becomes a hard ball.
- While the mirror is drawn its own picture must not be bound: `bind(true)` before, `bind(false)` after.
- A body draws itself in the mirror only after it was in the picture once, because it asks the card a single time how edges are smoothed.
- Everything made on the card is made in `build()`, `fit()`, `pave()` or `warm()`, so that it comes back after a lost picture. Extensions have to be asked for again too.
- `js/hunt_look.js` paints on the screen after the picture is done, so the last step must hand on the depth.
- A picture that repeats is baked with whole numbers in `mod`, because some cards say that 7 goes into 7 not quite once, and then it has a seam.
- The lowest quality, with which phones begin, has no mirror: there the wet ground shows only sky, windows' light and the streaks of the lamps.
- After a change to a drawing program play it on Windows both ways: `node tests/windows.js`, then with `LOOK=old` before it, and `SOFT=1` for the first time.
- `js/hunt_look.js` was made for brighter nights: `hunt` in `start()` gives the light back that it takes, so look at the hunt as well when you change the light.
- `tests/street_look.test.js` holds the switch, the lost picture and the card that cannot draw bright targets.

## The country outside the walls (`country.js`)
Everything west of `EAST` is drawn in the new look by `js/country.js`: the trees, the grass, the ground, the walls and the rooms of the village.
Inside the walls only the 33 trees he can hide in come from there.
With `?look=old` there is no `WW.country`, so in the building files keep every new shape behind `here(x)` or `LAND`, and in the drawing programs behind `#ifdef COUNTRY`.
It is drawing only: `geo` knows nothing of it.

- **Leaves, needles, grass, straw and fallen leaves** are cards (`card` in `mesh.js`) with a picture from one sheet that is drawn once out of triangles (`TILE`). `OAK`, `BIRCH` and `FIR` are whole trees for far away.
- **The ground** reads a map painted from the ways, trails and yards of the world (`wear`): inside a path, across it, tilled, and mire. What is ground says so with the glow `SOIL`, and `EARTH` gives it its colour and its puddles.
- **The light of the last day** is a table over the evening, `EVE` in `js/mood.js`: at 0 a thin, pale, low sun behind haze, from 0.16 on an overcast sky.
  By day the only warm light comes from fire and windows, so nothing there may be golden: straw is grey, earth is wet and brown, the sky a cold grey.
- **Stone** (`stones()`) lies in rough courses that sag, large stones low down, flat, with thin pale joints that rain has washed out in places. Its fine grain fades in when the camera is close.
  The seam of the round mill is behind its door (`along()`).
- **Thatch** (`straw()`) is short bundles that overlap in courses, with ragged ends that throw a shadow. It is laid along the axes of the world, so a bent roof shows no seams.
- **Nothing is knife straight:** `shaggy()` in `js/draw.js` bends eaves, slopes and ridge, `corners()` wears the corners of the walls, and only inward.
  What stops him and carries him stays straight, so the drawing may stand at most 4 above it, and 7 at the ridge.
- **Iron** outside the walls is brown with rust (`iron(x)` in `js/draw.js`), not blue.
- **People by day** (`js/folk.js`): blood in cheeks, nose and knuckles, dyed cloth faded (`cloth()`), hems dirty, hair duller (`greasy()`). At night none of it applies.
- **What touches the ground is dark there.** By day `feet()` in `js/mood.js` lays a small deep spot under each foot beside the wide soft one, and `standing()` one under posts, tubs and benches. The earth at the foot of a wall is darker in `js/gfx.js`.
- **The crowns he hides in** (`lair()`) are seen from above, from the next tree and from the ground right below.
  They have no solid heart, which from below was a flat black umbrella: dark sprays lie low between the boughs, deep leaves on every side, and the sky shows through.
  Each bough runs on past the place where he can stand and ends in twigs.
  The walkable part of a bough is not drawn, here or in the town (`bough` in `SHAPE` in `js/draw.js`): it lay on the bough as a pale plank.
- **He stays visible in a crown:** `F_LEAF` lets the sprays between him and the camera melt away like everything else, and those right on him too.
- **The crowns of the town by night** (`walls` in `F_LEAF`) lose nearly all colour and most of their light, so they stay as dark as the approved street, with a little moonlight outside. Their bark (`trunk()`) is drawn by day only.
- **A spray seen from its edge** fades out (`flat_` in `F_LEAF`), or it stands there as a straight blade.
- **Fallen leaves** (`fallen()` on the sheet, `drift` in `carpet()`) have lobes, curls and torn sides, are wet and dark, and lie against walls, beside the ruts, at roots and under trees. Where people walk hardly one is left.
- **Rain on daub** (`aged()`): short soft runs below the eaves that end before the middle of the wall, and few cracks. Long lines on a wall look painted.
- **The two belts of the mill** (`belt()`, `boards()`) are boards of different length and tone, only in colour: the ledges he climbs are the same.
  Their undersides are paler, because no rain gets there and little light does. The brackets below them are stones like the wall.
- **Lamps by day:** `WW.look.burns` says how much of a lamp's light reaches walls and air: nothing by day, all of it once it is dark. The lit horn itself is always seen.
- **Walls** go through `aged()` outside and `smoked()` in a room. Bark is surface 8 and runs upward; a trunk that lies says so with the same glow `SOIL`, and then it runs along it.
- **The town by day** goes through `weathered()` in `js/street_look.js`. It ends at once when it is wholly night, so the night street does not change.
- **Slots for pictures on the card:** 0 to 10 belong to `gfx.js`, the bodies and the street, 11 to the noise in the cloth of people, 12 to the sheet and 13 to the map of the ground. Two in one slot is not an error the card tells you: the ground then shows cloth as soon as somebody walks into the picture.
- **Memory:** town and wood together may take 50 MB on the card and take about 49.7. A new shape needs another to go: the last ones were paid for with fewer, larger fallen leaves, two sprays in the crown of an oak and a wider step of the grass outside the village. Colour and wear cost nothing there.
- Two cards that lie flat on one spot must not have the same depth, or they flicker when the camera turns: `V_SEEN` gives each a little of its own.
- `tests/country.test.js` holds the memory, the slots, that inside the walls leaves grow only on the trees and bushes he hides in and straw and grass lie only in the yards, how well a crown hides him from the ground and that nothing solid but boughs hangs in it, how far a crooked roof may stand from the smooth one, the leaves and the ends of the boughs of every crown he can hide in, where the fallen leaves lie, and that no block shows in a tree. `tests/street_look.test.js` holds the spots under the feet, by day and by night, and that lamps light nothing by day.

## The yards of the town (`yards.js`)
Hay, stacks of wood, crates, pens, carts, sheds, gardens, greens and the bushes he hides in, east of `EAST`, in the new look.
`WW.yards` is null with `?look=old`, and everything that uses it then draws as before.

- It is drawing only: size, place, what stops him, what carries him and what hides him come from `js/city.js` as before.
  `tests/yards.test.js` measures that nothing stands out of its block, that what he climbs is as high as it looks, and that drawing changes nothing in the world.
- **`WW.yards.of(p)`** gives the shape for a part of the world, or nothing; `solid` in `js/draw.js` asks it first.
- **Marks:** a face says what it is made of with its glow, `MARK` (k / 64) on surface 10 or 3. `yard()` in the shader then paints boards that stand or lie, ends of logs, logs from the side, bark, loose straw or a straw roof. Such a face does not glow.
- The card draws no face from its back. Boards need a second face, or they are open air from the other side while they still stop him; the test for it is in `tests/yards.test.js`.
- **The ends of logs** in a stack are depth in the shader, not triangles: up close the eye goes in past the front ones. The uneven top and the single logs on it are real.
- **Loose straw** lies over a smooth dome (`dome()`, whose corners have normals of their own through `m.bent` in `mesh.js`), and cards of stalks hide its outline.
- **A bush** has stems from one root, dark leaves in the middle and lighter ones round them down to the ground. The far one (`thin`) has half as many. The green ball in `js/view.js` belongs to the old look.
- **Beds and greens** lie at `LOW`, 0.3 above the ground: the shader paves everything flat between 0.35 and 3. Their edge runs out into the earth in jags (`edge()`), and dark earth lies under carts and bushes (`stain()`).
- **By day** cut wood is paler than at night, because most stacks stand in the shade of a wall. Nothing here changes the light of the night street.

## Who lives here (`names.js`)
`WW.names.make(seed, {homes: [{door, village}], stalls})` gives the whole town, always the same for the same seed. It is never saved.
`folk[]` is `{id, name, first, sex, age, kind, look, home, kin, as, house, trade, village}`: `id` from 100000 up, `home` the number of a door or null, `kin` the ids of his people, `as` what each of them is to him.
`trade` is the one place that is his own (`stall 3`, `keeper`, `preacher`), and `gone` for the one man who went to the steward and never came home.
`houses[]` is `{door, village, name, folk, kids, placed, paid}`. `kids` are first names to speak of and never anybody one can meet.
`placed` is a boy of whom they say that he is in service, `paid` the husband of whom his wife was told that he has paid.
`at(id)` and `of(door)` find them. The watch has names of its own in `guards.js`, and no last name is in both lists.
`STORY` holds the people of the story, by their job. Their names are fixed, their ids lie just under 100000, and they stand in no list; `at(id)` finds them too.

**The village's animals** (`animals.js`): `land` knows the country `village`; `WANT.village` says what lives there, `penned` puts one cow in each pen (`o.pen`, 1 or 2) and never a second one in the same night. Deer and boars keep out (`shy`).

## The words of the story (`words.js`)
`WW.script.LINES` holds every line of the voice in his head (`head-`), of the wolf aloud (`aloud-`), of the three he follows (`ingram-`, `wilkin-`, `alwin-`), and what frightened people pray and answer (`street-`).
The names of the lines are the names of the script draft, so a recorded voice can be laid on each of them later.
`b` and `c` at the end of a name are the later ages of the voice in his head, for "we" and "I".
`line(id)` gives one line, `words(group)` all of a group, and `{son}` becomes the name in `names.js`.
No rule and no test asks for the exact words.

## The lines spoken (`voice.js`, `art/voices/`)
Every line that somebody says is one file, `art/voices/<id>.mp3`: mono, 48 kbit/s or less, all of them together under 6 MB.
A line a woman or a man of the town may say (`street-`, `-home-`) has two, `<id>.f.mp3` and `<id>.m.mp3`.
A long line that is shown in two cards has one for each, `<id>.1` and `<id>.2`.
To record a line anew, put the new file under the same name.
`art/voices/book.json` says which words each file was made from, and `tests/voices.test.js` fails when a line in `words.js` no longer has those words.
No rule asks for a voice: after each step `voice.js` looks at which words are shown (`s.voice.word`, `s.said`, `s.talk`) and says those the script has.
It fetches a clip when its words are first shown, so nothing is loaded at the start, and a missing or late clip leaves the words alone.
`audio.js` hands it the loudspeaker and calls it from `hear`, so a pause, the volume and "sound off" cover it.
A page opened from the disk may not fetch a file or send it through the loudspeaker's graph, so there each clip is a plain `<audio>` element: quieter from further off, but not to one side and not dulled.
There is one voice at a time, and the words stay up as long as they are being said.
The voice in his head is acted for the age each line is said at: nearly Tom while it says 'you', lower and rougher at 'we', least human at 'I' (`book.json` names which, and the tests hold it to the rules in `tempt.js`).
The voices are stand-ins made on this computer: see `art/voices/CREDITS.md`.

## The cries (`audio.js`, `art/cries/`)
Screams, begging, sobbing, quiet crying, pain and gasps are recordings: `art/cries/<kind>-<number>.mp3`, mono, trimmed to where the sound begins.
`REAL` in `audio.js` says how many there are of each kind, and a test compares it with the folder: a new file needs its number raised.
`EVEN` brings each kind to the loudness of the made sound it takes the place of.
They are fetched after the first click: one of each kind at once, the rest over about twenty seconds, because n8builds.dev shuts out a visitor who asks for 100 files in 10 s.
Until a file is there, and on a page opened from the disk, the cries made in code are heard instead.
One man recorded them all, so `pitch` plays them faster and higher for a woman and lower for every other man; one person always keeps the same voice.
Somebody who is still sobbing is not made to begin anew, and nobody begs or sobs while a line of the script is being said by them.

## What people say (`talks.js`)
`WW.talks.pick(tags, facts, used, told, luck)` gives `{id, lines}` or null. `TAGS` lists every word a talk may ask for (trade, place, hour, what he knows), `MARKS` every `{mark}` a line may have.
What weighs most comes first: his own dead, last night, somebody hurt, the man who has paid, the boy in service, what he saw. Then the more exact a talk fits, the more often it comes.
Whoever is in `PARTS` (`agnes`, `wat`, `osbert`, `sticks`, `hawise`) says only what asks for that word, and nobody else says it. In their talks a line can begin with `Kester: `, `Agnes: ` or `Tom: `: then `pick` also gives `by`, a name or '' for each line, and `s.talk.name` changes from line to line.
**How it ended, and a dead horse.** On the day after a night `morning` in `crowd.js` looks at `s.lead.last` (only that of last night) and at `s.nags`. The words are `clerkdead`, `clerklost`, `carterdead`, `carterlost`, `cookdead`, `cooklost` (dead: found; lost: he did not come, and nobody knows why), `letgo` (he has talked and was let go), `ranhome` (he got home with something behind him) and `nag`. They come after somebody's own dead and before everything else, so the first he asks in the morning speak of it. `{led}` is his name, `{nagman}` whose horse she was, `{nagat}` where she lies; of a man who is dead himself nobody says that he stands beside her. Not in a part of the story.
**The day after.** `s.before` are the lines of `s.dead` from earlier nights, each with `night`. It has to be in `s` before the parts are set up (`crowd.init` already puts people in the streets), then the dead are in no street and their stalls stay empty. Last night is `s.night.n - 1`, on the day before night n and in it. `yester` in `crowd.js` makes the words of it: `before` for one who was found last night (his own first, `beforekin`; then one whose door is within `T.past`, `pastdoor`; then one who did the same work, `pastwork`), `longkin` for one of his own who died longer ago, `astray` and `astraykin` for whoever nobody has found since any of them (`found` null, marks `{gone}` `{gonefull}` `{goneas}`), and `morrow` for the day after a night with dead: the watch, and the price of a lantern. Nobody calls the missing dead.
`ROUND` is what is said at the doors when the steward comes: `scenes` with `O: ` for Osbert, `D: ` for his man and `H: ` for whoever opens; `fits` says whose mouth it is for (`m` a man, `y` a woman under 45, `o` one from 45 on). `{owed}` is the sum in words and `{cut}` one more. In every scene Osbert says "And one for the counting." exactly once. Agnes owes seven, four and two and one, as she counts it at the table: whoever changes one of the two changes both.
Every new line has to pass the care rules in `docs/WORLD.md`, and the test looks for the worst of what they forbid.

## The last quiet evening (`evening.js`)
The part `evening` of `story.js`, from the first word to the last. `s.evening` is all it remembers, plain data; the head of the file says what each field is. `WW.evening.start(s, {from, seen, without})` puts everybody in place, also without `story.js`: that is how the test plays it.
**How it runs.** While `s.evening` is set `crowd.js` leaves out what an ordinary day does by itself (the bell, Agnes and Kester, the steward, the bowls, Hawise, all talks and voices) and calls `WW.evening.person` for everybody with `o.eve` (`agnes`, `wat`, `villager`) and `WW.evening.play` once a step. The town goes on, but nobody else is in the village. `crowd.kit` is what it moves its people with.
**The steps** are `home`, `goat`, `sum`, `horse`, `bowls`, `bell`, `light`, and he can do the first four in any order. Each can be left out (`without`, or taken out of `steps` of the part), and it can begin at each. To let the film begin earlier, take `light` out, or `bell` and `light`.
**Nothing waits for ever, and nothing runs away from him.** `goesOn`: after `T.idle` seconds without a key (looking round is none) the next thing happens without him. Kester comes to look for him, the goat walks home, Agnes puts the stick up, and they eat. As long as he walks about, everything waits, supper too. Is he at home and finds nothing new, one of the two says after `T.nudge` seconds what is missing (`miss`), and after `T.about` the goat comes by herself. Far off Kester comes after `T.lost`. Only on the step beside Kester is he left in peace as long as he sits.
**Who speaks when.** `soon` for what somebody says next: it waits until he has finished, until no talk is on, and until `calm`, the silence after the last line of a talk. Whatever is said directly with `bubble` has to ask for that itself; the test finds every line that nobody could have read. A talk breaks off half a second after a wall is between them, and goes on where it was.
If he sits down at the table before he has done anything, everything comes to him there: she tells him the sum from where she stands, the goat comes home by herself, Kester brings the horse.
**The words** are all in `WORDS`. No word about what is coming, and nobody is afraid. `Tom: ` before a line is what he says himself.
**Places** are in `where()`, all in one list. The home itself is `spots.home` (`EVENING` in `city.js`): the pen, the neighbour's fence, the nail, the three seats. Without it there is no evening. From it, from `plan().his`, the room and the way there the rest is worked out. New places in the home go in there and nowhere else.
**For light and sound:** `s.evening.dusk` 0..1 is how late it is, `glare` 0..1 the hard light through the cracks of the door, `hooves` 0..1 how near they are. The bell is the event `bell {n: 0, far: 1}`. `WW.evening.waits(s)` lists what he could do next with its place, the nearest first, for hints.
**The stool.** Agnes counts standing, with the stool under the table. When they eat she pulls it out (`E.stool` 0 to 1) and sits at `seats[2]`, and pushes it back when she gets up. `show` draws it as long as it is out.
**The way of the goat.** The fence is across the street from his door, the pen behind the house. Once he has her at his door, or near the pen, she knows the way (`comes`, `led`) and goes in by the gate by herself. One neighbour stands at the corner between the two, so that somebody sees him with her.
The goat is an animal with `led: 1`, made by `WW.wild.goat`; `animals.js` leaves her alone. She is drawn as a small deer until there is a goat (`breed`).
**With `story.js`** every step that begins is kept, with `seen`, and the evening goes on from there, also in the same light. In the step in which it is over the part calls `WW.story.film('opening')`. It has a hint only for `home` and `goat`; at home the two say themselves what is missing.

## Horses (`crowd.js`, `animals.js`)
- **In the shafts.** For each cart there is one entry in `s.animals`: `kind: 'horse'`, `id: -5000 - c.key`, `led: 1` (nobody else moves her), and while she lives `sunk` (the cart draws her) and `cold` (`hunt.js` hears her heart at the cart). `nags(s)` puts her where the cart has her, in every step. No dice are thrown for her.
- **Struck or held** she screams: event `neigh {key, hurt: 1}` and a noise `neigh` that reaches 1800. People look round and do not run, one of them calls out (`NAG.hit`), the watch pricks up its ears. She rears (`c.rears` is until when), then bolts for `T.sore` seconds, and the driver is off the board as with any fright.
- **Dead** (`c.dead`, when) she lies at `c.lies` `[x, y, a]`, and `c.loose` is far off the map, so that nobody draws a horse there. The cart never moves again and its key is not used anew. Other carts choose other ways. One that is stuck behind her turns back after `T.block` seconds, when nobody sees it.
- **The day after.** `kit.nags(s)` is the list of the night, and a day with `s.nags` begins with the horse, the cart (`c.old`) and the man whose she was beside her (`weeps`). He says `NAG.own`, and whoever goes by says `NAG.by`.
- **In a stable.** `geo.world.spots.stable.horses` is a list of `[x, y, heading]`. They have the ids `-7000 - i`, stay in their stalls, and when one screams the others do so within a second.

## The people he follows (`marks.js`)
`WW.MARKS[key]` is one of them, plain data; the head of the file says what each field is. `WW.marks` sets him on his way (`put`), finds him (`where`), and says how his way ended (`end`). Who follows whom and what comes of it is `lead.js`.
He is somebody of `STORY` in `names.js` with `o.mark`, and `crowd.js` calls `WW.marks.person` for him in the place of `human`. The rest of the crowd leaves him alone (`apart1`). Clawed, thrown, dragged or bleeding he is like anybody else again. `s.town.mark` is `{key, id, end}`. He throws no dice.
**On his way** he stops every 9 to 15 seconds and looks round, back the way he came or to the side. Then he is about to see whoever walks openly behind him. Near a lamp he keeps to the other side. When a man of the watch comes towards him he stands still until he has gone by. A sound within 700 makes him turn to it and go faster for 18 seconds.
**When he sees the wolf** he runs for a light the wolf does not stand before, and stays there 7 seconds. The first time he only gasps, after that he cries out, and somebody who is with him does so at once. After three times he runs straight for the last door.
Whoever goes with him when he has been warned looks the other way while he stands.
**The carter** has a carriage. `road` in a step of his `walk` says how far along its way he stops (0 to 1). `kit.road` in `crowd.js` finds the way over the lanes of the carts, from near his first place to near his last, and `kit.convoy` puts the carriage there with `led`, his number. As long as he leads it `WW.marks.pace` says how fast it goes, it is not put elsewhere, and `done` counts how far it has come. If the horse tears herself loose, or nothing goes on for 15 seconds, he goes on without it. Without him it stands, and after a while somebody of the town drives it.
A new one needs an entry in `MARKS`, a name in `STORY`, and four or five places whose ways add up to about 6500 units, or he does not come to 150 to 220 seconds. The tests in `tests/marks.test.js` run for every entry.

## The thing, the trail and the wolf aloud (`lead.js`, `scent.js`, `aloud.js`)
**The thing.** Whoever names the person says in the last line who has something of theirs, and that is `s.lead.thing` 1.
`MARKS[key].scent` says who that is, where, and what they say: Hawise by the river has the clerk's glove, a smith the strip of cloth from the carter's wheel, a salt seller the cloth of the man of the kitchen.
`WW.lead.has(s, o)` is true for whoever has it, and the hint of E then also says "the smith" or "who sells salt".
With the last line of that talk it is `thing` 2, and the event `gift {key, name, line}` shows it on a card.
It is kept from night to night and goes when they are dead or have talked, and there is never more than one.
Without it nothing changes against before: the place is known, and the night can be done.

**The trail.** `s.trail` is there as long as `thing` is 2 and he is the wolf; the head of `scent.js` says what is in it.
Nearer than `T.foot` it takes the way on foot (`geo.route`), further off the streets of the crowd, so it never goes through a wall.
Before they set out it leads to the door they will come from, and then after them.
`hunt_look.js` draws it first of all ways, at most 24 pieces, dark red, with a slow light that runs toward them, and leaves it out where the other scents show through walls.
It drifts up to a metre and a half to either side (`drift`), only as far as there is room, because straight ahead of him his own back hides it; that is only drawn, and the rules know the middle of it.
On it he is as fast as on any scent (`S.trail` in `hunt.js`).
After 20, 45 and 70 hundredths of the way he smells what happened there: `s.lead.smelt`, the event `find`, and one line of the voice in his head.
It throws no dice, and both modules together take 0.004 ms a step.

**The wolf aloud.** What he says is an entry of `s.said` with the id `'wolf'`, and stands over his own head.
Without the instinct "His own voice" he has a word or two, with it whole sentences.
He asks whom he holds, tells them to be quiet, sends them home when he lets go, and warns a man who comes at him.
**To somebody he does not hold** he speaks with E, and only when E can mean nothing else: he stands still on the ground in the dark, unseen and not hunted, nobody is nearer than 130, nobody of the watch nearer than 320, and nothing else has set `s.tip`.
Two in five stand stiff, about a third say the one thing they know, and the rest run; it goes by a number out of the id.
What they know is true: which way the followed person went, or whether the watch is near.
The followed person asks who is there and is on their guard for 18 seconds.
Each of them can be asked once a night.

**What mercy costs.** `price` in `MARKS` is the line of the next morning, and `home-clerk`, `home-carter` and `home-cook` in `talks.js` is what people say of it.
In the coming night the next person has company and the street a lantern; after the last of the three a man of the watch stands at that door as well.

**Hard to see.** Low on the ground and away from the lamps the watch makes him out from half as far (`N.dusk`, `shade` in `guards.js`), and people see him less far the darker he stands (`W.dim`, `plain` in `wary.js`).
Running, eating, carrying somebody or standing upright he has nothing of it.
Somebody in the street who half sees him, away from the lamps and not running, stops and looks first: 1.8 seconds when he is low on the ground, 0.9 when he stands (`peer` in `crowd.js`), and if he is gone by then they go on.
In the light of a lamp nobody hesitates, unless he follows somebody (below).
A cry out of a mouth he holds shut goes 240 far and calls the watch from 450, in a street that was warned before from 900; an open one calls it from 900 and 2600 (`T.warned` in `lead.js`, `N.stifled` in `guards.js`).
What he has smelled on the way is meant to help him too: for each of the three places they begin to talk 0.6 seconds sooner (`T.smelt` in `lead.js`).

**Fair while he follows somebody.** `WW.wary.stalks(s)` is true at night with a lead, and never in the free hunt, the story or a lane: only then do these three rules hold.
1. A stranger is not sure of him at once in the light either, nor when he runs (`T.peer`: `lit`, `fast`).
   Whoever has seen him from no nearer than `sure` (170) and for no longer than `most` (5 seconds) stops, stares, says a word and hurries home (`shies` in `crowd.js`, event `shy`, `o.shied`).
   He screams only when the wolf comes nearer than `sure` after that, or when there is blood.
2. For a scream one man of the watch comes instead of two, and two instead of three in a warned street (`N.one` in `guards.js`).
   Whoever has run to fetch the watch sends one man to where he saw the wolf (`o.spied`, `WW.goSee`), not to where the wolf is now.
3. A man sent by a cry comes at a hurry and not at a run (`N.nears`).
   When he makes out the wolf from more than 260 he stops, calls and stands for 2.5 seconds before he goes for him, and does not do so again for 40 (`N.hail`, `hails`, `o.hail`, event `hail`, words in `W.hail`).
   That is the moment in which a player lets go and is gone, or hears one more sentence.

On such a night the voice in his head also knows the watch by the smell of iron (`iron` in `tempt.js`, the lines `head-iron-` in `words.js`).
When he is within 780 of the one he follows, and a man of the watch who is not after anybody is within 600 of either, it says so once.
When he then keeps back (no grab, no blow, no running) and no man of the watch is within 720 any more, it says that the iron is gone.
There are 40 seconds between two warnings, it speaks over no other line, and nothing new stands on the screen.
As long as `s.voice.iron.on` is set, he hears the steps and the mail of the watch from as far off as those of men who are after him (`steps` in `audio.js`).

## The crowd: what the next owner should know
**He stands in nobody.** As a man he pushes whoever he walks into as fast as he comes, when everybody has had his step (`meets` in `crowd.js`).
Where a wall, a table or a bench leaves them no room he is held as by a post, and after 0.35 seconds of pressing they step aside and stay there for a moment (`T.meet`, `o.leans`, `o.room`).
Two in the very same spot part to a side that is free, and whoever sits is not moved.
If somebody cannot step aside and he has no other way out, they let him through for a second (`o.past`).
By day the same holds for the men of the watch, as long as they are after nobody (called at the end of `step` in `guards.js`).
Whoever stands at his post holds him up like somebody who sits, steps aside when pressed, and goes back when he is more than 40 from his post.
By night the watch is as it was, and the wolf goes through a crowd as before.
**Seats.** A post with `room` stands in a room. One with `via` is a seat behind furniture: `via` is the free end of the bench. Whoever sits there has `o.seat = via`, and slides from there to the bench and back without being pushed by furniture. `rise` gets him up, `leave` takes him out by the door the wolf is not at, `pry` frees somebody caught among tables.
Whoever leaves a table has `o.sated` and takes no seat for 150 s.
The tavern and the village have people only while the player is near them, so the town keeps all of its own.
After the curfew about 40 people are out in the whole town, and a few more wait behind their doors, or nobody could join anybody (`CONFIG.people.night`, `dense`, `full` and the chances of `knots` in `crowd.js`). Whoever comes out while the player is near the tavern sits down there first.
**Who it is.** `become` throws the dice as before, and `cast` then looks for a real person out of `names.js`: the owner of that place, somebody of that house, of that family or of the village, else anybody of that kind who is free. Free is whoever is not dead (tonight in `s.dead`, in an earlier night in `s.before`), not brought in hurt (`s.town.hurt`), not about already and not up on a cart. `o.id`, `name`, `home`, `kin`, `kind` and `look` are that person's.
A stall, the counter of the tavern, the steps of the cross and the work before a door belong to somebody (`heirs`). If he is dead the place stays empty. A cart has a man too (`c.man`).
**Talking.** `talking` runs after everybody has moved, because `moves.js` clears `s.tip`. `mind` turns what somebody is and knows into the words of `talks.js`. Two talks a person, one more if he has lost somebody since. `attend` keeps him where he is. While `s.talk` is set `voices` is silent.
**Missing.** `missed(s)` is everybody in `s.dead` who has a name, was never found and is gone for 45 s. His people come out of their door to look for him (`looks`) and ask by name, others talk about him. `&` in a line is that name, lines with it are left out when there is none.
**The dead.** `tend(s, b)` looks twice a second at every body in the open (people and guards). Once somebody has found him (`b.since`) people gather round, one of his own people comes (sent for if nobody lives near), somebody brings a sheet (`b.sheet`, the time) and two men carry him off (`b.borne`, the id of the one in front), to the church if it is near, else in at a door further on; then his mode is `gone` and his line in `s.dead` stays. `bear` moves them: plan `shroud` and `bear`, steps `then` reach, stand, lift, carry. The body and the man behind hang on the one in front. Whatever frightens them makes them drop him, and it begins again. Eaten from (`b.eaten` over 0.2): they stand further off, the sheet comes sooner, `TORN` is said and the news is `torn`. Nobody tends a body with `stash` or one the wolf has hold of. A found one you have not seen for a minute has been fetched meanwhile.
By night the neighbours come out of the nearest door to him, two at the most, so that he does not lie alone.
Drawn in `figures.js`: `sheet` lays the cloth over the body as it fell, from his feet up, and what is flung out far shows under it; `borne` is the shape between two poles, `bearer` puts both hands of each man on them, `pall` is all of it from far off.
**What a street has seen.** `alarm` marks the street and its next pieces of the same name in `s.town.seen`, until dawn. For the first 45 or 60 seconds it is empty (`wary`). After that `T.seen` holds: fewer places and walkers, lone ones turn off elsewhere, `together` joins two who are alone or sends them to a door, `second` lets two come out of a door, and whoever is `uneasy` looks over his shoulder, says nothing to the one beside him and goes quicker.
**Memory of the night** is in `s.town`, see `fresh1`. Whoever saw him change is in `knew` and runs from the man until morning. 
**Agnes and Kester.** They are in `s.people` with `his: 1`, `job: 'agnes'` and `job: 'wat'`, `plan: 'his'`; Kester has `look: 'child'`, `kind: 'child'`, `r` 7 and `tall` 46. `hisDay` moves them and not `human`; no other part of the crowd counts them, sends them or frightens them, and they throw only the words' own dice (`luck`).
What they do is in `DAY`, `BUSY` and `HOLDS`, where they do it in `plan().his`, worked out from the hearth, the table, the bench, the doors and the well. `s.town.his` is their memory. `carry: 'horse'` is the small horse; `act: 'squat'` is low on his heels before the door.
Agnes does not hear: `faces` is whether he stands before her. From behind the hint says "Call Agnes", and nothing comes of it. She is not drawn into a talk with Kester behind her back either, and she speaks to him only when he stands before her (`up`). What she counts is in `SUMS`, and the test adds it up. She counts only what is there or in her hands.
Kester comes to him when he has been away (`T.his.away` far, `T.his.long` seconds) and Kester sees him or hears his step close by, but never further from home than `T.his.off`. `whistle {x, y, z, id}` is his tune, which breaks off before the last note.
**They are only there by day and with the man.** `his` runs before anybody moves: in the step in which he begins to change they are taken out of `s.people`, at night, for the wolf and while anybody hunts him (`p.hunted`) they do not exist, and they come back `T.his.gone` seconds later, never before his eyes and not while anybody lies dead near there, a guard too. `WW.become` is wrapped at the end of `crowd.js`, so that whoever makes him a wolf takes them away in the same moment. Nobody throws a stone at him while one of them is beside him. Whoever wants to have them in a scene with the wolf has to change this rule with the player first.
**The steward's round.** Osbert (`job: 'osbert'`) and Diggory, who carries the sticks (`job: 'sticks'`), go through the village once a day, while the player is near it. Both have `tour: 1` and `plan: 'round'`; whoever opens to them has `owes: 1` and `plan: 'owe'` and goes in again afterwards.
`steward` runs the round, `rounder` and `owes` move the three, `plan().round` is the way: every door of the village, and Tom's own last (`door: -1`), where Agnes comes to the door. `s.town.round` is all that is remembered, null by night. `homes[i]` is `{who, say, owed, things, done}`: who opens, which scene, how much. He cuts `owed + 1`.
A house that has paid (`paid` in `names.js`) owes him nothing: its door is null. Before `done` people of that house say the `duebefore` talks, after it the `dueafter` ones; only whoever stood in the door has the tag `opened`. Whoever waits for him is indoors until then, so nobody in the street says "I say the number". Within `T.round.hush` of him nobody of the village speaks aloud (`hushed`), Kester does not whistle, and whoever is asked says a line of `ROUND.hush` under his breath.
When the last door is done they walk home (`homeward`), through the gate and up the stair in Fish Street: Diggory hangs up the sticks and goes out again, Osbert sits down at his table (`up: 1`). `plan().lodge` is where, `s.town.round.home` when he can be there. Whoever loses sight of him finds him up there later (`lodges`), or, if somebody waits near the house, he comes along the street and goes up (`cameBy`). He can be talked to there: the `osbert indoors` talks. By night he is not there, that is a scene of its own.
They run from the wolf like anybody and can be hurt. If they only ran the round goes on at the same door after `T.round.back` seconds, if one of them is dead it is over for the day.
`carry: 'sticks'` and `carry: 'stick'` are drawn by `goods` in `crowd.js`.
**Signs that something is wrong.** `SIGNS` in `talks.js` has the words, `T.sign` the numbers, `s.town.sign` is what is remembered. Nobody ever says what it is, and the words `spell`, `strange` or `forget` are never used.
*The curfew bell.* An ordinary day has no clock, so `curfew` rings by itself `T.sign.bell` seconds into it: the event `bell {n: 0}`, once a day. Whoever gives the day a real evening sends the same event by day and takes that timer out; `curfew` answers any `bell` of a day. Then everybody stands still for `T.sign.breath` seconds (`stopped`), all voices break off, and a talk with him waits. Agnes and Osbert (`deafTo`) go on. If two people talk near him the bell cuts one of their sentences in half, and the other half comes afterwards.
*The fourth bowl.* `plan().bowls` is a house of the village where three live, near Tom's. She has `sets: 1` and `plan: 'bowls'`, says `SIGNS.bowls` in order, once, and `STANDS` is how many bowls lie there after each line. Asked before the fourth stands there she says a line of `SIGNS.wait`. Is one of the three dead or hurt (`mourns`), she sets nothing that day. The bench beside her door is solid (`parts`) and drawn by `show`.
*The dogs.* `cowed` sends a dog under the nearest cart when a closed carriage comes (mode `under`, `act: 'lie'`, `o.cart`). The cart stands while `c.dogs` is ahead of the time, so it is never one that holds a crossing (`c.node`): the whole quarter would wait for it.
`apart1` is everybody who has something of their own to do (Agnes and Kester, the steward's three, the woman with the bowls, Hawise): census, friends, company and voices leave them alone. Use it for whoever comes next.
**Hawise.** She washes on the bank outside the west wall by day, `wash: 1`, `job: 'hawise'`, `plan: 'wash'`. `river` brings her and takes her away, `washes` moves her, `linen` draws the place, `plan().wash` is where everything is. A shirt and a coat on the line and breeches on the bush are for Tom: with E he takes them, and `s.town.wash.shirt` is 0 from then on.
`plan().wash.wake` (`[x, y, heading]`) is where he wakes, behind the bush and out of the wind. Whoever writes the morning puts him there; she is there in the same step. Whoever carries the days on sets `s.town.wash.met`, so that she does not take him for a stranger again.
She does not run from the wolf, she stands and looks at him, and the curfew bell does not stop her. Nobody in the game says why, and she does not either.
**Open.** Room lamps do not flicker.
**Traps.**
- `WW.rnd(s)` is shared with guards, bosses, night and animals. One roll more or fewer moves everything after it, and tests of others hang on single games. Keep 5 rolls in `person` and 4 in `become`, let `s.next` count on, and use `luck(s)` for words and dice of your own for lists.
- No memory in the module for decisions: a saved game has to go on the same.
- Many tests make people by hand, without a name, home or kin. Wood folk have a name but no home and no kin, and the speaker behind a shutter (id -1) has nothing. Every read has to cope with that.
- The wood folk's `home` is a point `[x, y]` (`wood.js`, read twice in `crowd.js`), everybody else's is the number of a door.
- Numbers of doors shift whenever houses change. None of them in a test, none kept from one night to the next.
- `found` on a body is 0 or 1 (`fight.js`, `guards.js`), on a line of `s.dead` it is a time or null. `o.t` of a body is not its age.
- A person has many short fields (`o.round` is a friend on the way round the wolf, `o.low` is until when he has said enough under his breath). Look for the name before you use it for something new.
- Far away people move in jumps and without walls. Two men who carry something have to be tied to each other.
- At most 1 ms a step. Choose people twice a second in `census`, or eight at a time as in `direct`.

## The story: how a part of it is written (`story.js`)
`s.story` is null in the free night, or `{part, step, t, seen}`: the name of the part, the name of the step, the seconds in it, and what he has already done (`{goat: 1}`). Only `story.js` writes it, the part does it through the four functions below.

```js
WW.story.part('evening', {
  title: 'The last quiet evening',
  steps: ['home', 'goat', 'sum', 'horse', 'bowls', 'bell'],
  start(s) {},          // puts him and whatever is the part's own where they are at s.story.step. The part can begin at any of its steps
  step(s, inp, dt) {},  // 60 times a second, before anything else moves. inp can be changed
  done(s) {},           // true: the part is over
  hints: {},            // a line for a step, for somebody who does not find on
});
```
- `WW.story.go(s, 'goat')` goes to a step, `WW.story.next(s)` to the one after this. Every one of them is kept, so that he comes back to it when the page is opened again. From one step to the following one always use `next`: it passes over whatever is not in `steps`. `go` to a step that is not in `steps` throws, and then the game stands still. So a step can be left out: take it out of `steps`.
- `next` is false when this was the last one. End the part there and never by the name of a step, or it has no end once that step is left out: `const on = (s) => { if (!WW.story.next(s)) { WW.story.saw(s, 'end'); WW.story.film('opening'); } };` in place of every `next`, and `done: (s) => !!s.story.seen.end`.
- `WW.story.saw(s, 'goat')` notes in `seen` that he has done it, and is true the first time. It is kept with the next step: whoever leaves in the middle of a step begins that step anew. Begun from the address `seen` is empty: `start` enters what lies before its step.
- Numbers of the part's own go into an object of their own, `s.evening = {}`, made in `start`. They are not kept when the page is closed.
- May be left out, all of them. More that a part can say: `needs: ['night', 'guards', 'boss', 'tempt']`, those of the four that go on during it (the night is the clock and his hunger). Without `guards` and `boss` there are none of them in the world. `open: {mode: 'night', form: 'wolf', at: 'gate'}` is what `sim.newGame` gets, otherwise it is day and Tom stands at home as a man. `wolf: true`: he may change his shape.
- The body, the moves, the crowd and the animals go on as always, and so do talks by E.
- **The day of the crowd has a clock of its own.** The steward goes from door to door for six minutes, and the curfew bell rings by itself after 300 s. A part with an evening of its own ends both in `start`: `const R = s.town.round; if (R) { R.over = 2; for (const h of R.homes) if (h) h.done = 1; } s.town.sign.rang = -1e6;` (without `done` nobody speaks of the notch). Its own bell is `WW.sim.emit(s, 'bell', { n: 0 })` in `step`: everybody stops for 2.4 s, and Agnes goes on.
- **Agnes and Kester** come in the first step after `start`, and crowd.js moves them after the part. To keep one of them at a place set `o.i` to its number in `DAY` (Agnes: 0 hearth, 1 table, 2 well; Kester: 0 step, 1 water, 2 fire, 3 bench) with `o.there = 0; o.path = null` when it changes, and `o.t = 0` in every step while `o.there && !o.come && !s.talk`.
- `WW.story.ask(s, inp, 'Take her along')`, called in `step` for as long as E could do that: true in the step in which he presses. The press then belongs to this alone. While somebody talks to him it is false, and E goes on with the talk. Only the first `ask` of a step counts, in the words and in the press: where two things stand side by side ask for the nearest first, and stop asking for what is done.
- The screen in the story: no clock, no map, no bars, no names of places, nothing is taught. Words are `s.talk` and `WW.sim.say(s, who, text, seconds)`, as everywhere. What `ask` offers is shown only when it has been open to him for three seconds together (eight, once he has used E twice), and how to walk only at the first step, when he has not moved for six. On a phone the E button carries the first word of it at once, so begin with the verb. `hints: {goat: 'The goat stands at the neighbour’s fence.'}` is one plain line for a step in which for a minute nothing new has been `saw`n and nobody has talked. A step without a hint stays silent.
- The first part lies before the curse, so he cannot change in it. The title and the pause page lead out of it to the hunt, and it can be begun again. A later part has no such way out.
- `WW.story.film('opening')` puts up a dark picture that waits for the film of that name. For now it is the title: it stands six seconds or until a key or a click, the game stands still meanwhile, and then goes on where it was. At the end of a part call it in the same step in which `done` becomes true: what comes next is then ready behind it.
- After the last part comes the free night. The first part of `ORDER` has its button on the first page as soon as it has a `step`.
- `index.html?part=evening` begins with it, `index.html?part=evening&step=goat` at a step. In a test: `const s = WW.story.begin('evening', {seed: 7, step: 'goat', seen: {home: 1}})`, then `WW.sim.step(s, inp)`.
- Perkin's lane is no part of it and keeps `s.lane`.

## One night follows from the last (`WW.keep` in `story.js`)
`s.before[]` holds everybody he has killed in the nights before, as they stood in `s.dead`, each with the number of the `night`. The day after a night belongs to that night. `s.night.n` is the number of this night; in a day, of the night that comes.
`WW.keep.after(s)` says what goes with him: `{v, n, day, before, lost, might, growth, hunger, voice, lead, instincts, story}`. `sim.newGame(seed, WW.keep.opt(that))` begins the next night with it. `WW.keep.read(text)` reads it back and gives `{run, bad}`; whatever is damaged or of another version is `bad`, and `run` is then a new beginning. Change the shape of it, and `VERSION` in `story.js` goes up by one. `lead` came later without that: where it is missing he has heard of nobody.
- A night counts however it ends, at dawn or with his death: whoever he killed stays dead. A night he leaves in the middle does not count, only what he has lost of his son is kept at once.
- The dead of the town are missing by their number (`lostTo` in `crowd.js`), those in the wood by their face (`look`), the great ones by their name (`boss.js`). A man of the watch is replaced by another with another name, as long as there are names left.
- He goes into a night no hungrier than 55, so that he has a minute.
- `main.js` keeps it in the browser as `werwolf-kept`: at the end of every night, when he goes from night to day and back, and at every step of the story. Where nothing can be kept it lives as long as the page is open. If he has gone on in a second page, the first one goes on from there.
- The first part of the story lies before the first night: nothing of the nights goes into it or comes out of it. Every other part begins with all of it, and at its end it counts like a night or a day. If he dies in a part he goes back to the step, and only what he did in it is undone. Dawn in a part that needs the night counts like any other: `done` is asked once more, and if it is not done he stands at the same step in the next night. A part with neither `step` nor `done` is not kept.
- In the middle of the story the first page and the end page offer only to go on there, or to begin again. Begin again asks once, and the answer counts only when no button was pressed for 0.7 s before it.
- Perkin's lane takes nothing from it and adds nothing.

## The menu and the free hunt (`menu.js`)
`#title`, `#free`, `#keys` and `#prefs` (the settings, the block of the pause page) are the pages of the menu, over one picture (`#front`), and they are there until a game begins.
`main.js` starts and stops the games and `menu.js` writes the pages: `WW.menu.join(M)` gives it what it may ask and do, and `entries()` is the list on the first page, with the one first where Enter goes.
For now that is always the free hunt, and the story stands under it.
- **The free hunt** is a wolf made of any of the twelve talents (the instincts of `WW.instincts.LIST`), by night or by day.
  His body follows from them: `p.build` is how many of the four of each path he has, `[body, hunter, tom]`.
  The body gives health (`WW.maxHp`) and the weight of his blows (`p.might`, which the watch answers as well), the hunter gives every number of `CONFIG.steps` (`WW.strength`), and Tom makes him harder to see and his steps harder to hear (`WW.shade`, `CONFIG.build`).
  With none he is the wolf of the first night, with all twelve the wolf of the fourth step.
  What he eats there does not make him stronger.
- **The styles** (`STYLES` in `menu.js`) are only sets of talents to begin with: First night, Runner, Brute, Shadow, Fully grown.
  Whatever is changed afterwards makes a wolf of his own.
  The monster is the one that is more than his talents (`p.monster`, `CONFIG.monster`).
- In the story there is no `p.build`: there he grows in steps, and `p.might` alone says how strong he is.
- **The rules of a free hunt.**
  It is an ordinary night with `s.free = 1`: the great ones and the watch are there, nobody has been named to him, and he learns nothing.
  `s.free` is all the rules know of it (`eaten` in `instincts.js`, `says` and `morning` in `lead.js`).
- **Nothing of it is kept.** `keep` in `main.js` does nothing while `free` is true, and `tests/menu.test.js` compares what the browser holds before and after, through every way out.
  Only the choice itself is kept, as `werwolf-free`: `{has, day, monster}`.
- **No numbers.** The five bars show him between the first night and a wolf fully grown, and a screen reader gets the same as a part of a hundred.
- **Pressing.** Arrows and the D-pad go to the nearest button that way (`roam`), Enter, E and A press it, Escape and B go back to where he was.
  A finger gets no mark before it has touched something.
  The first tap on an instinct chooses it and shows its line.
- **Lettering** is Grenze and Grenze Gotisch from `art/fonts`, as `--text` and `--big`; the last page of a night (`#end`) has the same.
- Look at it with `SOFT=1 node tests/menu.real.js sizes|hands|fail <folder>`, and with `play` and `pages` (the pause page and the last pages) on the graphics card.

## The title (`title.js`)

Behind the menu and the loading bar runs a film of 24 s, `art/title/title.mp4`, over the still picture it begins with, `title.jpg`.
It is the game's own wolf and town, filmed in the game itself; only the size of the moon, the light, the thinner and faster clouds and the mist before him are set for it.
It is a film because the machine is busy building the town at that time, and a scene drawn behind the menu would stumble.

- The howl, the wolves far off and the wind are in the film, so that they stay with his jaws.
- Before the first press it is silent, because browsers want it so. At the first press it goes to the howl, once.
- The sound follows key M, is quieter on the pages behind the first, and dies away when a night begins. Then the film stands still.
- With "Less motion", or when the film does not come, the still picture stays.
- The film is asked for with low priority and fetched whole, so the scripts of the game come first and it goes round without a gap.
- To film it anew: `node tools/title/film.js <folder>/frames take title 0 8.5`, then 8.5 to 17 and 17 to 25.5 (`sheet title 1,7,20` gives single pictures).
  Put the recording named in `art/title/CREDITS.md` there as `wolves519592.mp3`, then `sh tools/title/join.sh <folder>`.
- What he does when stands in `tools/title/scene.js`. The last 1.5 s are faded into the first ones, so nothing may move there. HOWL and NEAR in `title.js` have to fit.
- `tests/title.real.js` tries all of it in a real browser.

## Loading (`load.js`)
The first script on the page counts what has arrived, and the bar shows only that: `PARTS` are the pieces, each with its share of the wait.
Nothing in it runs by the clock, and it never goes back.
- **The slow work comes after the menu.** `main.js` hands its steps to `WW.load.run`: the card, the town, the ways, the shapes, the lamps, the streets, each with the names of those that must be done before it.
  A step is a generator. It stops at every `yield`, and `yield -1` says that it can only wait for the browser or the card; meanwhile another goes on.
  A stretch takes 30 thousandths of a second, and 90 once he has chosen and only waits (`WW.hurry`).
- **One way to do the work.** What takes long is written as a generator (`WW.buildMeshes.steps`, `WW.makeGfx.steps`, `geo.walks`), and the plain call runs the same one to its end.
  So the tests, which load no `load.js`, get the same town as the page, with the same dice.
  Whoever adds something long there puts a `yield` into its loop, never a second version beside it.
- **Asking the card stops everything.** Whoever asks it something waits until all that was sent before is done, which was seconds.
  `G.settle()` sends a mark and waits for it in steps; ask nothing before it has come through.
  To send too much at once stops everything as well: the shapes go in lots of 4 MB, near and far counted, so that the three lots that may be on their way fit into the queue.
  To see such a stop, look at a new browser each time: one question about the card cost 0.9 s on a first visit and nothing on the second.
- **Online the scripts come in six parts**, `js/v/<hash>/part1.js` to `part6.js`: `scripts/deploy.mjs` (branch `claude/cloudflare`) joins them in the order of the page.
  n8builds.dev holds a visitor back for 10 s after 100 requests in 10 s, and with a file for every script two quick visits were too many.
  So every script stays a function of its own, called at once, and nothing in it may ask for the name of its file.
  The browser keeps the parts for good, as a new release has a new hash, and `load.js` stands in the page itself.
- **One lost file must not stop the game.**
  A part only lays itself down in `WWparts` when it arrives, and `load.js` begins the parts in their order.
  One that is lost, or comes in half, is asked for again after 0.4, 1, 2, 4 and 8 s, and the page stays; only then is the page opened anew, twice at most, and only after that does it say what is missing.
  The bodies ask again seven times.
  `scripts/lost.real.mjs` (same branch) tries it on a line that loses things: run it on `dist/` before a release that touches the loading.
- **The name of a script can keep it away.** Ad blockers go by names: EasyPrivacy holds back `/js/script.js` on workers.dev, and the game did not open because of it.
  So nothing here is called what a tracker is called, and `tests/menu.test.js` looks at every name.
- **A script that is lost is asked for again.** Over fifty files make one page, and one bad moment on the line loses one of them.
  The page then opens itself anew, twice at most (`TRIES`, counted for the tab), and says so meanwhile.
- **When something does not come** even then, the page says so in one line, with the name of a missing script, and "Load again" loads it anew: a script that is missing or cut short, a town that could not be built, a body that did not come after several tries.
  A missing picture leaves its place empty, and the townspeople without their data are drawn plainly.
  A new script goes into `index.html`, and `data-files` on the tag of `load.js` is the number of all the others (a test counts them).
- **Measured** on a quiet PC, one after the other: the menu answers after 0.1 s instead of 3.7 s, the longest pause is 0.5 s instead of 2.3 s, and whoever presses at once hunts after 5.4 s instead of 5.8 s.
  As a slow phone (12 Mbit/s, the processor four times slower): 1.1 s instead of 9.3 s, 1.8 s instead of 4.3 s, and 13.4 s instead of 18 s.
  While the PC is busy with other work all of these are two to three times as long.
- **The Black Knight's net** comes last of all, nobody waits for it, and it is not in the bar.
- **The town is still one piece.** `WW.buildWorld` in `city.js` is the longest pause that is left.
  `main.js` takes `WW.buildWorld.steps` if there is one, and the longest pause is then 0.13 s here and 0.2 s on the phone.

## The twelve instincts (`instincts.js`)
Beside the four steps of strength he learns instincts, one at a time, on the page of the morning after, and what is learnt stays.
`s.instincts` is `{has, got, shut, more}`: the ids he has, what has earned him one, what is closed (`{id, night, who, had}`), and the lead he has heard one thing more about.
It is `null` in a night that was begun without it, and it goes from night to night in `WW.keep`.
- **Asking.** A rule asks `WW.knack(s, id, withIt, without)` (`sim.js`), in the line where the thing happens. Never look into `s.instincts` yourself. The numbers are together in `CONFIG.instincts`.
- **The list** is `WW.instincts.LIST`: id, path, name and the line the page shows. The paths are `body`, `hunter` and `tom`.
- **Earned.** `earned(run)` reads it off what is kept, so an old save gets what it has done: the strength of steps two, three and four that he sees the morning with, the three great ones, and each of the three marks who has talked and is not among the dead. The last three are only for Tom's path. So at most nine of the twelve.
- **Closed.** `eaten(s, o)` is called in `fight.js` where eating costs him a piece of his son: people and the watch, at half of a body, never animals or the great ones. One of Tom's four goes, in the order of the list: first those he has not learnt, then those he has. `next(q)` says which one is next. What is closed is kept in that same step, and `join` keeps it closed when a second page is open. The pick for one that is lost does not come back.
- **Picking.** `open(q)` gives `{any, tom}`, `can(q, id)` and `pick(q, id)` do the rest and change nothing they are given. `page(q, s)` is the whole page as plain data.
- **The rules of more than one line** are in the second half of the file: `blow` (Thick hide), `calm` (Hold him back), `passes` (Quiet hands) and `hears` (Good listener).
- **New without any instinct:** the first time in a night that he comes through a shutter or a hatch it creaks, and that is a noise of 300 (`s.ajar`). Quiet hands takes it away.
- **What the Good listener hears** (`MORE`) has to be true of the walks in `marks.js`. A test compares them, so change both.
- **The page.** `learn`, `choose` and `roam` in `main.js`. While a pick is open the end page is one column with the paths on top. Arrows and the D-pad go from button to button, Enter, E and A press one, a card asks once, and a click beside the cards does nothing. Going on without picking leaves it open.
- **Pictures** are `art/instincts/<id>-s.jpg` for the cards and `body.jpg`, `hunter.jpg` and `tom.jpg` for the paths. One that is missing is left out.

## The screen while he plays (`forge.js`, `hud.js`, `pause.js`)

The rule of it: a thing is on the screen while it matters and then goes again, and no key stands there but where one key counts for a moment.

- **`forge.js`** is the drawing kit and knows nothing of the game: iron, bone and hide forged from outlines, the small signs (`WW.forge.SIGNS`), worn lines, the two typefaces.
  A page can use it without the HUD: `WW.forge.icon(sign, tone, r)` and `WW.forge.line(w, h, slash)` give pictures as data URLs, and the page has two lines ready as `--rule` and `--slash`.
- **`WW.makeLook(g)`** in `hud.js` draws.
  `ahead(what)` lists every piece a night can need and `warm()` makes one of them, so nothing is forged in the middle of a fight: all of them while a page is open, one in a picture while he plays.
  A part of the screen (bars, moon, prey, great one, name of a place) is a picture of its own and is drawn again only when what it shows has changed.
  `gift({name, line})` shows somebody giving him a scent. `hud.gift` hands it on and nothing calls it yet.
- **`WW.makeSigns()`** reads the state and says what is worth showing.
  It draws nothing, changes nothing and runs without a browser: `hear(f, s)` for every event, `step(s, dt, need, o)` once a picture.
  Which bars matter comes from `WW.makeBars()` in `view.js`.
- **When what is there.**
  Health and breath: `makeBars`.
  The moon: at the start, at every full minute, in a fight, while he hunts and from the warning on; while he hunts the map is in it.
  The stomach: it speaks once each time hunger gets worse, is then a small picture for a moment, and stays while he starves.
  An instinct: for a moment after it has worked.
  The bar over a guard: only over the one he is locked on or has just struck.
  The line over the choices: how long he can still be held, by the numbers of `moves.js`, `wary.js` and `fight.js`.
- **Keys on the screen**: the choices with somebody in his jaws, dragging somebody down, the bell, and in a lesson.
  A lesson goes when he has done it.
  A line about what helps goes for good after six seconds in all (`teach.told(what, seconds, enough)`).
- **For whoever has the page read out** the bars, the clock, the great one and the place stand in the page as words with the class `words`, which nobody sees.
- **Become a man, make it day**: at the PC on the pause page (and T and N as ever), on a phone two small signs under Pause.
- **`pause.js`**: `WW.pause.holds(s)` is the list of what holds him now, and says only what the rules know.
  A new condition is one more line there, with a sign from the kit.
  The pictures of the instincts are fetched when the page opens.
  The settings are one element, `#settings`: `WW.pause.settings(box)` puts it into another page, and opening the pause page takes it back.
- When he dies there are not quite three seconds before the page with the names, and after 1.2 of them any key goes on (`sunrise` and `skip` in `main.js`).
- The old look (`?look=old`) has the same HUD.
- The typefaces lie in `art/fonts`, and the game asks no other server for anything (`tests/hud.test.js` holds that).
  Whatever puts the game online has to take `art/` along.

## The one he follows (`lead.js`)
`s.lead` is what `ROUND.md` names, `{mark, state, t, end, warned}`, and the head of the file says what else is in it. Only `lead.js` writes it. The event `lead {mark, state, end}` comes at every change, and nothing on the screen or in the sound answers to it: nothing points the way.
- **By day.** Until he knows of somebody, whoever `hint.who` fits adds `hint.lines` to the end of a talk of his own (`s.talk`). Once the last of them is on the screen he knows it: `known`, `knows: 'all'`. If he only knows a place (`knows: 'place'`) the same words tell him the rest. His own people never say it. Without a talk by day there is no lead, and the night is an ordinary one.
- **At night** the person sets out between second 50 and 90, by a hash of the seed and the number of the night, so no dice are thrown and the night is the same until then.
- **Held and not bitten** (`p.pin`, or `p.hold` without `bit` while he carries them) they cry for help after one second. That is an ordinary `scream`: the crowd runs, and the watch comes from 900 units, further in a street that is warned, but only from 220 when they are held in a room (`muffled` in `guards.js`). What he cries when he is taken and right after it is one scream and not two: it does not make the street uneasy against himself (`uneasy`). Measured with a wolf who takes the clerk and then stands still, twelve nights each: at any moment 3 told it all, with nobody of the watch within 900 and nobody else within 420 it was 9, and with 1300 it was 11. That was the stand-in; with Ingram of `marks.js`, ten nights each, it was 4 at any moment and 7 with 900. As long as somebody of the watch is close enough to hear they hope, cry again every four seconds and say nothing. With nobody near they begin to talk by themselves after three seconds: `talks`, line by line by `sim.say`, each as long as it takes to read. Let go too early they owe the rest, and go on with it when they are held again.
- **How it ends** is looked at in every step. First of all `s.dead`: whoever is dead is `killed`, whatever killed him, and `eaten` from half on. Then `where`: gone behind a door is `away`, or `talked` if the last line has been said. Whoever has talked and dies in the same night after all is `killed`, and he knows it all the same.
- **The next day** is made by `WW.lead.keep(s)`, which `WW.keep.after` calls: `talked` leads to the next one with `knows: 'all'` and `warned: 1`; `killed` and `eaten` to the next one with `knows: 'place'`, warned only when the body was found; `away` to the same one again, `warned` one more, up to 2. Dawn or his own death while somebody is held is `away`, or `talked` if it has all been said. If he never followed them (the wolf less than 8 s within 700 units, never seen by them), nothing changes at all. After the last one it stays `over`.
- **The town answers** in the first step of the next night, by `s.lead.answer`, two things at most (`answers` in `lead.js`). `company`: `WW.marks.put` gets `warned`, and from 1 on they do not walk alone. `men`: one man of the watch stands at the door the walk ends at, two after somebody was eaten (`WW.guardDoor` in `guards.js`, no dice and no numbers used). At the door the walk begins at it is the other way round: 22 seconds into the night whoever is posted within 420 of it goes to another corner, away from the way to come, and 75 seconds after they have set out he comes back (`relief` in `lead.js`, `WW.relieve` in `guards.js`, no dice either). `lantern`: lights burn in that street from the first minute (`WW.light`), without the watch knowing of anything. `shutter`: that house is in `s.town.shut` for the whole night, and one hears the bar fall once (`shut`) when the wolf comes within 230.
  - `talked`: company and lantern. `killed` and `eaten`: company and men, if the body was found; nothing at all if it was not. `away` once: company, and from the second time on company and shutter. Somebody he has let be: whatever it was before.
- **In words.** `WW.lead.morning(s)` gives `{town, got, last}`, a line each: what is known of it, what he has got out of it, and after the third person where that leads. They stand in `WW.morning(s)` and on the page as `#endtown`, `#endgot` and `#endlast`, and are empty when he let them be. `WW.lead.says(s)` gives one or two lines for the pause page (`#known`): the first and the last line of what he was told, or what the dead one carried, and never what to do. With no lead it says that people talk by day.
- **What `marks.js` has to give.** `WW.MARKS` and `WW.marks` as `ROUND.md` has them. `hint.who` is `'any'`, or an id, a job, a kind or a name, or a list of these. `where(s)` is asked once in every step while they are out: it gives the person as they are in `s.people`, or null once they are behind their door for good. Whoever only ducks into a house because others scream comes out again: until then give the person, with another `mode` than `in`. `o.mark` belongs to `marks.js`; `lead.js` only reads `o.mark.saw`. `trade` comes with its article, and `carries.line` is read by itself on the morning page.
- `marks.js` has the clerk, the carter and the man of the cold kitchen, and the page takes them from there. A talk in which `crowd.js` lets a porter or a carter speak of him comes with `s.talk.lead`, and then nothing is added to it. While somebody's `next` is not in `WW.MARKS`, the chain ends after them. A lead that is over for that reason goes on by itself on the day the next one is there (`init`). `tests/answer.test.js` plays the answers of the town with the real clerk.
- **Whoever begins with a night** has heard of nobody. The morning page then says "You have heard of nobody yet. People talk by day.", every morning until he has heard of somebody, and the next day begins in the market instead of at home, beside somebody who tells of the clerk (`WW.lead.meet(s)`, which `main.js` calls after `sim.newGame` with `at: 'market'`). Going from night to day with N leaves him where he is, as ever.
- **After the third person it ends quietly.** On the morning after him, and only then, stands "What Alwin said leads to your own village." (`carried` instead of `said` when he died without a word). The pause page keeps the same line. `s.lead` stays `over`, nobody by day tells of anybody new, nobody sets out by night, and days and nights are ordinary ones. It is whoever has `next: null` in `WW.MARKS`: the day somebody comes after him, the line goes by itself.
- `WW.lead.goal(L)` is the house door where their way ends, with `x, y` before it in the street. The men, the lantern and the barred house all go by it, because the last place of a walk can be a yard.
- **Whole chains by script** (`tests/chain.bots.js`), from the first day to the end of the third person, at most 20 nights each. It is a scripted player and not a person: he reads no street and knows no trick, so the numbers are good for comparing and not for what a person will need. Played with the thing and the trail.
  | Player | Chains | Ended | Nights that went well |
  |---|---|---|---|
  | careful, with the thing, and he hunts by the trail | 12 | 5, after 12 to 18 nights | 25 of 212, 1 in 8.5 |
  | careful, with the thing, and he goes by the trail without hunting | 12 | 8, after 8 to 20 nights | 31 of 212, 1 in 6.8 |
  | careful, as he played before there was a thing | 5 | 2 | 10 of 80, 1 in 8 |
  | clumsy | 4 | 1 | 5 of 78, 1 in 16 |
  | kills at once (measured before there was a thing) | 6 | 6, after 4 to 11 nights | about every second one |
  - **With the three rules of "Fair while he follows somebody"**, the same players and the same seeds, the thing and the hunt by the trail:

    | Player and rules | Chains | Ended | Nights that went well |
    |---|---|---|---|
    | careful, none of the rules | 12 | 5 | 25 of 212, 12 in 100 |
    | careful, rule 1 | 12 | 9 | 31 of 165, 19 in 100 |
    | careful, rules 1 and 2 | 12 | 8 | 29 of 192, 15 in 100 |
    | careful, all three | 12 | 12, after 5 to 20 nights, half of them within 12 | 36 of 146, 25 in 100 |
    | clumsy, none of the rules | 4 | 1 | 5 of 78, 6 in 100 |
    | clumsy, all three | 4 | 3 | 11 of 55, 20 in 100 |
    | careful, all three, and he heeds the voice about the iron | 12 | 12, after 5 to 19 nights | 36 of 141, 26 in 100 |
    | clumsy, the same, but he does not heed it | 4 | 3 | 11 of 55, 20 in 100 |

    The voice changes nothing for the scripted player: it spoke in 50 of 141 nights, he waited in 43 of them for 9 seconds on average, and in 2 the person got to a door meanwhile.
    He still took hold 16 times with a man of the watch nearer than 600, and none of those nights went well.
    Of 7 of these looked at second by second, in 3 the watch was after him already or had been seconds before, in 3 the person was running from him, and in 1 the man came near in the last second.
    So the near watch is mostly what follows from being seen, and not something he could have waited out.
    The aim was 40 in 100 and it is not reached.
    What was left of the careful player's lost nights before the voice knew the iron: in 71 of 146 the watch is after him before he has them, in 39 he is driven off while he holds them.
    How near the nearest man of the watch was when he took hold went with how it ended: nearer than 600 none of 18 holds went well, further off 36 of 57.
    The points below were measured before these rules.
  - **By day** he always heard of the next one, and got the thing on 15 of 15 days within 28 to 174 seconds, only by doing what people told him.
  - **Where a chain gets stuck:** nowhere for good, every lost night leads to another one with the same person, and what somebody has said stays said. It stays longest with the carter: 11 of his 125 nights went well, 12 of 43 with the clerk, 8 of 44 with the kitchen man.
  - **What costs a careful player the night:** in 89 of 212 nights the watch finds him first, in 34 the person sees him, in 58 he has hold of them and is driven off. Most of the first kind begin with a stranger who sees him walk through the light of a lamp a long way behind the one he follows: about three tenths of the streets are brightly lit, and no way round leaves that out, only the alleys do.
  - Whether the person was warned hardly matters: 3 of 14 nights went well with somebody not warned, 5 of 50 with somebody warned once, 23 of 148 with somebody warned twice.
  - `T.heard` stays at 480: turned down to 360, 240 and 120 the same 30 nights gave 2, 4 and 3 good ones instead of 2 (measured before there was a thing).
  - The last three points are measured with the player who does not hunt.
  - Hunting has not helped the scripted player: the two lots of nights lie too close together to say that it harms him, and nothing in them says that it helps.
  - **The aim was four of five chains, and it is not reached.** Of all 24 chains with the thing 13 came to an end.
  - Twelve chains are few: the same player on two lots of six got through in 4 and in 1. Compare nights and not chains.

## Perkin's lane: what drawing and sound read
`js/lane.js` holds the rules of `LANE.md`, everything is plain data, and nothing in it draws or sounds.
`WW.lane.start(seed)` makes the game, `WW.lane.TUNE` has every number, `WW.lane.WORDS` every line.
`node tests/lane.bots.js` plays the piece with scripted players and prints what became of each.

**The man** is in `s.people` with `s.lane.man` as his id: `lane: 1`, `name: 'Perkin'`, `job: 'mender'`.
`o.act` is what he does, `o.since` since when (`s.time`), `o.k` runs 0..1 through it where it has a length (knock, listen, strike, aside, jaws) and is 0 otherwise.
`o.heading` and `o.face` are where he looks.
The acts are `mend talk knock listen walk bar strike aside flee in down crawl tap jaws sleep dead` and in the morning `yawn throat sit slap stand`.
Also `o.carry` ('lantern' or null), `o.afraid` (his heart goes faster), `o.maim`, `o.asleep`, `o.sheet` (1 in the morning: covered).

**The piece** is `s.lane`: `phase` (day bell night against morning end) and `t` seconds in it, `shutter {x, y, z}`, `lantern {x, y, z}` or null (where his lantern stands when he has let go of it), `rear` (seconds the wolf still stands up to frighten), `jaws` and `choke` (seconds in the jaws; slack from 2.5, dead at 4.5), `word {text, t}` or null (the wolf's voice, without a name), `left` (seconds since the carriage drove off, 0 before), `end` (how the night went), `shut` (his eyes are closed), `answered`, `pieces`.
`s.talk` is `{id, name, lines, i, t}`: `name` is '' while he has not given it, and for the two voices in the carriage (`id` 0), whose lines go on by themselves.

**The fight** is `s.lane.against` `{part: draw|hold|won|lost, t, k, n, need, slack, turn}`: `n` of `need` steps back, `slack` 0..1 is how near he is to losing himself.
For the wolf's body only `s.player.against` `{id, k, head, swing}` matters, and it is null outside the fight: `k` 0..1 through the step back that is on its way, `head` 0..1 how far the head is down toward the body, `swing` 0..1 through a swing of the head round to it.

**Events:** `knock {by: man|answer|tom|wolf, weak, slap}` (`answer` is the girl, from indoors), `heave {swing}`, `paw {n}`, `word`, `asleep {id}`, `heartstop {id}`, `lids {id}`, and of the old ones `bell`, `grabbed {quiet}`, `growl`, `shut`.

## The lane: what is ready for `js/lane.js`

`WW.lane.start(seed)` returns the new state, with `s.lane` set. `?lane` in the address and the button "The lane" both call it with seed 7; the button is hidden while the file is missing. While `s.lane` is set `sim.step` runs `lane`, `body`, `fight`, `moves` and then `WW.mod.lane.late(s, inp)`; night, crowd, watch, bosses and animals stand still. Changing shape and the time of day by the buttons is off.

- `s.tip` is emptied before `late`, so only what the lane sets there is shown. The first word of its text stands on the touch button.
- `s.lane.word = {text}` is written in the middle, without a name. A talk (`s.talk`) looks as it does everywhere.
- No clock, no map, no lessons, no mark for eating. `s.lane.phase === 'end'` opens the last page.
- The text of a tip starts with the word for the button: "Knock back", "Close his eyes". It may not be empty.
- Carts are solid where they stand in `s.carts`, also when the lane moves them. A new carriage needs a `key` of its own.
- From `phase === 'end'` on he takes no input. Whoever kills him is named on the last page.
- Sounds by event: `knock` (one event is the double knock; `in` is the answer from indoors, `hand` a slap with the flat hand), `paw`, `heave`, `lids`, `word`, `asleep`, `heartstop`. His heart is heard from where `s.lane.man` is, faster as his `afraid` goes from 0 to 1. A sleeper's heart goes on, so set `afraid` back to 0 with `asleep`; it stops with `heartstop`, with his `hp` or when his mode is `gone`. The street goes quiet while `s.player.against` is set, so take it away before the lane ends. His own steps and his own heart are silent then: only `paw` is heard.

## Running it
`node --test tests/*.test.js` is every rule and takes many minutes; `sh tests/safe.sh node --test tests/<name>.test.js` runs one file and ends it after 90 seconds. The people of the town have ten files, `tests/crowd*.test.js`, with what they share in `tests/crowd.sim.js`. `node tests/real.js` and `node tests/screen.real.js key|storage|sizes|pad|phone|upright` play the page with real input.
The town is built behind the menu, so a browser test waits for `WW.game`: `card.free(p)` in `tests/card.js` makes `goto` do that, and `card.hunt(p)` begins a night by the buttons.
`WIN_SCRATCH=/mnt/c/<folder> node tests/windows.js` plays it in a hidden Chrome on Windows, from WSL.
Do that after every change to `gfx.js`: Windows builds the drawing programs its own way (Direct3D), and what it cannot build turns the whole picture white.
Above all, only the fragment half of a program may read a shadow map (`tests/gfx.test.js`).
`tests/page.js` runs main.js in node with a made-up page, so a test can press real keys at 60 steps a second (see `tests/play.test.js`).
`node tests/boss.sim.js 24`, `node tests/guards.bots.js` and `node tests/wood.bots.js` measure how hard things are.
`node tests/chain.bots.js careful|clumsy|killer|all [chains] [first] [log]` plays whole chains of those he follows. One chain takes one to ten minutes, so start several side by side.

## What the player asked for
A city region to explore, not one street. On all fours by default, up on the hind legs to fight or by choice. He has weight: he takes time to get going, to stop and to turn, and round a corner flat out he slides like a dog on a smooth floor, all four paws scrabbling, until they grip. Walking and trotting never slip. Legs relate to the turn and the speed, stopping looks like a dog sitting back into it. Climb any wall, grab edges, go over roofs. No double jump: hold Space to put stamina into a high leap. Clear attacks with instructions on screen. Fight and eat guards. Buildings of many heights. Carts, crowds, life. Escape over roofs while guards with a bar over their heads search and lose you. A real wood with squirrels, owls and birds to catch in the air, as a small mini game. Change shape whenever you like from the top right. A timer to dawn, a visible hunger. Losing control over it was in here for a while and is out: it was a trap and no fun. Hunger costs him something and gives him something, and every step stays the player's own. Always third person, never from above. Scent only in the hunt, which one key switches on and off (`js/hunt.js`). A score was in here for a while and is out again: the player found it too much like an arcade.

## Taste
Greybox: plain shapes, good light. People may be eaten: little blood, nothing detailed, no children, the unclothed farmer never shown. No names or assets from other games. Words on screen short and plain.
