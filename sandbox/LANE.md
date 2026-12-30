# Perkin's lane: the first piece that has to hurt

One lane, one man you have talked to, one night, one morning.
It has to show that a player who can eat anybody holds back from somebody.
The PC builds it in `js/lane.js` and `tests/lane.test.js`. This page says what happens and what the other places hand in.
The people and the world are in `docs/WORLD.md`.

## What happens
**Day.** Tom stands at the west end of Lantern Alley. No clock.
Perkin sits on his step and mends a lantern. He knocks twice on the stones, and a smaller knock answers from indoors. That is his girl Joan. She is heard and never seen.
Three short talks, each after walking off and coming back:
1. "You've not eaten." / "Here. It's yesterday's." / "Perkin. Sit a while." / "No, keep it. You can owe me."
2. "Hear that?" / "That's my Joan. She knocks back." / "She'll not sleep till she's heard me." / "Have you one?"
3. "You look in every doorway. Who is it?" / "My boy. Kester." / "Kester. I'll listen for it." / "I've the watch tonight. The steward takes a notch off my stick for it. They say a beast takes children. Stay in after the bell."

**Night.** Tom is the wolf, and hungry. Perkin walks up and down with a lantern on a pole. At each end he knocks twice and waits for the answer.
Behind him stands a closed carriage. Two voices in it, and not one heart.
He does not know what he guards. If he sees the wolf he lifts the pole across the lane. "Get back. There's a child here."

**Five ways.** Over the low north roofs or past him while he faces the shutter. Frighten him. Put him to sleep, from behind, in the jaws. Call his name, once, if he told it. Kill him.

**If he dies.** His heart stops between two beats. The wolf's head goes down by itself.
The player holds away from the body, and the wolf goes back one heavy step at a time, while the head swings round to the body again. 7 to 12 seconds. Nothing is won by pressing fast. Doing nothing means he eats.
Hunger makes it longer, knowing the name makes it shorter.
Halfway two small knocks come through the shutter. She is waiting for the answer.
If the player wins, he walks back by choice and closes the man's eyes.
If he loses, the wolf eats: three pulls that nobody can stop. He is healed and full, and a piece of Kester is gone.

**The carriage.** Whoever gets there hears it. A tired woman's voice and a man's: "Lantern Alley. One girl." / "And the farmer's boy?" / "He is kept." Then it drives off. After 150 seconds it leaves anyway.

**Morning.** Tom walks west, past what he did.
| How the night went | What is there |
|---|---|
| Got past him | He yawns on his step. "Quiet night." The knock is answered. |
| Called his name | "I dreamed a dog said my name." He sits with his back to the shutter now. |
| Frightened him | A chalk cross on the door. "It stood up like a man." No bread. |
| Put him to sleep | He keeps touching his throat. "I slept on watch. They cut the notch back in." |
| Hurt him | A bound leg. He cannot lift the pole, so he slaps the step twice with his hand. |
| Killed him, did not eat | A sheet, the lantern by his head. Two knocks from the shutter. E: Tom knocks back. |
| Ate him | Torn cloth, and people who look away. The knock comes again and again. |
| Waited | He yawns and knocks. The carriage has been there. |

## Where
Lantern Alley, seed 7, west end (8720, 6937), his step about (9160, 6895), his beat (9200, 6899) to (9330, 6874), the carriage at (9560, 6830). Lamps at (9086, 6887) and (9185, 6933).

## State
`s.lane` is null, or an object that only `lane.js` writes: `phase` (`day`, `bell`, `night`, `against`, `morning`, `end`), `t`, `man` (his id), `word` (null or `{text, t}`: the voice, painted without a name) and more that only `lane.js` reads.
`s.player.against` is null or `{id, k, head, swing}`: the fight with himself. Only drawing reads it.
New events: `knock`, `paw`, `heave`, `lids`, `word`, `asleep`, `heartstop`.
While `s.lane` is set, `sim.step` runs `lane`, `body`, `fight`, `moves`, then `WW.mod.lane.late(s, inp)`. Night, crowd, guards, bosses and animals stand still.

## What thread a hands in
1. `sim.js`: the order above when `s.lane` is set.
2. `main.js`: `?lane` in the address, and a start button "The lane", both through `WW.lane.start(seed)`. Changing shape and day by the buttons is off while `s.lane` is set.
3. `index.html`: the button in both start places, and `js/lane.js` after `js/wood.js`.
4. `view.js`: paints `s.talk` and `s.lane.word`. While `s.lane` is set no clock, no map, no teaching cards, and no "eat" mark on him. The touch button E carries the word from `s.tip`.
5. `audio.js`: the seven events. His heart, placed, faster when he is afraid. The double knock is wood on stone, dry, and the answer is lighter and from indoors. When the fight begins the street goes quiet, and comes back when it is won.
6. `fight.js`: keep `WW.fight.bite(s, o)` exported.
