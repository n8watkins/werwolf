# The opening film

90 seconds, lit by one light at a time.

**Where it stands on 27 December 2026:**
- The first try, flat lamplit outlines (shots 5 and 9 on `claude/film`), is rejected. No more shots are made in it.
- The owner wants the film much more realistic and alive.
- **The transformation is only ever seen as a shadow.** Nobody sees the body change. This replaces the half face in shot 9.
- Next is one realistic test shot, the shadow, described below. The ink comic (hard black, rain, paper white, red as the only colour) is the second choice if the test does not convince.
- The story and the list of shots still stand. "The look" and "Making it" describe the rejected try and are written anew after the test.

The people and the world are in [WORLD.md](WORLD.md), its care rules apply to every outline here.

## The idea
Whoever holds the light holds the power.
First it is the family's small fire. Then the steward's lantern makes the fire look like nothing. Then they leave and take the light with them, and only the moon is left.
The change from man to wolf is never shown, only its shadow on the wall.
The wolf says two words in the whole film, and they are Tom's own: "Please, sir."

## The look
- Flat dark shapes in several layers, real proportions, smoke and dust in the light, rough edges. One warm lamp or one cold moon.
- No curls, no puppet joints, nothing cute, nothing like a fairy tale.
- Poor people and Osbert have a warm edge of light on them. The lords have none: they are like holes in the picture.
- The lords are read by a hawk on a fist, spurs, fur edges and a dragon on the carriage door. No purse, no coins, no pointed hat, no long nose, no sign of any faith.
- Never more than one hard change of light in a second.

## The shots
| # | Seconds | Picture | Words and sound |
|---|---|---|---|
| 1 | 8 | A lantern on a table edge. A worn hand pushes a hen, eggs and a small sack into the light. A gloved hand cuts a notch in the debt stick, then one more, and splits it. | Osbert, bored: "Paid. And one for the counting." A knife in wood, the crack of the stick. |
| 2 | 7 | Tom's house. The stick goes on a nail beside his father's and grandfather's. Agnes with three bowls. Wat carves a small horse. | Agnes: "It was never that many." Wat whistles and stops before the last note. |
| 3 | 5 | The lane at dusk. A bell far away. Everybody stops for one breath. Agnes goes on filling the third bowl. | One stroke. Every other sound is gone, except her ladle. |
| 4 | 6 | Hard light through the cracks of the door makes the fire look grey. Two riders, one with a hooded hawk, a closed carriage, Osbert with the lantern. | A rider, subtitle only "(in French)". A short, friendly laugh. |
| 5 | 9 | Tom kneels. The lantern swings slowly over the goat, the pot and Agnes. It stops on Wat, who holds his mother's skirt, and does not move on. | Osbert: "It's owed tonight. Something has to stand for it." Tom: "Please, sir. He's all we have." Osbert: "Then he'll do." One second of nothing. |
| 6 | 8 | Gervase does not get off his horse. He looks at the boy as one looks at a calf. Wat lets go of the skirt and walks to the carriage by himself. The camera stays with Agnes. The horse on its string falls in the mud. | Gervase: "There. You're not afraid any more." Agnes: "Wat!" The boy stops for one breath, then climbs in. |
| 7 | 8 | Tom reaches for the carriage. A ringed hand strikes him, seen as a shadow on the wall. Gervase cuts his own palm and presses it on Tom's brow. | Gervase, to his friends: "Watch this." One heartbeat starts, Tom's. |
| 8 | 5 | The carriage takes the light with it. Tom's hand finds the horse in the mud. | Wheels, further and further away. Once, small: a notch being cut. |
| 9 | 9 | Midnight. An arm sweeps three bowls off the table and the lantern rolls across the floor. On the wall, only his shadow: a man, and with every swing of the light a little less of one. See "The shadow". | Only the shadow speaks, Tom's own voice, lower and full of contempt: "Please, sir." |
| 10 | 4 | He pushes himself out into the moonlight and pulls the door shut. | Tom: "Agnes. Bar the door." The bar drops. |
| 11 | 9 | A strip of moonlight under the door with two feet in it. A knee comes down. Two hands. Something broad fills the strip. Then it is empty. Agnes takes the bread knife. The door comes in. Black. | Agnes: "Tom?" A bowl spins and lies still. |
| 12 | 6 | A shape goes over the city wall. A long lane with three lanterns. One after the other goes out. | Paws on stone, rain, a breath that breaks off for each lantern. No scream. |
| 13 | 2 | Black. The title. | Rain. |
| 14 | 4 | Eyelids open. Grey morning and real colour for the first time. A dirty hand on wet stones, the horse beside it. The last picture is taken from the game. | A high ringing, voices as if under water. |

## The shadow
Six seconds, one camera that does not move.
- A rough lime-washed wall with a crooked beam, uneven and stained. A table edge with one bowl at the side of the picture. Smoke in the air, a wet floor that gives back a little of the light.
- The lantern lies on the floor and still swings on its ring. Its light goes over the wall and away again, four times, slower each time.
- The first time the shadow is a man on his knees with bent shoulders. The second time his back is too high and his fingers are too long. The third time the jaw pushes forward and the shoulders are wide. The fourth time it is the wolf, quite still, and he turns his head toward us.
- The change happens in the dark between two swings. The shadow itself is never seen to melt or stretch like rubber.
- He does not grow. The shadow gets bigger only because he comes nearer to the lamp.
- Of himself one sees at most a dark, blurred shoulder at the edge of the picture.
- Then the flame drowns, and a strip of moonlight under the door is all that is left. This leads into shots 10 and 11.

## Making it
- Its own folder `film/` with its own `package.json`. The game itself stays without any dependency, and gets one finished film file.
- 24 pictures a second. One size 1920x1080 and one 1280x720.
- Everything in it is drawn by code in this repository. No picture, sound or font of unknown licence.
- Subtitles are data, not part of the picture. The game's page draws them, so they can be turned off and translated.
- The voices are recorded on the PC later and picked by ear. Leave their places and lengths in one list.
- Sounds that exist in `sandbox/js/audio.js` (bell, rain, hooves, wheels, wood, heartbeat) are played into a file and used again.

## First step
Only shots 5 and 9, 18 seconds, silent apart from sounds that already exist, with the subtitles shown.
The owner says yes or no to the style before anything else is made.
