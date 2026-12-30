# Werewolf: product requirements

Version 0.5, 28 December 2026.

This page says what the game is, what stands today and what is still to come.
For story, people and tone [WORLD.md](WORLD.md) counts, and it wins wherever this page says something else.
The short version is [PRD-SUMMARY.md](PRD-SUMMARY.md).
The story and the rules of play are told in [CREATIVE-OUTLINE.md](CREATIVE-OUTLINE.md) and [GAMEPLAY.md](GAMEPLAY.md).

The game is in the folder `sandbox/`.
New work is joined on the branch `claude/feel` first and comes to `main` from there.
`sandbox/BUILD.md` says how the game is built, and `sandbox/ROUND.md` says who builds what right now.

## How to read the status

- **Built** means that it is in the game on `claude/feel` and can be tried there.
- **Being built** means that it is on the list of work in `sandbox/ROUND.md`, or finished on another branch and not joined yet.
  Being on that list does not mean that the work on it has begun.
- **Planned** means that it is decided or wanted, and that there is no code for it in the game.
- **Not right yet** means that it is in the game and does not agree with [WORLD.md](WORLD.md).

The status was read on 28 December 2026, from `claude/feel` at commit `a32f0ff`, and from `claude/film` and `claude/look` as they stood that day.

## The game in short

A poor man is made into a wolf by lords who drink blood, and goes into London to find his stolen son before he forgets the boy's name.

- It is a dark, grounded game in the third person, for one player.
- It is set in the 1200s, in a walled quarter of London, a poor village on the west road and a wood.
- The player is Tom Attwood, a poor farmer, as a man and as a wolf.
- It runs in the browser, with no account and nothing to install.

## What the demo must prove

1. A player who can eat anybody holds back from somebody.
2. Hunger pulls one way, and what the player wants pulls the other way.
3. What he does stays done: whoever he kills stays dead, is found, and is missed by name.
4. The player begins to suspect who is behind it, from what people say and what is left behind, and before anybody explains it.
   At the end he sees for certain that the lords are vampires, and nobody says the word.

There is no score and no meter for fear.
A score was in the game for a while and was taken out, because it felt like an arcade game.

## One night

The owner decided on 28 December 2026 how a night plays, and everything else serves it.

1. By day, as Tom, he finds a lead: a name, a door or a cart.
2. At night he follows that one person as the wolf, through a town that is too dangerous to fight.
3. He chooses: he scares them into talking, he kills them, or he eats them.
4. He gets away before dawn, and in the morning the town answers, which gives the next lead.

No choice is a dead end, but each costs something else and tells him something else.
Nothing points the way: no arrow, no mark on the map, no counter.
Whoever ignores the lead has an ordinary night, and the lead is there again the next day.

The first three people are the clerk who wrote "five", the carter of the closed carriage, and the man from the cold kitchen.
Each of them is a person with a name, and never a child or one of the lords.

- **Built:** The night around it: a town that is dangerous, ways over roofs and through rooms, the hunt, and nights that follow from each other.
- **Being built:** The lead, the three people, being scared into talking, and the answer of the town, by `sandbox/ROUND.md`.

## Where it stands

| Part | Built | Being built | Planned |
|---|---|---|---|
| The town, the village, the wood | yes, with the washing place, the tanners' yards, his home for the evening and the neighbour's door | the new look, way-finding up the stairs for the people of the town, trees to hide in, deep water, rooms for the three people | children's house |
| One night, one person | the night around it | the lead, the three people, scared into talking, the answer of the town | |
| Moving, climbing, fighting | yes, with the watch in the village and in rooms | diving, hiding in the crowns of trees, holding somebody without biting | |
| Killing and eating | meals in pulls, bodies stay, what eating a person costs | the fight with himself to be seen on the screen | the fight over every body, eating a vampire |
| Hunger and the hunt | hunger, starving, hearts and scent and blood by a key | the scent of the one he follows | seeing and hearing things |
| The dead and the missing | yes, from night to night | | |
| People and talks | names, homes, kin, 264 talks, Agnes, Kester, Osbert, Hawise | the clerk | the crier |
| The lords | the Black Knight as an opponent, lines in talks, signs of the spell | | the end that shows what they are, the letter, and after the demo the Quarter Table in person |
| Perkin's lane | rules, words, sound | the movements of Perkin and of the wolf held back, to be seen on the screen | |
| The story from start to end | part 1 of the demo, the last quiet evening, as a scene | | parts 2 to 5 as scenes |
| The opening film, paused | | all its shots, first in ink and then realistic; one test shot is finished in both, not part of the game | |
| Voices | the wolf's words as text | spoken voices, which the owner has picked | |

## The demo, part by part

The story is in [WORLD.md](WORLD.md).
The demo ends with part 5.
How long it may take is open, and stands with the questions at the end of this page.
The first of the five parts can be played as a scene, and the other four cannot yet.

| Part | Already there | Being built | Still missing |
|---|---|---|---|
| 1. The last quiet evening | the evening as a scene, his home and the village, Agnes and Kester, the steward's round | its light and its fire, the film (paused) | |
| 2. What you did | his home, the tanners' yards as a place | | waking there, the watch and the clerk, the walk home, the death of Agnes |
| 3. Rage, and a trail | the change of shape, by a key | | the change out of rage, the burial, the notches under the table |
| 4. Among them | market, tavern, talks, the steward's room, the cold kitchen, Osbert, Hawise, signs of the spell, the Huntsman as an opponent | | the Huntsman as a person, the scenes |
| 5. In front of the door | the Black Knight as an opponent, the neighbour's door as a place | | the neighbour's child, the sight of what the Black Knight is, the letter, one glimpse of Kester, the end of the demo |

Perkin's lane is a piece of its own: one man, one night, one morning.
It is the first scene that has to hurt, and it can be started from the first page of the game.
Everything about it is in `sandbox/LANE.md`.

## Rules and requirements

### One man, one size

He keeps one size and fits through every door.
Strength shows in his shoulders, fur, scars and eyes, never in his height.

- **Built:** The wolf is 2 m tall upright and 1.15 m on all fours, at any strength.
- **Built:** There are four steps of strength, with more health, more speed, higher leaps and longer breath.
- **Built:** The first night is the weakest.
  He earns his strength, what he wins in a night is his at dawn, and a night that kills him takes it back.
- **Being built:** Strength that can be seen on his body.
  Today the four steps are only in the rules, and he looks the same at each of them.

### Moving

- **Built:** He goes on all fours, and gets up on his hind legs to fight or by choice.
- **Built:** He has weight: he needs time to get going, to stop and to turn, and flat out round a corner he slides until his paws grip.
- **Built:** He climbs houses from hold to hold and trees with his claws, pulls himself over edges, leaps from roof to roof and hides.
- **Built:** A held jump becomes a high leap and costs breath.
- **Built:** In the air his legs do what an animal's legs do: he pushes off with the hind legs, reaches for the place he will land on, and comes down on one front paw and then the other.
- **Being built:** Swimming under water, lying hidden in the crown of a tree, and ways into a house through shutters and hatches.
- **Built:** A deep fall hurts, the wolf from about 13 m and the man from about 4 m, but a fall alone never kills him.

### Fighting

Killing is hard, and it costs.
He can be killed like any strong animal.
There is no cure.

- **Built:** For the weakest wolf one man of the watch who sees him coming is a real fight, two are dangerous and three are a reason to run.
  Unseen, from behind or from above, one man still goes down in one move.
- **Built:** The watch looks for him, loses him, calls for help and rings the bell.
  Nobody appears out of nowhere, and a man who dies is not replaced that night.
- **Built:** Few guards and good ones: 14 at nightfall and 20 later, with two of them in the village, and streets that are nearly empty after the curfew.
- **Built:** There are three great opponents: the Black Knight at the keep, a bear in the pit and the Huntsman in the wood.
- **Built:** The watch walks the village as well, where two men have the night.
  Those who search look into rooms, and they come up the stair to a room upstairs.
- **Being built:** The same stairs for the people of the town, who do not use them yet.
- **Planned:** The Black Knight and the Huntsman as people of the story.

### Killing and eating

Killing and eating are two acts.
After a kill the wolf's head goes down by itself, and Tom can hold him back.
Eating a person fills and heals him for a night, and takes a piece of Kester, his son, out of his memory.
It gives no lasting strength.

- **Built:** Eating a person fills and heals him for that night and gives no lasting strength.
  Animals and the great opponents still make him stronger.
- **Built:** Whoever he has eaten half of or more takes a piece of Kester, once for each body, and it stays with him from night to night.
  The morning page says in one plain line what he no longer knows of the boy: the tune, the colour of his eyes, his laugh, how old he is, and last his name.
- **Built:** A meal goes in pulls, and the player can stop after any of them.
  Only in Perkin's lane, when he has lost the fight over the body, he cannot stop the first three.
- **Built:** The body stays where it is, can be dragged and hidden, and shows afterwards as a shape under torn cloth.
- **Built:** The wood has deer, boar, hares, squirrels, owls and other birds, and he can catch a bird in the air with a leap.
- **Built, only in Perkin's lane:** The head that goes down by itself, and the fight to hold it back, in rules, words and sound.
- **Being built:** The same fight to be seen on the screen.
  Today one does not see his head go down.
- **Planned:** The fight with himself over every body, not only over Perkin's.
- **Planned:** Eating a vampire gives one power and one memory.

### Hunger and madness

Hunger never takes the reins from him.
Whether he eats, and whom, is the player's own doing every time.
Hunger is a price and a power instead.
The madness is both: he forgets his son, and now and then he sees or hears something that is not there.

- **Built:** Hunger rises all night, and faster the stronger he is.
  Whoever eats nothing starves after about four and a half of the seven minutes.
- **Built:** Fed, his wounds close by themselves.
  Starving, they stay open, his breath comes back at half the speed, and after a minute his health sinks to a third, but hunger alone never kills him.
- **Built:** Starving, he also strikes harder and hears hearts farthest.
- **Built:** Left alone, his head turns to the nearest beating heart by itself.
  Only his head.
- **Not known yet:** Whether eating people is worth it over a whole night.
  Tests with scripted players could not settle it.
- **Planned:** Things he sees and hears that are not there.

### The hunt

With a key the wolf listens: the street goes dark, and what lives stands out of it.

- **Built:** He sees hearts through walls, the scent somebody has left, and blood on the ground, and on a fresh trail of blood he runs faster.
- **Built:** Somebody he has only clawed may keep his feet, bleed, and be followed.
- **Built:** It costs him sight while it lasts, and it is never on for a man.
- **Being built:** The scent of the one person he follows, from something he held in his hand by day.

### The wolf's voice

The wolf is Tom's own voice, lower and closer, and no second name ever stands beside his words.
He speaks at most once in about five minutes, and while he starves about every 45 seconds.
He uses at most ten words and is never funny.
He is silent near Agnes and near children.
He never lies about what he hears or smells, only about what it means.

- **Built:** His words as text on the screen, in Perkin's lane and in the free night, by what is happening.
  Outside the lane he speaks only at night and as the wolf, at most once in five minutes unless he starves, and not near Agnes or a child.
- **Built:** In the free night, the way from "you" to "we" and in the end to "I", by how much of Kester is gone.
- **Not right yet:** In the fight over Perkin's body he speaks several times within a few seconds, and he already says "we".
  Fewer words there are on the list of work.
- **Being built:** The sound of the voice.
  The owner has picked it.

### The dead, the missing and what a street has seen

Whoever he kills stays dead, lies where he fell, is found, and is missed.

- **Built:** Everybody in the town has a name, and no name comes twice in one night.
  Most people also have a home and a family.
- **Built:** Somebody finds a body, people gather, a sheet is laid over it, and two men carry it off.
- **Built:** Whoever was hidden well is missing and not murdered, and his people ask for him by name.
- **Built:** A street that has seen an attack stays warned until dawn, with more light, fewer people and people in pairs.
- **Built:** The morning page names who was found dead, who is only missing, and who saw him and lives, and what he no longer knows of Kester.
- **Built:** A next day and a next night that follow from the last one.
  Whoever he has killed stays dead, and people speak of them the day after and later.
- **Being built:** The answer of the town to what became of the one he followed: company for the next one, a man at a door, a lantern, a barred shutter.
- **Planned:** Suspicion against Tom himself, kept apart from fear of the beast.
  Today whoever saw him change runs from the man until morning.

### People and talks

People speak plainly and briefly, and nobody is funny.

- **Built:** As a man he can talk to people by day and by night, in the street and in the tavern.
  There are 264 short talks, chosen by trade, place, hour and what has happened.
- **Built:** Whoever is afraid does not want to talk.
- **Built:** No man of the watch carries a name of the story.
- **Built:** Agnes and Kester, by day, in his home and before its door, with 48 talks.
  She is half deaf and counts, and he carries water, sits with his horse and whistles.
- **Built:** Osbert on his round through the village by day, with the man who carries the sticks, last of all to Tom's door.
- **Built:** Hawise washing by the river, by day.
  She comes to tell him that the clothes on her line are for him, and he can take them.
  He does not wake there yet, and taking them changes nothing on him.

### The lords and their spell

Who they are, what they can do and in what order the player finds out is in [WORLD.md](WORLD.md).
The end of the demo shows for certain that the lords are vampires, and nobody says the word.
It is shown with what is already true of them: the wolf hears no heart in the Black Knight, and when the last blood is used up the years come over him in front of Tom.
How exactly is decided with that scene.
How many they are, and that the children are eaten, is not said outright in the demo.

| Step of finding out | Status |
|---|---|
| 1. The clerk who writes five | Being built, as the first person he follows |
| 2. The notches under Tom's own table | Planned |
| 3. Three mouths with one sentence, and the carter's wax | Built, in the talks |
| 4. Two voices in a closed carriage, and not one heart | The two voices are built, in Perkin's lane; nothing there yet says that no heart is heard |
| 5. The cold kitchen | Built as a room with barrels and belt, and in the talks |
| 6. What the Black Knight is, seen and not said, then his letter, where the demo ends | Planned; today only the rules know that he has no heart |
| 7. What Gervase says | Planned, after the demo |
| 8. The children's house and the roll | Planned, after the demo |

- **Built:** The street that stops for one breath at the curfew bell, the four bowls for three people, and the dogs that crawl under carts when a closed carriage passes.
  The bell and the bowls are there by day only, and the dogs only while Tom is a man.
- **Built, only in Perkin's lane:** A man who is himself for a moment when he is called by his name.
- **Built:** Whoever drives a closed carriage is a plain carter, with no tall hat and no beard.
- **Planned:** The look that hypnotises, and the wolf who hears every heart in a street and none in them.
- **Planned, after the demo:** The Quarter Table in person.

### The debt

Debt is cut into a stick that is split in two, and the steward cuts one notch more than is owed.

- **Built:** The lord's halves of the sticks hang in the steward's room, and people speak of the stick, the extra notch and the blue hoods that the crier tells honest houses to wear.
- **Built:** Osbert goes from door to door by day, cuts one notch more, and what the crier says has to be bought is in his store, on the stick.
- **Planned:** The crier himself, the court, and fines on the whole village or the whole street.

### Children

No child is ever shown hurt or dead.
No child is in the street at night, and no child can be hit, seized, dragged or frightened by the wolf.

- **Built:** Kester is the one child to be seen, by day, with a child's body of real proportions.
  Perkin's girl is only heard, knocking from indoors.
- **Built:** A test tries everything that must not happen.
- **Built, in the talks:** People speak of small shoes, of small beds and of height marks that stop.
- **Planned:** The same things to be seen and found.

### Night, day and waking

- **Built:** A night takes seven minutes, from ten in the evening to five in the morning, with a bell for the last hour.
- **Built:** Most nights are wet, with an hour of storm, and the others have an hour of fog.
- **Built:** The day has no clock.
- **Built:** The player can change shape, and switch between day and night, at any time, except in Perkin's lane and in a part of the story.
  That is for trying things out, and the story will need a rule of its own.
- **Built:** Dawn ends the night with a few seconds of morning and the page with the names.
- **Planned:** He wakes as a man in the place where the night left him.
  Only the first morning is fixed: behind the rubbish at the tanners' yards.
- **Planned:** Clothes that stay torn, and a human way home from every place where he can wake.
  Only the clothes that Hawise leaves out are there.
  The unclothed man is never shown, and nobody makes a joke of it.

## Care
A hidden group that lends money, drinks blood and takes children is also an old lie told against Jews, in England and in these very years.
Ours are vampires and nothing else, and the game says so without any doubt.
- Everybody at the Quarter Table is a landowning lord or lady with a title, fields, a mill and a court.
- Debt is owed to the manor only: rent, fines, the mill, goods from the steward's store. Never to a moneylender. No chest of bonds.
- No altar, no chant, no magic sign, no feast on a holy day.
- No faith, people or foreign land is ever named or hinted at as the culprit, by anybody we are meant to believe.
- No caricature: watch noses, beards, hats and purses in shadows and outlines.

## Places

| Place | Status |
|---|---|
| The village on the west road, with his home and the tavern | Built, both can be entered |
| The lord's mill, the west gate, the wood, the market, the bear pit | Built |
| The church with its bell, the city hall | Built, from outside |
| Lord Warin's keep | Built, from outside, today the Black Knight's ground |
| The steward's house | Built, with his upper room and the cold kitchen |
| Lantern Alley | Built |
| The tanners' yards | Built as a place, planned as a scene |
| The washing place by the river | Built, by day, with Hawise |
| The neighbour's door in the village | Built as a place, planned as a scene |
| Rooms for the clerk, the carter and the man from the cold kitchen | Being built |
| Lord Warin's hall with a fire in every room | Planned, after the demo |
| The children's house | Planned, after the demo |

## Look, sound and film

- **Built:** The wolf and Tom with real proportions, fur, hair and cloth.
- **Built:** The town and its people in plain shapes, with good light, rain, wet ground and fog, by day, by night and in rooms.
- **Being built:** The new look: dark, wet and lit by windows.
  The owner approved the direction on 27 December 2026.
  The wolf and Tom are in the game, and one street of the town stands in a preview on `claude/look`.
  The town follows street by street.
- **Built:** All sound is made by the code while the game runs.
- **Paused by the owner on 28 December 2026:** The opening film, in both styles: first all of it in ink, then realistic.
  A first version of all of it in ink is on `claude/film`, with a list of what has to be repaired, and one test shot, "The shadow", is there in both.
  The change from man to wolf is only ever seen as a shadow in the film.

The story of the film and its shots are in `docs/FILM.md`.

## Controls and access

- **Built:** Keyboard and mouse, gamepad, and fingers on a phone.
- **Built:** The game shows what to press when it is needed, and the keys for playing are on one page.
- **Built:** Look speed, field of view, map, sound off, less motion, and two ways of climbing.
- **Built:** Every word that is spoken is on the screen.
- **Planned:** A game that can be played and understood with the sound off, as version 0.3 asked.
  Today Perkin's heart and the knocks from indoors can only be heard.
- **Built:** The first page says that the player kills people and that there is a little blood.
- **Built:** The game stops when its window is left.
- **Built:** The game is always seen from behind him, never through his eyes and never from above.
- **Planned:** A howl and a blood rush.
  Their keys F and R are read already, but nothing happens yet.

| Doing | Key |
|---|---|
| Walk, look | W A S D, mouse |
| Sprint, jump or high leap | Shift, Space tapped or held |
| Claw or charge, bite | left button clicked or held, right button |
| Eat, drag, talk, use | E |
| Hop aside, creep, stand up | Q, C, X |
| The hunt | G |
| Change shape, day or night | T, N |
| Pause, all the keys | Esc, H |

## Technical requirements

- **Built:** Plain JavaScript and WebGL 2, with no engine, no library, no build step and no downloaded files.
- **Built:** The rules run at a fixed 60 steps a second, apart from the drawing, and can be tested without a browser.
- **Built:** The whole page is about 8.2 MB, or about 5.4 MB packed.
  Three quarters of it are the bodies of the wolf and of Tom.
- **Built:** The sharpness of the picture falls by itself when the machine is slow, and the rules never change with it.
- **Built:** There is a plain message when WebGL 2 is missing, and the picture is built again when the browser loses it.
- **Built:** The fixed world stays under 555,000 triangles and takes less than 40 MB of graphics memory.
- **Built:** A saved game, kept in the browser by itself: at the end of every night, when he goes from night to day and back, and at every step of the story.
  It keeps the dead, his strength, his hunger, what he has forgotten of Kester and where he is in the story.

**Targets from version 0.3 that still stand:** 60 pictures a second on a laptop with integrated graphics, and 30 on a midrange phone.
95 of 100 pictures should take less than 20 ms on the laptop and less than 40 ms on the phone, also after 15 minutes of play.
The player should be able to walk within 8 seconds of opening the page.
The game should run in current Chrome and Firefox on a computer, in Safari on a Mac and an iPhone, and in Chrome on Android.
`sandbox/BUILD.md` and `sandbox/ROUND.md` hold no measurement against these targets, so they are open.

### Numbers as they stand

These are the values in the game on 28 December 2026, and all of them may still move.
Most of them are kept in `sandbox/js/config.js`.
The pulls of a meal are in `sandbox/js/fight.js`.
These files win over this table.

| What | Value |
|---|---|
| Man: walk, run | 1.75 and 5.4 m a second |
| Wolf: trot | 4.1 m a second |
| Wolf: sprint at the four steps of strength | 8, 9, 10 and 11 m a second |
| Wolf: highest leap at the four steps | 3.0, 4.3, 5.6 and 6.8 m |
| A guard: run | 6.6 m a second |
| Guards at nightfall, later | 14 and 20, two of them in the village |
| Wolf: health at the four steps of strength | 100, 130, 165, 215 |
| Man: health | 60 |
| Hunger at nightfall, starving | 32 and 100 |
| A meal: person, guard, great opponent | 45, 55, 100 less hunger |
| A meal: cow or deer, boar | 40, 45 less hunger |
| Pulls in a meal: person, great opponent, deer or cow, hare | 8, 10, 6, 2 |
| One pull | 1.1 seconds |

## What has to be true before the demo is released

1. The five parts can be played one after another, from the last quiet evening to the end in front of the door.
2. Outside the scenes that the story fixes, the player is never forced to kill or to eat a person.
3. Eating a person gives no lasting strength, and what it costs is seen and heard.
4. A test tries to hit, seize, drag and frighten a child, and nothing of it is possible.
5. Every line, outline and shadow has been read against the section "Care" by a person.
6. The end of the demo shows for certain that the lords are vampires, and nobody says the word.
   How many they are, and that the children are eaten, is not said outright.
7. The wolf and the man get in and out of every room, and no place holds them fast.
8. Steps, talks and fights work with keys, gamepad and fingers alike, and the game can be understood with the sound off.
9. The game goes on after a loss of the picture, a change of window and a turned phone.
10. The targets for speed have been measured on real machines and phones.
11. Five people who have never seen it play it without help, and at least four of them reach the end.

They are asked afterwards and never during the game: whom they did not want to eat, whom they missed, and whom they think is behind it.

## The order from here

1. Build one whole night with one person to follow, the clerk, and then the other two, by `sandbox/ROUND.md`.
2. Bring the new look into one street of the game, and then into the others.
3. Put the voices into the game: the watch first, then the wolf.
4. Build the other four parts of the demo as scenes.
5. Test with new players, and measure on real machines and phones.
6. Go on with the opening film when the owner says so.

Points 1 to 3 are being built.
Points 4 and 5 are planned, and nobody has been given them yet, though the places for parts 2 and 5 are built.

## Not in the demo

- The Quarter Table in person, what Gervase says, the children's house, the roll, and Lord Warin and the chair he offers.
- Several players at once.
- Trails of scent in the air, which the owner has put off.
- Looking through the wolf's eyes.
- A giant form and houses that break.
- Farming as a game of its own.

## What changed since version 0.3

The old texts of this page, PRD-SUMMARY.md, GAMEPLAY.md and CREATIVE-OUTLINE.md are in the Git history of these four files.
The two Google Docs that this page and the outline were copied from are no longer the source.

| Version 0.3 | Now |
|---|---|
| A farmer who has hidden his condition from his family for years | Tom is made a wolf on the last quiet evening, and his son is taken |
| Feeding makes the wolf bigger | One size, and eating a person costs him a piece of Kester |
| A change at dusk that takes 12 seconds, can be steered, and can be held back for up to 8 more | A change in about a second, at the press of a key, and still open for the story |
| A finger in the vomit after a human meal | Dropped, because the eating itself is never shown in detail |
| Clothes within reach as a running joke | Hawise leaves clothes out for him, and it is no joke |
| A bread seller as the known victim | Perkin, who mends lanterns |
| Bounty hunters hired at taverns by the poor | The Huntsman, a cursed man who hunts his own kind for the lords |
| One street with five fronts | A walled quarter, a village and a wood, all built |
| Trails of scent and short hunts in the first person | Put off, and always the third person |
| At night people are only eyes, breath and a beating shape, and their speech is muffled | Not in the game, where he sees and hears people as they are |
| Models made in another program and loaded as files | Everything is made by the code |
| A comparison of ways to draw it | Settled, the game has its own drawing code |

## Questions for the owner

1. When may Tom change shape in the story, apart from the full moon and his rage?
   In the game he can do it whenever the player likes, and it takes about a second.
   Version 0.3 wanted a slow change that the player can steer and hold back for a while.
2. What happens when Tom dies in the story, and from where does the player try again?
3. In the game the Black Knight and the Huntsman can be met and killed on any night.
   In the story they have their places.
   Does the free night stay as a way to play of its own?
4. Eating one of the great opponents gives lasting strength today.
   WORLD.md speaks only of eating a vampire, which gives one power and one memory.
   What does the bear give, and what the Huntsman?
5. The opening film tells the last quiet evening.
   As it is being built now, the player walks through that evening until the bell and the hooves, and there the film begins.
   Should the film begin earlier or later?
6. How long may the demo take?
   Version 0.3 wanted 10 to 15 minutes, and one free night alone takes seven.

## Pages that are out of date

| Page | What is out of date | What happens to it |
|---|---|---|
| [ART-DIRECTION.md](ART-DIRECTION.md) | Five forms up to 12 feet and a wolf who mostly stands upright | Marked as old, and written anew with the first street in the new look |
| [IMAGE-PROMPTS.md](IMAGE-PROMPTS.md), [GREYBOX.md](GREYBOX.md) | A wolf that grows, a hunt in the first person, a first test in plain shapes | Marked as old and kept as a record |
| [FILM.md](FILM.md) | "The look", "Making it" and "First step" describe a first try that was rejected, while the story and the list of shots still count | Waits, as the film does |
