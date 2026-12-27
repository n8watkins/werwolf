const test = require('node:test'), assert = require('node:assert'); require('../js/geo.js'); const { geo, WW } = { geo: globalThis.WW.geo, WW: globalThis.WW };
const world = (parts, ground) => { const w = WW.newWorld(1); w.parts = parts.map(geo.part); if (ground) w.ground = ground; geo.use(w); return w; };
test('a body is pushed out of a turned house along its wall', () => {
  world([{ x: 1000, y: 1000, hw: 100, hd: 60, a: 0.6, top: 160, roof: 'gable', rise: 70 }]);
  const [x, y] = geo.at(WW.world.parts[0], 20, 50), q = geo.push(x, y, 12, 0, 60), [u, v] = geo.local(WW.world.parts[0], q.x, q.y); assert.ok(Math.abs(v - 72) < 0.01 && Math.abs(u - 20) < 0.01, `${u} ${v}`); assert.equal(q.hits.length, 1);
});
test('the floor of a pitched roof is highest at the ridge, and a roof overhead is not a floor', () => {
  world([{ x: 1000, y: 1000, hw: 100, hd: 60, a: 0.6, top: 160, roof: 'gable', rise: 70 }]);
  const p = WW.world.parts[0], [rx, ry] = geo.at(p, 0, 0), [ex, ey] = geo.at(p, 0, 60); assert.equal(geo.floorAt(rx, ry, 400), 230); assert.ok(Math.abs(geo.floorAt(ex, ey, 400) - 160) < 0.01); assert.equal(geo.floorAt(rx, ry, 0), 0);
});
test('standing on a roof, the ridge does not stop you but a taller neighbour does', () => {
  world([{ x: 1000, y: 1000, hw: 100, hd: 60, top: 160, roof: 'gable', rise: 70 }, { x: 1220, y: 1000, hw: 100, hd: 60, top: 260 }]);
  assert.equal(geo.push(1000, 1010, 12, geo.floorAt(1000, 1010, 400), 60).hits.length, 0); const q = geo.push(1115, 1000, 12, 230, 60); assert.equal(q.hits.length, 1); assert.ok(q.x <= 1108.01);
});
test('sight: walls and roofs block it, low things and gaps under arches do not', () => {
  world([{ x: 1000, y: 1000, hw: 100, hd: 60, top: 160, roof: 'gable', rise: 70 }, { x: 1000, y: 1400, hw: 40, hd: 4, top: 46, low: true }, { x: 1000, y: 1800, hw: 60, hd: 20, base: 150, top: 200 }]);
  assert.ok(!geo.sees(1000, 800, 60, 1000, 1200, 60)); assert.ok(geo.sees(1000, 800, 240, 1000, 1200, 240)); assert.ok(!geo.sees(1000, 800, 200, 1000, 1200, 200)); assert.ok(geo.sees(1000, 1300, 30, 1000, 1500, 30)); assert.equal(geo.ray(1000, 1300, 30, 1000, 1500, 30, true) < 1, true);
  assert.ok(geo.sees(1000, 1700, 60, 1000, 1900, 60)); assert.ok(!geo.sees(1000, 1700, 170, 1000, 1900, 170));
  const t = geo.ray(0, 1000, 60, 2000, 1000, 60); assert.ok(Math.abs(t * 2000 - 900) < 0.01); assert.equal(geo.met, WW.world.parts[0]);
});
test('long lines across many cells find small things', () => {
  world([{ x: 7777, y: 6123, hw: 9, round: true, top: 300 }]); assert.ok(!geo.sees(100, 100, 60, 7777 * 2 - 100, 6123 * 2 - 100, 60)); assert.ok(geo.sees(100, 400, 60, 15000, 500, 60));
});
test('hills block sight', () => { world([], (x) => (x > 900 && x < 1100 ? 200 : 0)); assert.ok(!geo.sees(500, 500, 60, 1500, 500, 60)); assert.ok(geo.sees(500, 500, 260, 1500, 500, 260)); });
test('a way is found round a wall, and it never crosses it', () => {
  world([{ x: 2000, y: 2000, hw: 10, hd: 600, top: 200 }]); const r = geo.route(1800, 2000, 2200, 2000); assert.ok(r && r.length > 2); for (let i = 1; i < r.length; i++) assert.ok(geo.walkable(...r[i - 1], ...r[i])); assert.deepEqual(r[r.length - 1], [2200, 2000]);
});
test('moving things count too', () => { world([]); geo.moving.push(geo.part({ x: 500, y: 500, hw: 60, hd: 30, top: 70 })); assert.equal(geo.floorAt(500, 500, 100), 70); assert.ok(geo.push(500, 535, 12, 0, 60).hits.length === 1); assert.ok(!geo.sees(500, 400, 40, 500, 600, 40)); });
test('ledges within reach: the highest first, only on the side he is on, and never past their ends', () => {
  world([{ x: 1000, y: 1000, hw: 100, hd: 60, a: 0.6, top: 260, ledges: [{ f: 2, z: 100, a: -80, b: 40, out: 5 }, { f: 2, z: 190, a: -100, b: 100, out: 5 }, { f: 1, z: 120, a: -60, b: 60, out: 8 }] }, { x: 3000, y: 3000, hw: 50, hd: 50, top: 100 }]);
  const p = WW.world.parts[0], [x, y] = geo.at(p, 60, 85), l = geo.ledges(x, y, 0, 60, 200); assert.deepEqual(l.map((q) => q.z), [190, 100]); assert.equal(l[1].t, 40); assert.ok(Math.abs(l[0].t - 60) < 1e-6); assert.ok(Math.abs(l[0].d - 20) < 1e-6); const [u, v] = geo.local(p, l[0].x, l[0].y); assert.ok(Math.abs(u - 60) < 1e-6 && Math.abs(v - 65) < 1e-6); assert.ok(Math.abs(l[0].nx + p.s) < 1e-9 && Math.abs(l[0].ny - p.c) < 1e-9);
  assert.deepEqual(geo.ledges(x, y, 101, 60, 88), []); assert.deepEqual(geo.ledges(x, y, 0, 10, 200), []); assert.deepEqual(geo.ledges(...geo.at(p, 0, -80), 0, 60, 300), [], 'nothing on the back'); const e = geo.ledges(...geo.at(p, -120, 10), 0, 60, 125).filter((q) => q.l.f === 1); assert.equal(e.length, 1); assert.ok(Math.abs(e[0].nx + p.c) < 1e-9); assert.deepEqual(geo.ledges(3000, 3080, 0, 60, 200), []);
});
