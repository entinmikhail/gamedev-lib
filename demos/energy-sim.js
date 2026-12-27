// Толпа игроков в мобильной игре с энергией. Модель придуманная: она показывает, какие силы тянут
// в разные стороны, а не предсказывает удержание настоящей игры. Один шаг равен одному часу.
(() => {
  const N = 150, DAYS = 30, HOURS = DAYS * 24;

  // cfg: { on, cap, regen (минут на единицу), content (уровней в игре) }. Один уровень стоит одну единицу.
  function create(cfg, rnd = Math.random) {
    const people = Array.from({ length: N }, () => ({
      want: 5 + rnd() * 17, active: 0.1 + rnd() * 0.08, energy: cfg.cap,
      habit: 0.2, mood: 1, tired: 0, done: 0, play: 0, out: null, outAt: 0,
    }));
    const s = { hour: 0, people, curve: [1], visits: 0, gone: { burn: 0, angry: 0, done: 0, life: 0 } };
    const leave = (p, why) => { p.out = why; p.outAt = s.hour; s.gone[why]++; };

    function visit(p) {
      s.visits++; p.play = 1;
      const want = Math.max(2, Math.round(p.want * (0.7 + rnd() * 0.6)));
      const have = cfg.on ? Math.floor(p.energy) : Infinity;
      if (have < 2) { p.mood -= 0.08; return; }              // пришёл, а играть нельзя
      const n = Math.min(want, have, cfg.content - p.done);
      p.done += n; if (cfg.on) p.energy -= n;
      p.tired += Math.max(0, n - 7) * 0.015;                 // длинный присест утомляет
      const cut = (want - n) / want;
      if (n < want) { p.habit = Math.min(1, p.habit + 0.07); p.mood -= Math.max(0, cut - 0.5) * 0.12; }
      else p.habit = Math.min(1, p.habit + 0.02);
      if (p.done >= cfg.content) leave(p, 'done');
      else if (p.tired > 1) leave(p, 'burn');
    }

    s.step = () => {
      if (s.hour >= HOURS) return false;
      const h = s.hour++ % 24;
      for (const p of people) {
        if (p.out) continue;
        p.play *= 0.5;
        p.energy = Math.min(cfg.cap, p.energy + 60 / cfg.regen);
        if (h >= 8 && h < 24 && rnd() < p.active + p.habit * 0.16) visit(p);
        if (p.out) continue;
        if (p.mood <= 0) leave(p, 'angry');
        else if (h === 23) {
          p.tired *= 0.8; p.mood = Math.min(1, p.mood + 0.11); p.habit *= 0.94;
          if (rnd() < 0.012 * (1.4 - p.habit)) leave(p, 'life');
        }
      }
      if (h === 23) s.curve.push(s.alive() / N);
      return true;
    };
    s.alive = () => people.reduce((n, p) => n + !p.out, 0);
    return s;
  }
  globalThis.EnergySim = { N, DAYS, HOURS, create };
})();
