# Werwulf

A dark, grounded third-person game in 13th-century London, in the browser.
A poor man is made into a wolf by lords who drink blood, and goes into the town to find his stolen son before he forgets the boy's name.

## One night
By day, as Tom, you find a lead: a name, a door or a cart.
At night, as the wolf, you follow that one person through a town that is too dangerous to fight.
You scare them into talking, kill them, or eat them, and get away before dawn.
In the morning the town answers.

The town, the wolf, the watch, hunger and nights that follow from each other can be played today.
The lead and the people to follow are being built.

## Play it
Download the repository and open `sandbox/index.html` in a browser.
There is nothing to install and nothing to build: it is plain JavaScript and WebGL 2.
The player kills people in this game, and there is a little blood.

## Pages
| Page | What it is |
|---|---|
| [World](docs/WORLD.md) | Story, people, tone and the care rules. It wins over every other page |
| [Creative outline](docs/CREATIVE-OUTLINE.md) | The story in order |
| [How it plays](docs/GAMEPLAY.md) | What the player does, on one page |
| [Product requirements](docs/PRD.md) | Every requirement with its status |
| [Requirements in short](docs/PRD-SUMMARY.md) | The same on one page |
| [How it is built](sandbox/BUILD.md) | For whoever works on the code |
| [This round](sandbox/ROUND.md) | Who builds what right now |
| [Film](docs/FILM.md) | The opening film, paused |

These are old and kept only as a record: [Greybox](docs/GREYBOX.md), [Image prompts](docs/IMAGE-PROMPTS.md) and [Art direction](docs/ART-DIRECTION.md).

## Working on it
New work is joined and tested on `claude/feel` and comes to `main` through a pull request.
Tests: `node --test tests/*.test.js` in the folder `sandbox/`.

## License
[MIT](LICENSE).
