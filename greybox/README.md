# Werwolf greybox G1

A flat, top-down version of the whole loop in plain shapes, built to test the rules in [docs/GREYBOX.md](../docs/GREYBOX.md). Throwaway code: no art, no dependencies, no build step.

It asks one thing: does the player care what they did last night, and play differently the next evening?

## Run it
Open `greybox/index.html` in a desktop browser. Double-clicking the file is enough. It also works from any web server.

A run is about eight minutes, or six if you go home early on the first day.

| Key | Does |
|---|---|
| WASD or arrows | Move |
| E | Talk, use, feed |
| Space | Lunge |
| Shift | Resist the change at dusk |
| F | Hold to follow scent |
| Escape | Pause |
| M | Sound on or off |

## Change the numbers
Every tuning number is in [`js/config.js`](js/config.js), with a comment on each. Edit, save, reload. Numbers marked `[G]` come from GREYBOX.md and `[P]` from the PRD.

If the test fails, GREYBOX.md says to change one thing at a time: tells (`tells`), then hunger (`hunger`), then dawn (`time.dawnWarning`, `time.morning`).

## Running a playtest
Send people to the plain address, without `?debug`. Give no hints and ask questions only afterwards. **The rest of this page gives away the tells and the rules, so do not show it to playtesters.**

## Debug mode
Add `?debug` to the address, or press Shift+F9. It shows hunger, growth, fear, suspicion and recorded events. Keys 1 to 8 jump to day, dusk, night, dawn warning, morning, town page, second evening and end. Hold `=` to run at six times speed.

## What was decided where GREYBOX.md is silent
- **City wall.** The farm is outside, the town inside. The gate takes any size, the south postern sizes 1 and 2, the north breach size 1 only. When the dawn bell rings the watchman walks to the gate.
- **Agnes, the farmer's wife, is your wife**, and the farmhouse is your home. She only ever walks toward it, so she reappears from a door in town after going in.
- **The watchman** cannot be eaten. A lunge knocks him down for a few seconds. Frenzy ignores him.
- **Being seen at dusk.** Anyone who sees the change can report it. That is what resisting is for.
- **Witnesses** run home, stay in for the night and report in the morning. The dead report nothing.
- **Frenzy** lasts its full ten seconds, so it can take more than one victim. Feeding during it lowers hunger as usual.
- **Growing in a tight space** waits until there is room. The wolf is slow until then.
- **Hunger has no meter.** The heartbeat quickens, the screen edge pulses red, then the head turns toward prey by itself. Wounds show as marks on the back.
- **Morning.** When the dawn bell starts, some villagers set out through the gate to the fields, so waking near home is not automatically safe. If you are not home in a minute, that is recorded too.
- **The town page** waits for a key instead of closing after 15 seconds.
- **The second evening** ends when the moon rises, wherever you are, or when you go indoors.

## Tests
From the repository root, with Node 22 or newer:

```bash
node --test greybox/tests/*.test.js
```

This covers the hunger table, growth, frenzy, alley widths, dusk length, waking position, damage and retry, the tells, and whole games. It also checks that the town page reports only recorded events, across 4,000 random nights.

To play three whole games in headless Chromium with real key presses (needs [Playwright](https://playwright.dev), takes about a minute):

```bash
node greybox/tests/browser-run.js --shots /tmp/werwolf-shots
```

Tests cannot tell you whether it is fun, whether the wolf feels like an animal, whether the four sounds are pleasant, or whether people notice the tells.

## Files
| File | What it holds |
|---|---|
| `js/config.js` | Every tuning number |
| `js/world.js` | Map, collision, sight lines, path finding |
| `js/sim.js` | The rules, at a fixed 60 Hz |
| `js/town.js` | Town page, second evening, fear and suspicion |
| `js/render.js` | Drawing |
| `js/audio.js` | Heartbeat, cough, hum, bell |
| `js/main.js` | Keyboard, clock, panels, debug mode |
