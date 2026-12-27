/* The drawing programs, as they are handed to the browser. No card is needed: a stand-in for WebGL writes down what it is given. */
const test = require('node:test'), assert = require('node:assert');
globalThis.window = globalThis; require('../js/config.js'); require('../js/geo.js'); require('../js/gfx.js');

/* Every program the game builds: [first half, second half]. */
function programs(quality) {
  const src = new Map(), made = [], listen = {}, gl = new Proxy({}, { get(o, k) {
    if (k in o) return o[k]; if (/^[A-Z_0-9]+$/.test(String(k))) return k;
    if (k === 'createShader') return (t) => ({ t }); if (k === 'createProgram') return () => { const p = []; made.push(p); return p; };
    if (k === 'shaderSource') return (s, t) => { src.set(s, t); }; if (k === 'attachShader') return (p, s) => { p.push(src.get(s)); };
    if (k === 'getProgramParameter') return (p, q) => (q === 'LINK_STATUS' ? true : 0); if (k === 'getParameter') return () => ''; if (k === 'getExtension') return () => null; if (k === 'isContextLost') return () => false;
    return () => ({});
  } });
  const G = WW.makeGfx({ width: 10, height: 10, getContext: () => gl, addEventListener: (k, f) => { listen[k] = f; } }); if (quality) G.setQuality(quality); return { made, G, listen };
}

test('no first half of a program reads a shadow map: Windows browsers cannot build one, and the whole picture turns white', () => {
  for (const q of ['low', 'mid', 'high']) { const { made } = programs(q); assert.ok(made.length >= 14, q + ': ' + made.length + ' programs'); for (const [v, f] of made) { assert.ok(v && f, 'two halves'); assert.ok(!/uniform\s+(\w+\s+)?sampler\w*Shadow/.test(v), 'reads a shadow map:\n' + v.slice(-700)); } }
});

test('when the browser loses the picture the game is told, and told again when it is back', () => {
  const { G, listen, made } = programs(), said = []; G.onLost = () => said.push('lost'); G.onBack = () => said.push('back'); let kept = false; const n = made.length;
  listen.webglcontextlost({ preventDefault: () => { kept = true; } }); assert.ok(kept, 'or the browser never brings it back'); assert.deepEqual(said, ['lost']); listen.webglcontextrestored(); assert.deepEqual(said, ['lost', 'back']); assert.ok(made.length > n, 'everything is built again');
});
