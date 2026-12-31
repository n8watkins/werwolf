// Builds dist/ from committed files and puts it on Cloudflare. See DEPLOY.md.
//   node scripts/deploy.mjs [--game <ref>] [--art <ref>] [--build-only]
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');
const { values: opt } = parseArgs({
  options: {
    game: { type: 'string', default: 'origin/claude/preview' },
    art: { type: 'string', default: 'origin/claude/look' },
    'build-only': { type: 'boolean', default: false },
  },
});

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 });

function put(path, text) {
  mkdirSync(dirname(join(out, path)), { recursive: true });
  writeFileSync(join(out, path), text);
}

/* The game's own pictures, fonts and spoken lines, <dir>/art/. What only describes them (.md, .json) stays at home. They lie next to the art test, which has art/index.html and art/js/ to itself. */
function media(commit, dir) {
  const files = git('ls-tree', '-r', '--name-only', commit, '--', `${dir}/art`).split('\n').filter((f) => f && !/\.(md|json)$/.test(f));
  for (const f of files) {
    const path = f.slice(dir.length + 1);
    if (!/^art\/(?!js\/)[a-z0-9-]+\/[\w.-]+\.(jpg|png|webp|woff2|txt|mp3|mp4)$/i.test(path)) throw new Error(`${f} of ${commit} is not a picture, a font, a sound or a film in a folder of its own`);
    put(path, execFileSync('git', ['show', `${commit}:${f}`], { cwd: root, maxBuffer: 1 << 26 }));
  }
  return files.length;
}

/* Only <dir>/index.html and the scripts in <dir>/js/ of a commit go up, to <to>. */
function copy(commit, dir, to, patch) {
  const files = git('ls-tree', '-r', '--name-only', commit, '--', `${dir}/js`).split('\n').filter((f) => f.endsWith('.js'));
  if (!files.length) throw new Error(`no scripts in ${dir}/js of ${commit}`);
  for (const f of files) put(to + f.slice(dir.length + 1), git('show', `${commit}:${f}`));
  const page = git('show', `${commit}:${dir}/index.html`);
  for (const [, src] of page.matchAll(/<script src="([^"]+)"/g)) {
    if (!files.includes(`${dir}/${src}`)) throw new Error(`${dir}/index.html of ${commit} needs ${src}, which is not committed`);
  }
  put(`${to}index.html`, patch(page, version(commit)));
}

/* "Version of 27 December, 7:06 pm": when the commit was made, in the owner's time zone. */
function version(commit) {
  const date = new Date(1000 * Number(git('show', '-s', '--format=%ct', commit)));
  const format = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hourCycle: 'h12' });
  const p = Object.fromEntries(format.formatToParts(date).map((x) => [x.type, x.value]));
  return `Version of ${p.day} ${p.month}, ${p.hour}:${p.minute} ${p.dayPeriod.toLowerCase()}`;
}

/* A change to a page that stops the build when the page no longer has the place it was made for. */
function swap(page, find, put_) {
  const n = page.split(find).length - 1;
  if (n !== 1) throw new Error(`expected once, found ${n} times: ${find}`);
  return page.replace(find, () => put_);
}

/* The one address search engines may show. The old one on workers.dev and the art test stay out of them (_headers). */
const HOME = 'https://werwulf.n8builds.dev/';
const ABOUT = 'You are a werewolf in 13th-century London. Follow a scent, climb the roofs and choose who you hunt. A free game in the browser. Dark, and there is blood.';

function game(page, made) {
  page = swap(page, '<title>Werwulf</title>', `<title>Werwulf - a werewolf game in medieval London</title>
<meta name="description" content="${ABOUT}">
<link rel="canonical" href="${HOME}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Werwulf">
<meta property="og:title" content="Werwulf">
<meta property="og:description" content="${ABOUT}">
<meta property="og:url" content="${HOME}">
<meta property="og:image" content="${HOME}art/title/title.jpg">
<meta name="twitter:card" content="summary_large_image">`);
  page = swap(page, '</style>', `  .made { position: absolute; right: calc(14px + env(safe-area-inset-right, 0px)); top: calc(8px + env(safe-area-inset-top, 0px)); margin: 0; font-size: 12px; line-height: 1.2; opacity: .7; white-space: nowrap; }
  /* On a low screen the pause page has its clock in that corner: there the note stands in the middle of the top edge. */
  @media (max-height: 520px) { #pause .made { right: auto; left: 50%; transform: translateX(-50%); } }
</style>`);
  // every screen the game can open on: the title, the pause, and "turn it on its side" on an upright phone
  for (const id of ['title', 'pause', 'turn']) {
    const panel = id === 'title' ? `<section id="${id}" class="panel"><div>` : `<section id="${id}" class="panel" hidden><div>`;
    page = swap(page, panel, panel.replace('<div>', `<p class="made">${made}</p><div>`));
  }
  return page;
}

/* The page asks for its scripts in PARTS pieces, not one by one: n8builds.dev holds a visitor back for 10 s after 100 requests in 10 s,
 * so with a file for every script the second visit in a row found the door shut. js/load.js goes into the page itself, so it cannot be lost alone. It counts the parts,
 * begins them in their order and asks again for one that was lost: a part only lays itself down in WWparts when it arrives.
 * They lie in js/v/<hash of all of them>/, which the browser keeps for good (_headers): the next visit asks for none of them, and parts of two releases never meet.
 * Every script is a function of its own that is called at once, so they may stand one behind the other. The big bodies are asked for later, by the game. */
const PARTS = 6;
function joined(page, commit, dir) {
  const tags = [...page.matchAll(/<script src="(js\/[\w-]+\.js)"[^>]*><\/script>\n/g)];
  if (tags[0]?.[1] !== 'js/load.js' || !tags[0][0].includes(`data-files="${tags.length - 1}"`)) throw new Error('js/load.js is not the first script, or counts wrong');
  const rest = tags.slice(1).map(([tag, src]) => ({ tag, src, text: git('show', `${commit}:${dir}/${src}`) }));
  const size = rest.reduce((n, r) => n + r.text.length, 0) / PARTS;
  const parts = Array.from({ length: PARTS }, () => []);
  let before = 0;
  for (const r of rest) {
    parts[Math.min(PARTS - 1, Math.floor(before / size))].push(r);
    before += r.text.length;
  }
  const full = parts.filter((p) => p.length);
  const texts = full.map((p, i) => `(window.WWparts = window.WWparts || {})[${i + 1}] = function () {\n${p.map((r) => `/* ${r.src} */\n${r.text}\n;\n`).join('')}};\n`);
  const at = `js/v/${createHash('sha256').update(texts.join('')).digest('hex').slice(0, 12)}`;
  texts.forEach((t, i) => put(`${at}/part${i + 1}.js`, t));
  page = swap(page, rest.map((r) => r.tag).join(''), full.map((_, i) => `<script src="${at}/part${i + 1}.js"></script>\n`).join(''));
  const first = git('show', `${commit}:${dir}/js/load.js`);
  if (/<\/script|<!--/i.test(first)) throw new Error('js/load.js cannot stand in the page');
  return swap(page, tags[0][0], `<script data-files="${full.length}">\n${first}</script>\n`);
}

function art(page, made) {
  // The concept picture is not in the repository and does not go up: without a source the page asks for nothing,
  // and its Compare button stays away.
  page = swap(page, '<img src="your-picture.jpg" ', '<img ');
  page = swap(page, '<button id="compare" ', '<button id="compare" hidden ');
  page = swap(page, '<style>', '<link rel="icon" href="data:,">\n<style>');
  // the line of help moves down a row, to leave the corner to the version
  page = swap(page, '</style>', `  #made { position: fixed; z-index: 2; right: max(12px, env(safe-area-inset-right)); top: max(8px, env(safe-area-inset-top)); margin: 0; font-size: 11px; line-height: 1.2; text-shadow: 0 1px 2px #000; opacity: .65; pointer-events: none; }
  #help { top: calc(max(8px, env(safe-area-inset-top)) + 20px); }
</style>`);
  return swap(page, '<div id="acts">', `<p id="made">${made}</p>\n<div id="acts">`);
}

if (!opt['build-only']) git('fetch', '--quiet', 'origin');
const commit = (ref) => git('rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`).trim();
const from = { game: commit(opt.game), art: commit(opt.art) };

rmSync(out, { recursive: true, force: true });
copy(from.game, 'sandbox', '', (page, made) => joined(game(page, made), from.game, 'sandbox'));
copy(from.art, 'look', 'art/', art);
const pictures = media(from.game, 'sandbox');
put('_headers', `/*
  X-Content-Type-Options: nosniff
  Cache-Control: no-cache

/art/
  X-Robots-Tag: noindex

https://werwolf.n8builds.workers.dev/*
  X-Robots-Tag: noindex

/js/v/*
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable
`);
put('robots.txt', 'User-agent: *\nAllow: /\n');
put('404.html', `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Werwulf - not found</title>
<link rel="icon" href="data:,">
<style>body { margin: 0; min-height: 100vh; display: grid; place-content: center; text-align: center; padding: 24px; background: #0d1118; color: #ece3cd; font: 18px/1.5 Georgia, serif; } a { color: #ffb070; }</style>
<div><p>There is nothing here.</p><p><a href="/">The game</a> · <a href="/art/">The art test</a></p></div>
</html>
`);

console.log(`Built dist/: game ${from.game.slice(0, 7)} (${version(from.game)}) with ${pictures} pictures, fonts and spoken lines, art test ${from.art.slice(0, 7)} (${version(from.art)})`);
if (!opt['build-only']) execFileSync('npx', ['wrangler', 'deploy'], { cwd: root, stdio: 'inherit' });
