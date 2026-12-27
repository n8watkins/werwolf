// node tools/render.js [still] [remotion's own options] : the sound first, then the film or one picture (still --frame=100).
// Remotion fetches its browser by itself. Where it cannot, FILM_BROWSER names one that is there already.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), args = process.argv.slice(2), still = args[0] === 'still'; if (still) args.shift();
const run = (cmd, a) => execFileSync(cmd, a, { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });
const has = (n) => args.some((a) => a.startsWith(`--${n}`)), size = args[0] && !args[0].startsWith('-') ? args.shift() : 'film', out = args[0] && !args[0].startsWith('-') ? args.shift() : still ? 'out/still.png' : 'out/shots-5-and-9.mp4';
if (process.env.FILM_BROWSER) args.push(`--browser-executable=${process.env.FILM_BROWSER}`);
args.push('--timeout=240000'); // the face is worked out once in every tab, which takes a while
run('node', ['tools/check.js']); run('node', ['tools/sound.js']);
if (still) run('npx', ['remotion', 'still', 'src/index.jsx', size, out, ...args]);
else run('npx', ['remotion', 'render', 'src/index.jsx', size, out, '--codec=h264', '--pixel-format=yuv420p', '--color-space=bt709', '--image-format=png', ...(has('crf') || has('video-bitrate') ? [] : ['--video-bitrate=2350K']), ...args]);
