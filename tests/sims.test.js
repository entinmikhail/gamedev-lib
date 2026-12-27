// node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert');
require('../demos/coyote-physics.js'); require('../demos/coyote-level.js'); require('../demos/net-sim.js');
const { K, create, step } = globalThis.CoyotePhysics;

// Разбежаться, прыгнуть через `late` кадров после схода с уступа, вернуть, на какую пропасть хватило
function clears(gap, late, coyote) {
  const solids = [{ x: 0, y: 100, w: 200, h: 200 }, { x: 200 + gap, y: 100, w: 200, h: 200 }];
  const s = create(100, 100 - K.h); s.ground = true;
  let air = 0, pressed = 0;
  for (let i = 0; i < 240; i++) {
    let p = false;
    if (!pressed) {
      if (late < 0 ? s.x + s.vx * K.dt >= 200 : !s.ground && ++air === late) { p = true; pressed = 1; }
    }
    step(s, { dir: 1, jump: !!pressed, pressed: p }, { coyote, buffer: 0 }, solids);
    if (s.x > 200 + gap + 4 && s.ground) return true;
    if (s.y > 130) return false;
  }
  return false;
}
const maxGap = (late, c) => { let g = 0; while (clears(g + 1, late, c)) g++; return g; };

test('без койота прыжок после края не срабатывает, с койотом срабатывает ещё 5 кадров', () => {
  assert.equal(maxGap(3, 0) < 20, true);
  let n = 0; while (clears(40, n + 1, 0.1)) n++;
  console.log('кадров после края:', n);
  assert.ok(n === 5);
});
test('последняя пропасть уровня берётся только с койотом', () => {
  const L = globalThis.CoyoteLevel.solids, gap = L[6].x - L[5].x - L[5].w;
  const without = maxGap(-1, 0), withC = Math.max(...[1, 2, 3, 4, 5, 6].map(n => maxGap(n, 0.1)));
  console.log({ gap, without, withC });
  assert.ok(without < gap && gap < withC);
});

const run = (cfg, frames, input) => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const s = NetSim.create({ ping: 200, loss: 0, tick: 20, predict: true, reconcile: true, interp: true, lagcomp: true, ...cfg }, rnd);
  let fix = 0;
  for (let i = 0; i < frames; i++) { s.step(...input(i)); if (i > 60) fix = Math.max(fix, s.fix); }
  return { s, fix };
};
const zigzag = i => [Math.sin(i / 20) > 0 ? 1 : -1, Math.cos(i / 33) > 0 ? 1 : -1];
test('предсказание со сверкой без потерь не дёргает игрока, без сверки дёргает', () => {
  assert.ok(run({}, 600, zigzag).fix < 0.01);
  assert.ok(run({ reconcile: false }, 600, zigzag).fix > 5);
});
test('с потерями появляются поправки', () => assert.ok(run({ loss: 10 }, 600, zigzag).fix > 0.5));
test('выстрел точно в видимого бота: с компенсацией попадает, без неё мажет', () => {
  const shots = lagcomp => {
    let hit = 0, n = 0;
    const { s } = run({ lagcomp }, 120, () => [0, 0]);
    for (let i = 0; i < 1800; i++) {
      if (i % 30 === 0) { const sh = s.shoot(s.client.bot.x, s.client.bot.y); if (sh.looked) n++; }
      s.step(0, 0);
      while (s.results.length) { const r = s.results.shift(); if (r.looked && r.hit) hit++; }
    }
    return hit / n;
  };
  const a = shots(true), b = shots(false); console.log({ a, b });
  assert.ok(a > 0.95 && b < 0.7);
});
