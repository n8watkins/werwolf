# Putting it online

The game is at https://werwulf.n8builds.dev/ and the art test at https://werwulf.n8builds.dev/art/.
The first address, https://werwolf.n8builds.workers.dev/, shows the same and stays: a browser keeps the saved nights per address.
To put the newest versions there, run this in a checkout that has this file:

```sh
node scripts/deploy.mjs
```

It needs Node, git and a wrangler that is signed in to the Cloudflare account (`npx wrangler whoami` shows it).

It fetches, then builds `dist/` from committed files only: the game from `origin/claude/preview`, the art test from `origin/claude/look`.
The game's pictures and fonts in `sandbox/art/<folder>/` go up with it.
Work that is not pushed does not go up.
To choose other commits, use `--game <ref>` and `--art <ref>`.
To build without fetching or deploying, add `--build-only`.

The concept picture behind the art test's Compare button is not in the repository, so the built page has no Compare button.
