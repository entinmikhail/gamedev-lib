// Симуляции демок: энергия, пауза при ударе, песок, откат, режиссёр
const test = require('node:test'), assert = require('node:assert');
for (const f of ['energy', 'hitstop', 'sand', 'rollback', 'director']) require(`../demos/${f}-sim.js`);
const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('энергия: у запаса есть середина, оба края хуже', () => {
  const left = c => { let n = 0; for (let k = 1; k <= 3; k++) { const s = EnergySim.create({ on: true, content: 900, ...c }, seeded(k * 99)); while (s.step()); n += s.alive() / 450; } return n; };
  const free = left({ on: false }), good = left({ cap: 10, regen: 30 }), tight = left({ cap: 5, regen: 120 });
  console.log({ free, good, tight });
  assert.ok(good > 0.55 && free < 0.25 && tight < 0.15);
});

test('пауза: третий боец наказывает только длинную', () => {
  const play = stop => { const s = HitSim.create({ stop, third: true }); s.press('heavy'); const ev = []; for (let i = 0; i < 120; i++) ev.push(...s.step().map(e => e.type)); return { ev, film: s.film.filter(f => f === 'stop').length }; };
  assert.ok(play(8).ev.includes('dodged')); assert.ok(play(25).ev.includes('punished'));
  assert.equal(play(8).film, 8);
});

test('песок: песчинки не пропадают, лёгкое всплывает, мир засыпает', () => {
  const { M, W } = SandSim, s = SandSim.create(seeded()); s.rect(0, 120, W, 8, M.stone); s.rect(50, 0, 6, 120, M.stone); s.rect(110, 0, 6, 120, M.stone);
  s.rect(60, 80, 40, 20, M.water); s.rect(60, 105, 40, 10, M.oil); s.rect(64, 10, 30, 20, M.sand);
  const n = [M.sand, M.water, M.oil].map(s.count); for (let i = 0; i < 2500; i++) s.step();
  assert.deepEqual([M.sand, M.water, M.oil].map(s.count), n);
  const mean = m => { let a = 0, k = 0; s.g.forEach((c, i) => { if (c === m) { a += Math.floor(i / W); k++; } }); return a / k; };
  assert.ok(mean(M.sand) > mean(M.water) && mean(M.water) > mean(M.oil));
  const p = SandSim.create(seeded()); p.rect(0, 120, W, 8, M.stone); p.rect(60, 10, 30, 20, M.sand); for (let i = 0; i < 900; i++) p.step(); assert.equal(p.cells, 0);
});
test('песок: балка держится на опорах и падает целой, когда их убрали', () => {
  const { M, W } = SandSim, s = SandSim.create(seeded()); s.rect(0, 120, W, 8, M.stone); s.rect(20, 60, 6, 60, M.stone); s.rect(26, 60, 80, 5, M.wood);
  const n = s.count(M.wood); for (let i = 0; i < 100; i++) s.step(); assert.equal(s.g[62 * W + 60], M.wood);
  s.rect(26, 60, 1, 5, M.air); for (let i = 0; i < 300; i++) s.step();
  assert.equal(s.count(M.wood), n - 5); assert.equal(s.g[119 * W + 60], M.wood); assert.equal(s.g[114 * W + 60], M.air);
});
test('песок: огонь сжигает дерево, вода превращается в пар', () => {
  const { M } = SandSim, s = SandSim.create(seeded()); s.rect(40, 100, 40, 28, M.wood); s.paint(60, 98, 4, M.fire); for (let i = 0; i < 5000; i++) s.step(); assert.ok(s.count(M.wood) < 20, 'осталось ' + s.count(M.wood));
  s.clear(); s.rect(40, 120, 40, 8, M.water); let steam = 0; for (let i = 0; i < 60; i++) { s.paint(60, 116, 3, M.fire); s.step(); steam = Math.max(steam, s.count(M.steam)); } assert.ok(steam > 5);
});

const fight = (cfg, frames, seed = 3) => {
  const r = seeded(seed), inp = seeded(seed + 50), s = RollbackSim.create({ mode: 'rollback', ping: 180, jitter: 0, delay: 2, ...cfg }, r); let held = 0;
  for (let i = 0; i < frames; i++) { if (i % 9 === 0) held = Math.floor(inp() * 8); s.step(held); const c = Math.min(s.conf, s.f); if (s.snap[c] && s.truths[c]) assert.deepEqual(s.snap[c], s.truths[c], 'рассинхрон на кадре ' + c); }
  return s;
};
test('откат: подтверждённые кадры всегда совпадают с честной игрой', () => {
  for (const c of [{}, { jitter: 100 }, { ping: 300, delay: 0 }, { ping: 0, delay: 0 }]) for (let k = 1; k < 5; k++) fight(c, 1500, k);
  const s = fight({}, 1500); console.log({ rolls: s.rolls, deepest: s.deepest, wrong: s.wrong, f: s.f }); assert.ok(s.rolls > 20 && s.stalls === 0);
});
test('задержка ввода: откатов нет, на ровном пинге нет и зависаний, на скачках есть', () => {
  const a = fight({ mode: 'delay' }, 1500), b = fight({ mode: 'delay', jitter: 120 }, 1500);
  assert.equal(a.rolls, 0); assert.equal(a.stalls, 0); assert.equal(b.rolls, 0); assert.ok(b.stalls > 20);
});

test('режиссёр: фазы идут по кругу, на спаде и отдыхе никто не появляется', () => {
  const s = DirectorSim.create({ mode: 'director', peak: 70, relax: 10 }, seeded(11)); let quiet = 0;
  for (let i = 0; i < 60 * 240; i++) {
    const p = s.phase, n = s.spawned, st = s.stress, e = s.zs.some(z => z.d < 40), a = i / 200; s.step(Math.cos(a), Math.sin(a));
    if ((p === 'fade' || p === 'relax') && s.phase === p) quiet += s.spawned - n;
  }
  console.log(s.log.length, { kills: s.kills, downs: s.downs, t: s.t });
  assert.equal(quiet, 0); assert.ok(s.log.length >= 8); const o = ['peak', 'fade', 'relax', 'build']; s.log.forEach((p, i) => assert.equal(p, o[i % 4]));
});
