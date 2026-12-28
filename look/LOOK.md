# The look: one lane at night in the rain

A preview page of its own (`index.html`), apart from the game in `../sandbox`.
Raw WebGL 2, plain JavaScript, no libraries, no build step, no downloaded files.
It opens from disk or as an uploaded page: relative paths only, no server, no outside scripts.
Everything is made by code, or by a script in `tools/` whose output is committed.

## The target in numbers

The numbers come from the owner's concept pictures, which are not in this repository.
Colours are averages of sampled areas, as they should come out on screen.
Proportions and the lens were judged by eye and are good to about a tenth.

### Colours

| What | Value |
|---|---|
| Sky, high | `#2c3d51` |
| Sky near the moon | `#748eaf`, the disc `#cedce7` to `#f1f4f6` |
| Sky and haze low down | `#364152` to `#57606a` |
| Church tower in the haze | `#2f3847` (a little darker than the sky behind it) |
| Roof, near | `#1c1c21`, wet edge `#465369` to `#748eb0` |
| Wet stone out of the light | `#171212` to `#343138` |
| Wet stone reflecting sky or moon | `#41404c`, glints `#c5d8ec` |
| Wet stone reflecting a lamp | `#e8a774`, glints `#fce1b4` |
| Timber and walls, near, unlit | `#0b0909` to `#1b1212`, lit side `#3a2b2c` to `#683b28` |
| Window, glass | `#f9c889`, core `#fdf4d9` |
| Window, the room around | `#442215` to `#634841` |
| Lantern | `#f9d494`, core `#faf9e9`, halo `#5e4f53` |
| Fur in shade | `#0d0b0c` to `#1c171c` |
| Fur in cold light | `#3a3949` to `#68666c` |
| Fur rim from a warm lamp | `#7a4936`, strongest `#d7976c` |
| Claws | `#120e0e`, lit edge `#cfaba0` |
| Cloth | `#211516`, lit `#56362f` to `#8f4c2f` |
| People far off | `#1b1a1e` to `#3c363c` |

### Brightness of the whole picture (0 to 255)

| Percentile | 1% | 10% | 50% | 90% | 99% |
|---|---|---|---|---|---|
| Concept night pictures | 3 to 6 | 8 to 13 | 31 to 35 | 78 to 105 | 158 to 212 |

`tools/shot.js` prints these five numbers for every view.
Aim for a median of 28 to 40 and a 99th percentile above 160.

### Light

- The warm lights are the key light: lanterns and windows, small, bright, low (1.2 to 2.8 m).
- The moon is the second light: cold, from ahead and a little right, 23 degrees up, so it rims his back and lays a road of shine toward the viewer.
  The disc in the sky stands a little higher and farther right than that light comes from, where the concept picture has it, clear of the church (`js/street.js`, the sky).
- The sky fills the shade, dim and blue. The wet street throws a little warm light back up.
- A thing with no lamp near it is nearly black and reads as a shape against something brighter.
- The town also carries painted light: soft warm and pale fills baked into each vertex when the street is built, for what sixteen lamps cannot reach (house fronts, the mist down the lane, the barrels).
- The tavern room is painted the same way, with lamps of its own that do not count among the sixteen.

### Haze by distance

| Distance | Share of haze |
|---|---|
| 3 m | none |
| 10 m | about 15 to 25% |
| 25 m | about 45 to 65% |
| 80 m (church) | about 90%, a flat shape one step darker than the sky |

Haze is thicker below 1.6 m.
Down the lane, from about 7 m on and up to some 5 m high, it turns into a paler mist full of light (`PAL.mist`), so that the far end is lighter than the near one and roofs stand as dark shapes, layer behind layer.
People keep their colours to about 25 m and turn into shapes only beyond that.
Each lamp has a soft ball of lit air round it about 1 m wide.

### Camera

- Vertical angle of view 46 degrees at 16:9 (about 74 degrees across, a 28 mm lens).
- The horizon sits 60% down the picture, by lens shift, so upright lines stay upright.
- The eye is low: about 1.1 m, under a man's head.
- On a wide screen he stands left of the middle and the lane runs away right of the middle. On an upright phone he is in the middle.
- On all fours, close up, he should fill 55 to 65% of the picture height. The concept pictures go up to 85%.
- An upright phone never sees less than 46 degrees across.
- On an upright screen the horizon is near the middle (55% down), not 60%, so that he is large and there is less sky.
- The opening views are set by eye against the concept picture (`HERO` in `js/main.js`): the eye stays where the town was built for it and he is stood so that he covers what he covers there.
- A side wall pulls the eye nearer, and it rises and looks down to keep him whole. A person between the eye and him, or right by the eye, is faded out.
- In Walk the eye never lags behind him (only its place beside him is smoothed) and swings round behind the way he goes; not while he only steps aside, and not for a moment after the viewer has turned it.
  From his walk (4.1 m/s) to flat out (11.5 m/s) it goes 1.3 m farther back, a little higher, and the lens widens by 11 degrees.
- Keys are read from the eye. S turns him back and keeps that course while the eye comes round, or he would circle with it.
- No wall is met hard: the lane runs from the houses behind the start (z 12.5) past the carriage into the mist (z -33), he slows to a stand at both ends, slides along the sides, and his way is bent round people and the carriage.

### The wolf

One size for ever, about 2.0 m upright. He fits through a door. He never grows.

Bulky but lean: a tall predator about eight heads high.
A true wolf's head in a mass of ruff and mane on a thick neck, very wide shoulders, long strong arms, a deep chest and a broad back that run as a clear V into a narrow waist, narrow hips and a small flat hard rump, long legs, large hands and feet.
Nothing on him is fat, round or puffed.

| Measure | Upright | On all fours |
|---|---|---|
| Tips of the ears, or the hump | 2.02 m (crown 1.94 m) | hump 1.20 m, without mane |
| Shoulder joint | 1.55 m | 0.99 m |
| Elbow | 1.22 m | 0.58 m |
| Wrist | 0.83 m | 0.19 m |
| Waist joint | 1.24 m | 0.89 m |
| Hip joint | 1.04 m | 0.80 m, the back over it 0.95 m |
| Knee (points forward) | 0.62 m | 0.53 m |
| Hock (points back) | 0.25 m | 0.24 m |
| Head joint | 1.83 m | 0.96 m |

- His outline is held by measure: `node look/tools/wolf_measure.js` reads the widths and heights off a flat picture of him upright without fur and sets them beside the aims, in parts of his height.
  No measure may be further from its aim than a tenth.
  Three limits hold always: hips no wider than 0.21, the rump no more than 0.03 behind the back line of the thigh, the crotch no more than 0.072 under the hip joint.
  He is measured with his feet side by side, since it is his form that is held, not how wide he stands.
- The aims: head 0.12 high and 0.175 from its back to the nose, shoulders over the deltoids 0.413, chest 0.27, waist 0.21, hips 0.205, thigh 0.104, knee 0.08, calf 0.088, above the hock 0.05, upper arm 0.105, forearm 0.094.
- Arm: upper 0.46 m, forearm 0.46 m, hand with claws 0.30 m.
- Leg: thigh 0.46 m, shin 0.45 m, hock to toes 0.25 m. He stands on his toes.
- Neck short and thick, thrust forward. The head hangs below the line of the hump when he is on all fours.
- Head: a long, strong, deep muzzle that is nowhere thin or pointed, with a clear stop, a straight bridge, a big wet black nose that stands a little proud of it; a low skull with heavy brows that shade the eyes; broad cheekbones; a strong lower jaw with a tuft at the chin.
  The skull is an eighth of his height; cheek ruff and mane make the mass round it about twice as wide.
- Ears: tall and pointed, standing up and a little back and out, torn at the edges, hollow, with skin and hair inside.
- Mouth: long curved fangs, small front teeth, cheek teeth, no two alike in length, lean and place, yellow-brown at the root, gums, a grooved tongue, dark lips that are drawn up in folds.
  At rest it stands a little open (0.10 rad, in a gallop up to 0.32) with the teeth showing, in a snarl to about 0.38 rad, in a roar to about 0.72 rad.
  Tongue and gums are a dark wet red; a few thin threads of spittle hang between the teeth while it stands wide open.
  The jaw turns on its joint; the skin at the corner of the mouth stretches with it.
  He is sculpted with the mouth half open (`GAPE`, 0.34 rad, the same in `tools/wolf_sculpt.js` and `js/wolf.js`).
- He has no tail.
- Eyes small, amber, set to the front, with a dark rim, a streaked iris and a pupil, the upper lid across the iris.
  They are the only thing on him that glows, and only a little: never a blank bright disc.
- His face lives by itself (`act` in `js/wolf.js`), from his own clock, so that the same moment always looks the same.
  Standing, he snarls for two or three seconds out of every eleven, with his head lowered and his lips drawn up, and roars once in 43 seconds.
  In the opening view he snarls all the time, his muzzle low.
  He blinks, each ear turns to sounds of its own and lies back when he runs or snarls, the nose works and a lip twitches.
  His head turns to where he is going.
- Every limb, the trunk and the neck are first a form with measured sections; muscles lie on it long and flat and flow into each other, with sinews between them.
  A muscle that crosses a joint is carried by both bones.
- Hands and feet large, one thick curved claw to a digit.
- He is a furred animal with some bare places.
  Bare or thin: nose, lips, rims of the eyes, inside of the ears, palms, fingers, toes, chest and belly.
  Furred: everything else, the whole face too, down to the feet.
- Face: very short dense hair from the nose back along the muzzle and up over the brow, longer on the cheeks, from where it bursts backward into the ruff; long and wild on the forehead between the ears.
  Muzzle, cheeks and jaw are a lighter grey-brown, bridge and forehead darker, darkest round the eyes, so that the face reads at night.
- Mane and ruff: long wet locks (9 to 18 cm) from the brow over neck and hump to the small of the back, nearly black, wavy, of uneven length, standing up along the ridge.
  They run together in pointed clumps with partings between, and one in ten goes its own way.
  In front the ruff runs out in a point down the breastbone.
  They make the outline.
- Limbs: a dense short coat of warm grey-brown, clearly lighter than the back and the mane, close as velvet over the swell of the muscles so that they show, and over it locks that hang in a fringe from the backs of upper arms, forearms, elbows, thighs, shins and hocks (8 to 15 cm).
  They hang wet and close; standing off they make a bear of him, or a feather boa of his leg from behind.
  Arms and legs never get less fur than this.
- Fur is dark at the root.
  Its tips take amber from the lamps and a cold edge from the sky, strongest along the mane; between the locks nothing shines.
- Bare hide is one even dark wet leather with small wet lights, never marbled or pale.
- His clothes: a pair of skin-tight dark breeches torn off above the knee, what is left of a grey wrap over them, a leather belt with an iron buckle low on the hips, a dull dark red sash wound under it, and long narrow torn strips that hang from the sash by their weight, most of them dark grey, a few red, two pale.
  The cloth lies flat on hips and rump, never stands off, puffs or domes, and on all fours the strips fall to the sides.
  On two legs every point of a strip hangs below the one before it, or a strip buckles outward over the lifted thigh.
  The breeches are the body's own surface a few millimetres out, so he is always covered.
- On all fours: the hump over the shoulders is the highest point and the back falls away to low narrow hips, the belly tucked up, elbows out, hands flat with fingers spread, hind legs folded like a sprinter's.
  From behind the shoulders are clearly wider than the hips.
- On two legs: reared up, the chest high over the hips and the neck going up out of the shoulders, so that the head shows from behind; arms hanging out from the body with the elbows turned out, feet apart and one before the other, knees bent.
  Walking on two legs he sinks 5 to 10 cm deeper into his knees, so that his feet reach the whole stride.
  Never a man standing straight, and never a stooped ape.

How he moves (`PACE` in `js/wolf.js`; `node look/tools/wolf_feet.js` measures it):

| | On all fours | Upright |
|---|---|---|
| At ease | 4.1 m/s, a loping trot, stride 2.1 m | 2.1 m/s, stride 1.5 m |
| Flat out, with Run | 11.5 m/s, a gallop, stride 4.4 m, two fifths of it in the air | 5.4 m/s, stride 2.9 m |
| To full speed | 0.5 s, in a run 0.9 s | 0.3 s, in a run 0.6 s |
| To a stand | 0.4 s, from a run 1.0 s and 5.7 m | 0.3 s, from a run 0.6 s |

- He sets off with 9.5 m/s2, up to 16 off the hind legs into a run, and turns heavily: the faster, the slower he comes round.
- In the gallop he gathers and stretches, his spine bends, and his head stays low and steady (3 cm up and down).
- A planted hand or foot does not move at all.
- Fur and cloth stream back and settle late: a spring to each bone for the locks, moved points for the strips.

### The man

The same being by day: a man of about thirty-five, 1.80 m, seven and a half heads high, strong from work and lean, tired.
He is always fully dressed, and he never grows.

- Face: long and lean, straight nose, dark brows low over dark eyes, a short full beard that thins out toward the cheek, dark wavy hair to the nape with a few locks in his forehead.
  No lock lies over his eyes or his cheek, and few over his ears.
  Skin shows through the beard at its edge and on the cheeks, no edge of hair or beard is cut with a ruler, and one hair of the beard in eight is lighter.
- Eyes: the ball is moist and lies in the shade of the upper lid, the lids are thick and carry lashes.
  They jump to a place in a twentieth of a second, the head comes after them, and he often blinks as he looks elsewhere.
- Skin: weathered, uneven, with pores, a few scratches and dirt in smears.
  Light goes a little into it, red farthest, and a little of it comes through the ears; rain makes brow, nose and cheekbones shine.
- Clothes: a coarse linen shirt with rolled sleeves, damp and darker on the shoulders, a leather vest closed with pegs, a belt with buckle and pouch, dark woollen trousers turned up at mid-calf over his boots.
  Two patches on all of it, cut by eye and sewn by hand; wet leather is dull and never shines blue like metal.
- Standing, his feet are apart, his weight is on one leg and changes now and then, and one thumb is behind the belt; he breathes, looks about, and every twelve to twenty-six seconds rubs his hands.
- His breath smokes, thin and grey, more of it after a run.
- He walks 1.75 m/s and runs 5.4 m/s, sets off with 8 m/s2 and brakes with 10.5 m/s2: the numbers of the game's man (`sandbox/js/config.js`, 40 units to a metre).
- A boot that stands does not move at all: the heel comes down first, and the foot rolls over the ball.
  A leg that gets short lifts its heel first, and only then do the hips sink: 3 to 9 cm in a walk, 10 to 15 cm in a run.
  He brakes in short quick steps, because the beat of his steps calms down more slowly than his speed.

### The people

Ordinary, tired, dignified people of London about 1247, half of them women, twenty to seventy years old, 1.56 to 1.84 m tall if all stood straight.

- Twenty-one figures for the lane.
  Women: wife, washerwoman, fishwife, old woman with a stick, maid with yoke and buckets, merchant's wife with a lantern, alewife, nun, a cloaked woman with a basket, a market woman with a pannier.
  Men: merchant, porter, carter, smith, watchman, old man with a staff, beggar, grey friar, baker, young man, traveller.
- Five more figures drink or serve in the tavern.
- Each is told from the others at 15 m by outline alone: by what he carries, how he holds himself and how long and wide his clothes are.
  At 5 m he has a face of his own, hands, a hem, shoes.
- A hood on a third of them at most.
- Colours are those of the time, worn and wet: undyed wool, russet, madder, woad, weld, moss, grey, off-white linen.
- No sign of any faith but the dress of friar and nun, no caricature, no children in the lane at night.
- Twenty-eight are out at once, from 4 to 60 m, seven of them figures that come a second time in other colours, far down the lane.
  Some stand and talk by turns, two walk arm in arm, one rests a hand on a barrel; the others walk, each with a step of his own.
- Who walks goes round everybody else, the wolf and the things in the lane, and turns round at the ends.
- Limbs stay inside the cloth by rule, not by a simulation: a hand that holds something or lies under a cloak neither swings nor speaks (`free` in `tools/folk_list.js`), a short skirt goes with the thigh, a long one with the line from hip to ankle.

### Left out, though the pictures show it

No growing, no blood on the ground, no bars or meters, no glowing hearts or red trails.

## The five things that make the look, strongest first

### 1. Wet paving that mirrors the lamps

- A real mirror: the scene is drawn a second time, upside down under the ground, into a half-size picture with mips.
- The ground reads it at its own place on the screen, pushed by the stone's lean and drawn out far up and down the picture, narrow across. Warm light in it carries far; the dull sky hardly shows.
- Each lamp also lays a streak of its own toward the viewer, narrow sideways and long along the sight line, torn by the lean of the stones.
- The paving is a baked picture, 4.6 m to a tile: uneven courses of broad worn slabs and rounded stones, some cracked. Joints stay dark lines even under the water and break the streaks.
- A film of water lies over all of it, in broad puddles and in a shallow gutter along the kerb and the left edge, with rings where drops land.
- The moon gives small cold glints, and the sky a cold sheen on the crowns of stones, in the middle of the lane only. Between the lights it is mostly dark.

### 2. Few warm lights in a blue-black night

- Linear light in half floats, one tone curve (ACES), black left black.
- Lamps fall off by the square of distance inside a fixed reach, so each makes a pool with dark between.
- Windows are both a bright surface and a lamp in the list, so their light lands on the street.
- Bloom from a mip chain round everything brighter than the tone curve's shoulder.
- Cold moon with a shadow map; warm bounce from below.

### 3. Air with depth

- A full-picture pass reads depth: haze by distance and height in the colour of the sky behind, so each row of houses is paler than the one in front.
- The same pass shuts in the light where things meet (from the depth picture, not on the low step) and softens the far distance and the very edge a little, as a lens does.
- The same pass adds the lit air round each lamp by the closed formula for light scattered along the view ray.
- Rain is very many hair-thin, faint, cool, slanting lines: drops round the camera, and thin sheets of lines at 8, 14 and 24 m drawn in the haze pass, a little brighter before lamps and windows. Never thick, orange or short dashes.
- Low steam or mist near the ground and from a chimney, a few soft sprites at most.

### 4. Crooked shapes against a lighter sky

- Nothing is straight: upper floors jetty out, walls lean a few degrees, ridges sag, eaves differ, timbers are uneven and slightly bent.
- Steep roofs with rows of wet slates whose lower edges catch the moon.
- Windows with small leaded panes, warm and uneven, with people as dark shapes behind them that move a little.
- The tavern is different: its windows are open into a real room with a table, a candle, mugs, shelves and drinkers, and its front is turned a little toward whoever comes down the lane.
- People are bodies, hands and close clothes made as distance fields, and hanging cloth that a small simulation lets fall in folds, all baked into meshes with bones (with the head at most about 11,200 triangles near, 1,950 far).
  They are drawn one by one, fine within 9 m of the eye (5.5 m on low) and coarse beyond, with a skeleton that `js/street_people.js` moves by rule: feet that do not slide, a skirt that follows the thighs, a lantern that swings.
  Far off, hats, beards and fingers get their triangles first, because one tells people by them; look at the opening view after every change of `FAR` in `tools/street_bake.js`.
  The wet stones mirror them up to 30 m from the eye.
- They share one head: one net and two pictures (fine form with the lines of age, and skin with blood, shade, beard, brow and lips), which `tools/folk_head.js` sculpts.
  Each has his own numbers that bend it long, round, heavy, thin or old, so nobody has another's face.
  It is the man's head: whoever changes his mouth, beard or hairline (`tools/man_head.js`, `tools/man_paint.js`) bakes the people again and looks at their faces too.
  The eyes are balls between lids, and the lids come down now and then.
- Hair and beards near the eye are strips with hairs drawn on them (at most 1,400 to a head), planted when the page starts; farther off they are a painted surface.
- Cloth has threads that cross, seen only from near by, and folds from one shared picture: rings round a limb, long falls on trunk and skirt.
  Folds are light on their backs and only a little darker between; wear and dirt are told by the height and the gloss of the cloth, never by clouds of colour.
- The strongest lamp shapes a person: he is lit by the four lamps that matter most where he stands (three far off, two on low), the first stronger than the rest, and near by his own head, trunk and arms, as six rounded rods, keep it off him.
  Some turn their heads to the wolf, and whoever stands between him and the eye is faded out: laid thin over the finished picture (`LOOK.folk.fade`), never broken up into dots.
- A church tower with pinnacles and a lit rose window under a large moon with a face, clouds round it.
- Near clutter at the sides frames the picture: barrels with hoops, a cart wheel, a hanging sign, a lantern on a bracket, a banner.

### 5. A heavy wolf with fur

- One skinned body mesh with smooth joints, not separate tubes, and one finer mesh for the head, whose neck reaches back into the body's.
  They are sculpted by code as detailed forms of about a million triangles, thinned to the drawn ones (at most 70,000 near with teeth and claws, 15,000 far).
- What the drawn meshes cannot hold is baked into pictures inside `js/wolf_mesh.js`: the turn of the normal, and occlusion and tone; for the head its colours and how wet it is, too, so that nose, lips, gums and lids have clean edges.
- Fur is coats of strips that turn to the viewer, each showing a clump of a small picture of hair that is made when the page starts.
  The short coat (38,000 tufts of about 2 to 3 cm) lies on the hide with all its length and hides it (rooted under it, only its light tips come through, like snow); the long one (15,000 locks, up to 20 cm) lies over it, waves, bends by its weight and trails behind the bone it grows on.
  The head has the same two for itself: 36,000 fine tufts of 1 to 3 cm and 6,500 locks for cheeks, crown, chin and nape.
  `tools/wolf_coat.js` says for each point of him how much, how long, which way and how upright, and for the head how light.
  `plant` in `js/wolf.js` roots them: some locks lead, one to a clump, and the others of the clump run to their leader's point and take its length, darkness, wave and lean to the light.
  They are lit where their vertices are, since many lie over the same pixels.
  Fewer are drawn on the lower steps, each wider.
  From afar the picture's hairs are finer than the dots, so its smaller sizes are drawn on purpose (`hairPicture`): a few strands to a clump, each at least a dot or two wide, with its own length and lightness.
  Working that out in the shader cost a third of the picture's time.
  The long locks are drawn before the short coat, so that what they cover is not shaded.
  The hide under the long locks of the head is darkened, or the skull shows between them as a pale patch.
- His own light (`keyLights` and `LIT` in `js/wolf.js`): two warm lights from the two sides of the lane, leaning toward the lamps that are there, and a warm one behind him that edges back and haunch.
  The cold sky lies on what faces up and a little toward the viewer (`cold`), so that every muscle is light above and dark below; the face takes half as much again of it and of the edges.
- He shades himself: twelve rounded rods for limbs and body, worked out in the shaders without a shadow map.
  The moon's shadow map is used as for everything else.
- Breeches, wrap, sash and belt are made on his hips when the page starts and carried by his bones.
  The 21 strips are moved on the processor, two rails of eight points each, and lie on hips and legs where these are in the way (`stepCloth`); behind, that surface follows the swelling of a drawn-up leg.
  Torn hems and frayed edges are cut in the shader.

## The buttons

- **Man** or **Wolf**: changes between the two, with a short dark moment; `#man` in the address starts with him.
  Whoever comes is seen from the opening view, so the man shows his face and stands there to his boots; only in Walk the camera stays behind.

- **Look**: he stands, the viewer goes round him (drag, wheel, pinch).
- **Walk**: keys, left thumb or gamepad drive him; Run and (for the wolf) Rise appear; the camera settles behind him.
- **Same view as my picture**: the opening view (`HERO` in `js/main.js`), one composition for a wide screen and one for an upright one.

## Quality steps

| | low (phones) | mid | high |
|---|---|---|---|
| Pixels drawn, most | 0.62 M | 1.3 M | 2.1 M |
| Stair steps smoothed by | a filter in the last pass | 4x multisampling | 4x multisampling |
| Shadow map | 1024, 1 look | 1536, 9 looks | 2048, 9 looks |
| Mirror, share of the size | 0.33 | 0.45 | 0.5 |
| Lamps per picture | 8 | 12 | 16 |
| Fur drawn, short tufts / long locks | 25% / 50% | 50% / 71% | all |
| The man's hair and beard drawn | 50% | 75% | all |
| Rain drops | 4000 | 9000 | 16000 |
| Bloom levels | 4 | 5 | 6 |
| Time per picture | 33 ms | 16 ms | 16 ms |

A touch screen starts on low, everything else on high.
If pictures take more than 1.3 times the budget for four seconds, it goes one step down and never back up.
`?q=low`, `mid` or `high` fixes the step, and the button on the page changes it.
Changing the step builds no programs again: modules read `frame.quality` every picture.

## The passes, in order

1. Shadow: everything solid, from the moon, into a depth picture.
2. Mirror: everything solid and the sky, from under the ground, half size, then mips.
3. Scene: solid things, then the sky behind them, into half floats (multisampled); last whoever fades before the eye.
4. Rain, over them.
5. Haze and lamp halos, from colour and depth.
6. Bloom.
7. Tone curve, grade, vignette, grain, to the screen.

The mirror comes before the scene, not after, because the ground reads it while it is drawn.

## The contract between the files

| File | Owns |
|---|---|
| `js/gl.js` | context, programs, meshes, render targets, baking, matrices, lost context |
| `js/light.js` | palette, moon, per-frame block, lamp picking, shadow, haze, shared noise, the shading function |
| `js/main.js` | camera, input, time, quality step, the passes |
| `js/street.js` | the world: geometry, materials, the paving, windows, the tavern room, the list of lamps, rain, sky, moon, far skyline, what one bumps into |
| `js/street_people.js` | the people of the lane and the drinkers: who stands where, how they go, their bones and shaders (`LOOK.people(town)`, called by `js/street.js`, loads before it) |
| `js/street_folk.js` | the people's shapes, the head they share and three pictures (its form, its skin, folds), written by `tools/street_bake.js`; loads before `js/street_people.js` |
| `js/wolf.js` | the wolf: body, fur, cloth, pose, movement |
| `js/man.js` | the man: skin, eyes, hair, cloth, pose, walk, breath; unpacks his numbers |
| `js/man_mesh.js` | the man's net, pictures and hairs, written by `tools/man_bake.js`; loads before `js/man.js` |
| `index.html` | canvas, buttons, script order |
| `tools/shot.js` | pictures, time per picture, brightness |
| `tools/street_shot.js` | pictures of single places in the street |
| `tools/street_match.js` | the opening view alone or beside a picture, the wolf hidden or not, from any place |
| `tools/street_bake.js` | makes `js/street_folk.js`, on up to four threads |
| `tools/folk_list.js` | who the people are: build, age, face, clothes, colours, what they carry |
| `tools/folk_body.js`, `tools/folk_cloth.js`, `tools/folk_mesh.js` | bodies, hats and hair; falling cloth and torn hems; meshing, thinning and packing |
| `tools/folk_head.js`, `tools/folk_hand.js`, `tools/folk_fold.js` | the shared head with its two pictures and how it is bent to somebody; hands and how they hold; the picture of folds |
| `tools/folk_shot.js` | pictures of the people on the processor, without the graphics card: beside the man in the lane, faces, whole figures; the time they take; nobody in anybody; a lost context |
| `tools/people_shot.js`, `tools/people_stage.html` | pictures of the people in even light and in the lane, and a check that nobody stands in anybody |
| `tools/wolf_bake.js` | makes `js/wolf_mesh.js` (needs ffmpeg); with `--head` only the head, in under a minute; with `--coat` it only lays the coat anew, in a second, for trying |
| `tools/wolf_sculpt.js` | the wolf's form: joints, muscles, trunk, neck, hands and feet; `h()` and `j()` give places on the head and on the lower jaw |
| `tools/wolf_head.js` | his head: skull, muzzle, lids, nose, lips, gums, teeth, jaw, ears; what each point is made of and which bones carry it |
| `tools/wolf_mesher.js`, `tools/wolf_detail.js`, `tools/wolf_coat.js`, `tools/wolf_bits.js` | meshing and unwrapping; fine relief; fur and hide; claws, teeth, eyes, tongue |
| `tools/wolf_clay.js` | grey clay pictures of him in any posture, without the graphics card (views `sfront`, `sside`, `sback` stand him up straight for measuring) |
| `tools/wolf_measure.js` | reads his widths and heights off such a picture and checks them against the aims |
| `tools/wolf_feet.js` | checks that planted hands and feet stay where they are, and measures strides, starts and stops |
| `tools/wolf_shot.js`, `tools/wolf_stage.html` | pictures of him alone on a stage, of his head from four sides (`hs`, `hq`, `hf`, `hb`, with `o` the mouth wide open, then `f` even light, `d` dark backdrop, `b` black outline), of his face from the side, at three quarters and from the front in one (`head` snarling, `headr` roaring, `headc` calm, with `d` before a dark backdrop), and film strips of eight pictures (`trot`, `gallop`, `start`, `stop` and others); with `--lane` in the lane instead, where `open` is the opening view and `behind`, `behind2` follow him walking; `SOFT=1` or `2` draws on the processor |
| `tools/man_bake.js` | makes `js/man_mesh.js`, on up to four threads, in about half a minute (needs ffmpeg); `--keep folder --from head` makes only the head anew |
| `tools/man_head.js`, `tools/man_hand.js`, `tools/man_body.js` | his head by measured points; forearms and hands; skeleton and the body under the clothes |
| `tools/man_cloth.js`, `tools/man_sheet.js` | what he wears, and how cloth settles |
| `tools/man_hair.js`, `tools/man_paint.js` | every hair of head, beard, brows, lashes and forearms; colour, gloss and fine relief of skin and stuffs |
| `tools/man_shape.js`, `tools/man_net.js`, `tools/man_clay.js` | distance forms and nets; thinning, rays, weights; grey clay pictures without the graphics card |
| `tools/man_shot.js`, `tools/man_stage.html` | pictures of him on a stage or, with `--lane`, in the lane, and film strips of eight (`idle`, `stroll`, `jog`, `start`, `stop`, `turn`); `--soft` draws on the processor alone, the same picture without a time |

Street, man and wolf draw only through what `gl.js` and `light.js` give them.
Neither keeps a card handle anywhere but in what `init` makes, because after a lost context `init` is called again and every old handle is dead (do not delete the old ones).

### Units

Metres, y up.
The lane runs toward -z and bends right.
The house fronts stand 3.5 m left and 3.15 m right of its middle; the kerb on the right runs about 1.9 m out near the start and closer by the tavern.
A heading `h` means forward `(sin h, 0, -cos h)`: 0 looks down the lane.

### `LOOK.street`

```
init({ G, gl })          build everything on the card
update(dt, time)
draw(pass, frame)        solid things; pass is 'shadow', 'mirror' or 'scene'
drawSky(pass, frame)     after the solid things; 'mirror' or 'scene'
drawRain(frame)          scene only; premultiplied blend is on, depth write and culling are off
lamps                    [{ x, y, z, r, g, b, radius, flicker, halo }], colour linear times strength, any number
collide(x, z, radius)    -> [x, z] inside the lane and out of people and the carriage (people are given little room: he brushes past)
around(x, z, move, reach) -> the move bent round who and what stands in it within reach metres
wall(x, z, radius)       -> the same as collide for walls alone
eye(x, z)                -> x as near as the camera may be to the sides
farEnd, nearEnd          -> the z he cannot pass at either end
ground(x, z)             -> height
center(z), halfWidth(z)
start                    { x, z, heading } where the wolf begins
door, carriage           places for the first story scene
```

The first story scene happens here: the poor lantern mender's door with a step and a shutter (left, about 5 m in), and a closed carriage at the far end.
The lane should be closed or lost in haze at both ends, since the viewer can turn round.

### `LOOK.wolf`

```
init({ G, gl })
place(x, z, heading)     put him down, at rest, pose reset (may be called before anything else moves)
update(dt, input, street)
draw(pass, frame)        'shadow', 'mirror' or 'scene'; locks in the scene and mirror passes (fewer in the mirror), the contact shadow too
drawAir(frame)           scene only, after the solid things: breath, rain breaking on his back
focus()                  -> [x, y, z] for the camera to look at, smooth
state                    { x, z, heading, speed, upright 0..1, ... }
```

`input` is `{ move: [x, z] (world axes, length 0..1), run: bool, upright: bool, camYaw }`.
The wolf stands and breathes, turns his head, walks and runs on all fours and rises on two legs when `upright` is set.

### `LOOK.man`

The same calls as `LOOK.wolf`, so that `js/main.js` can put either in the lane, and besides them:

```
ready()                  false while his pictures are still being unpacked; draw nothing before
pace                     { walk, run, runOf(speed) } for the camera
hold(phase, speed)       for pictures: a moment of his walk on the spot
inside()                 for the tools: bones, feet, eyelids, the grey view
```

- `upright` in the input means nothing to him.
- His numbers are packed as differences, byte plane by byte plane, deflated and in base64; `js/man.js` unpacks them by itself, without waiting for the browser.
- What a point is made of is in `aPos.w`: 0 skin, 1 linen, 2 wool, 3 leather, 4 iron, 5 wood, 6 eyes.
- Bones are two four-part numbers each (a turn and a shift), so that a bent elbow or a turned wrist keeps its thickness.
- His own two side lights and a rim follow the camera and take the colour of the lamps that are near, so that his face can be read anywhere in the lane.
- Hair is drawn last of him, both sides, on mid and high first what is solid of it, through the samples, then its fine ends laid over that, and cut hard on low.
  A hair is never thinner than a pixel, only fainter; the hairs of the forearms are drawn on mid and high only, from less than 4.5 m.
- His hair is drawn in instances: what one gives `mesh.draw()` is the number of copies, and a first part is chosen with `mesh.count`.
  The other way round asks the card for billions of points and hangs the driver.

`cam.zoom` in `js/main.js` is a longer lens for portraits: a face taken from 0.5 m is bent out of shape, so the tools take it from 1.6 m.

### `frame`

`{ G, gl, quality, time, dt, camera: { eye, yaw, pitch, view, proj, viewProj } }`.

### Shaders

- `G.program(name, vs, fs, defines)` adds `#version` and precision.
- Start every program that needs the frame with `LOOK.light.FRAME`. Then `NOISE`, then `SURFACE` (fragment only), in that order.
- Place vertices with `uViewProj`. In the shadow pass it is the moon's matrix, so one vertex program serves all passes.
- Shadow pass: use a depth-only program (`LOOK.light.DEPTH_FS`). Never a program that reads `uShadow` while drawing into it.
- No vertex program may read a shadow map: Windows cannot build it and the screen turns white.
- First line of every solid fragment: `clipMirror(P)`.
- The ground is not drawn into the mirror (`clipMirror` drops everything below 12 mm) and only the ground reads the mirror picture (`uReflect`, `GROUND_FS` in `js/street.js`), only when `uMoonDir.w < .5`.
- Solid things return linear light with no haze: `shade(Surf)` does moon, shadow, sky, lamps and rim, and adds haze by itself in the mirror only.
- For fur or anything with its own highlight, use `lampAt(i, P, L)`, `lampCount()`, `moonShadow(P, N)` and `uMoonDir`, `uMoonCol`, `uSkyAmb`, `uGndAmb`.
- Glowing things write values above 1 (a lantern about 5 to 9): bloom does the rest.
- Texture units: 0 shadow, 1 mirror, 2 noise (`uShadow`, `uReflect`, `uNoise`, set for you). Use 3 to 6 for your own. 7 is for making textures.
- A vertex attribute of bytes or shorts has four components: three are not a format cards under Windows read, and the driver then rewrites the whole mesh on every picture (it cost 90 ms a picture here).
- Culling is on (back faces, counter-clockwise front, flipped for you in the mirror). Turn it on again if you turn it off. Leave blend and depth state as you found them.

## What is taken from the game

- `sandbox/js/gfx.js`: the matrix functions, the way programs are built, rings where drops land, the rule about shadow maps. Its forward lamps, corner map and baked surface pictures suit a whole town from above, not one lane up close, so they are not used.
- `sandbox/js/mood.js`: nothing; it blends light over a whole day, and here it is always the same night.
- `sandbox/js/wolf.js` and `beast.js`: the ideas of paws that stay where they are put, a stride measured in distance, two-bone limbs with a pole, and poses followed on springs. The code is tied to the game's rules and units (40 to a metre), so the preview's wolf has its own skeleton in metres.

## Trying it

```
node look/tools/shot.js <folder> [hero,two,side,run,near,far,phone,phone-low,close]
```

It needs Playwright on `NODE_PATH`, and draws on the graphics card through Xvfb.
Run it under the machine's limits, as the game's browser tests are run.
It has been tried only in Chromium on a fast desktop card.
Times on a middling laptop or phone, and drawing through Direct3D on Windows, are not yet measured.
