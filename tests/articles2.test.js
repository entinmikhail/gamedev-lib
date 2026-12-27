// Симуляции демок: отдых в WoW, треугольники Zelda, скрытая ложь, круг боя
const test = require('node:test'), assert = require('node:assert');
for (const f of ['rested', 'triangles', 'lies', 'circle']) require(`../demos/${f}-sim.js`);
const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('отдых: штраф и бонус дают одинаковые уровни на каждом шаге', () => {
  assert.deepEqual(RestedSim.levels('penalty').map(v => v.toFixed(2)), RestedSim.levels('bonus').map(v => v.toFixed(2)));
  assert.equal(RestedSim.gain('bonus', 0), 2 * RestedSim.gain('penalty', 0));
});

const SCENES = { road: [], hills: [['big', 96, 62], ['big', 262, 150], ['mid', 104, 126], ['mid', 150, 84], ['mid', 226, 106], ['mid', 284, 86], ['mid', 178, 160], ['small', 60, 104], ['small', 130, 150], ['small', 206, 66], ['small', 316, 124]], boxes: [['box', 104, 112], ['box', 262, 112]] };
const walk = (n, seed) => { const s = TriSim.create(SCENES[n].map(([kind, x, y]) => ({ kind, x, y })), seeded(seed)); let i = 0; while (s.step() && ++i < 6000); return { spread: s.spread(), strayed: s.strayed(), found: s.found.size, steps: i }; };
test('путники: на пустом поле идут дорогой, холмы разводят их по карте', () => {
  for (const k of [1, 2, 3]) { const a = walk('road', k * 31), b = walk('hills', k * 31), c = walk('boxes', k * 31); console.log(a, b, c); assert.ok(a.strayed < 0.3 && b.strayed > 0.55 && b.spread > a.spread * 1.5 && b.found > c.found); assert.ok(b.steps < 6000); }
});

const duel = (cfg, seed) => {
  const s = LiesSim.create(cfg, seeded(seed)), r = seeded(seed + 9); let x = 0, y = 0, max = 0;
  for (let i = 0; i < 60 * 90 && !s.over; i++) { if (i % 28 === 0) { const a = r() * 6.28; x = Math.cos(a); y = Math.sin(a) * 0.6; } if (i % 22 === 0 && s.foes.length) { const f = s.foes[0]; s.shoot(f.x + (r() - 0.5) * 34, f.y); } s.step(x, y); max = Math.max(max, s.foes.filter(f => f.aim > 0).length); }
  return { win: s.over === 'win', log: s.log, max, t: s.t };
};
test('ложь: с помощью выигрывают чаще, честный бой ничего не пишет в журнал', () => {
  const run = cfg => Array.from({ length: 60 }, (_, k) => duel(cfg, k * 37 + 5)), wins = a => a.filter(r => r.win).length / a.length;
  const off = run({}), on = run({ miss: true, grace: true, sliver: true, pair: true }); console.log({ honest: wins(off), helped: wins(on), time: on[0].t });
  assert.ok(off.every(r => !r.log.length)); assert.ok(on.every(r => r.max <= 2 && r.log.filter(e => e.type === 'grace').length <= 1)); assert.ok(wins(on) > wins(off) + 0.25);
});

const brawl = (tokens, steal, seed = 5, sec = 60) => { const s = CircleSim.create({ tokens, steal }, seeded(seed)); let max = 0; for (let i = 0; i < 60 * sec; i++) { s.step(0, 0); if (i % 40 === 0) s.punch(); max = Math.max(max, s.held()); } return { hits: s.hits, max, stolen: s.stolen, kills: s.kills, downs: s.downs }; };
test('круг: жетонов на руках не больше, чем выдано, и чем их больше, тем больнее', () => {
  const r = [1, 2, 4, 8].map(n => brawl(n, false)); console.log(r); r.forEach((x, i) => assert.ok(x.max <= [1, 2, 4, 8][i])); assert.ok(r[3].hits > r[0].hits * 2);
  const st = brawl(1, true); assert.ok(st.max <= 1 && st.stolen > 0); assert.equal(brawl(1, false).stolen, 0);
});
