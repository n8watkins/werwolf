# Addendum: greybox first
> **Old, kept as a record (28 December 2026).** The game has long passed this first test. Nothing here is a plan any more. [PRD.md](PRD.md) and [WORLD.md](WORLD.md) say what counts.

Status: proposed, December 26 2026. Adds to PRD v0.3. Where the two disagree, this page applies to the greybox only; the PRD still describes the full demo.

## Why
Before spending anything on art, find out whether the game is fun as plain shapes. One question decides it:

> Does the player care what they did last night, and play differently the next evening?

If boxes and circles can't make that happen, fur and rain won't either.

## Two steps
**G1, flat.** Top-down view, circles and squares. Tests the rules: hunger, villager tells, growth, dawn. Throwaway code in plain JS on a 2D canvas. This is a deliberate exception to the WebGL-only rule.

**G2, blocks.** Third-person 3D, capsules and boxes, raw WebGL 2 as the PRD specifies. Tests the body: transformation, running on all fours, climbing, two roof jumps, camera. Start only after G1 passes.

## The loop (about 8 minutes)
| Phase | Length | What the player does |
|---|---|---|
| Day | 2 min | Walk from the pen to the market and home. Meet the villagers. |
| Dusk | 20 s | Steer while the shape changes. Resist to reach cover. |
| Night | 4 min | Hunt, feed, grow, avoid the watchman. |
| Dawn | last 30 s of night | Warning bell. Choose where to end up. |
| Morning | 1 min | Wake on that exact spot. Get home without being seen. |
| Town page | 15 s | Read what people believe happened. |
| Second evening | 1 min | Same street, changed by the night. |

## Shapes
| Thing | Shape |
|---|---|
| Farmer | Small circle |
| Wolf | Larger circle that leans, stretches and squashes with speed |
| Villagers | Squares: named by day, identical and nameless at night |
| Watchman | Triangle with a visible sight cone |
| Cow | Wide rectangle |
| Scent | Fading trail of dots |
| Heartbeat | Pulsing ring |
| Buildings, alleys | Grey blocks and the gaps between them |

The wolf's movement should already feel like an animal. The farmer stops and turns instantly. The wolf builds speed, carries momentum, slides on turns and lunges. Each size is faster in a straight line and worse at turning.

## Rules to test
### 1. Villager tells
Five villagers plus the watchman. Each has one habit the player can learn by day and recognise at night without a name or colour.

| Villager | Tell |
|---|---|
| Baker | Stops every few steps |
| Beggar | Limps: uneven rhythm |
| Smith | Coughs: a short double ring |
| Widow | Hums: a slow, steady ring |
| Farmer's wife | Always walks toward the farmhouse |

Never explain the tells. Name whoever was eaten only in the morning.

### 2. Hunger always rises
The PRD raises hunger only during pursuit, so standing still is the safest way to play. Here it rises all night.

- Start at 60. Add 1 every 3 seconds. Frenzy at 100.
- Cow: -25. Human: -60. Hunger never drops below 0.

| Choice | When frenzy hits |
|---|---|
| Feed on nothing | 2:00 |
| One cow | 3:15 |
| Two cows | Not before dawn |
| One human | Not before dawn |

Sparing people is possible, but it takes two trips to a noisy pen near the watchman. One person is quick. That is the temptation.

Frenzy lasts 10 seconds. The wolf chases the nearest living thing and the player can only nudge it. Anyone it catches is a real victim. If it catches nothing, hunger returns to 70.

### 3. Growth is a trade-off
A cow is worth 1 growth point, a human 2.

| Size | Points | Gains | Costs |
|---|---|---|---|
| 1 | 0 | Fits every alley | Slowest, weakest |
| 2 | 2 | Faster, survives more hits | Too wide for narrow alleys; clothes torn |
| 3 | 4 | Fastest, breaks stalls | Main street only; seen from further away; clothes gone |

This replaces the single growth step for the greybox. The art's giant form is left out.

### 4. Dawn is a decision
The player reverts exactly where they stop. Where they wake sets how hard the walk home is: distance, open ground, who is awake, and whether they are clothed. Being seen raises suspicion of the farmer, which is tracked separately from fear of the monster.

### 5. The town page
A plain text page between night and the second evening. It reports only what witnesses saw or what is missing, and it can be wrong. No fear meter. In the full game this could become an illuminated manuscript page.

## Leave out
Textures, fur, rain, lighting, music, dialogue trees, menus, saving, touch controls, the finger scene and rooftops (rooftops arrive in G2). Sound is limited to a heartbeat, a cough, a hum and a bell.

## Is it working?
Five first-time players, no hints. Ask afterwards, never during.

G1 passes if at least four of five finish unaided, and at least three of five:
- recognise a villager at night, or realise in the morning who they ate;
- change where they go in the last 30 seconds before dawn;
- notice something different on the second evening;
- ask to play again.

If it fails, change the rules, not the visuals. Try one change at a time, starting with tells, then hunger numbers, then dawn.

G2 passes if players can steer through the whole transformation, land both roof jumps within a few tries, and say the wolf feels different from the man.

## Decide after G1
- Which rules replace the PRD's hunger, feeding and growth numbers.
- Whether three sizes are enough.
- The art style. Test one realistic scene and one inked scene on a real phone before choosing.

All numbers here are starting points for tuning.
