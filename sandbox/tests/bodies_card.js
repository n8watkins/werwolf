/* A graphics card that is none, for tests of bodies with a skin: it notes what it is told. require('./bodies_card.js')(WW) -> { G, gl, programs: [[first half, second half], ...], attribs: [[size, type], ...], draws: [corners of each call], lost, listen }. Load the game's files first (tests/bodies_pic.js). */
module.exports = (WW) => {
  const src = new Map(), listen = {}, C = { programs: [], attribs: [], draws: [], lost: false, listen }; C.gl = new Proxy({}, { get(o, k) {
    if (/^[A-Z_0-9]+$/.test(String(k))) return k; if (k === 'createShader') return () => ({}); if (k === 'createProgram') return () => { const p = []; C.programs.push(p); return p; }; if (k === 'shaderSource') return (s, t) => { src.set(s, t); }; if (k === 'attachShader') return (p, s) => { p.push(src.get(s)); };
    if (k === 'vertexAttribPointer') return (loc, size, type) => { C.attribs.push([size, type]); }; if (k === 'drawElements') return (m, n) => { C.draws.push(n); }; if (k === 'drawArraysInstanced') return (m, a, n, i) => { C.draws.push(n * i); };
    if (k === 'getProgramParameter') return (p, q) => (q === 'LINK_STATUS' ? true : 0); if (k === 'getParameter') return () => 0; if (k === 'getExtension') return () => null; if (k === 'isContextLost') return () => C.lost; return () => ({});
  } }); C.G = WW.makeGfx({ width: 1280, height: 720, getContext: () => C.gl, addEventListener: (k, f) => { listen[k] = f; } }); return C;
};
