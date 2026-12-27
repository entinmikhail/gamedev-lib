// Сто путников идут от башни к башне. Рельеф решает, свернут ли они с дороги. Вид сверху.
// Модель простая: 80 человек держатся дороги, 20 бродят сами, как в рассказе про тесты Zelda.
(() => {
  const W = 360, H = 220, N = 100, TOWERS = [{ x: 24, y: 112 }, { x: 184, y: 108 }, { x: 338, y: 112 }], CELL = 20;
  // r: радиус подножия, climb: доля желающих лезть, call: кого манит издалека, view: как далеко видно сверху
  const KINDS = { big: { r: 30, climb: 0.45, call: 0.34, view: 125 }, mid: { r: 20, climb: 0.4, call: 0, view: 85 }, small: { r: 9, climb: 0.85, call: 0, view: 0 }, box: { r: 20, climb: 0, call: 0, view: 0 } };
  const FINDS = [[70, 34], [112, 186], [150, 30], [160, 196], [222, 40], [236, 178], [290, 30], [300, 192], [60, 170], [262, 98]].map(([x, y]) => ({ x, y }));

  function create(things, rnd = Math.random) {
    const seen = new Map(), s = { t: 0, found: new Set(), people: [], left: N };
    const free = () => ({ x: 20 + rnd() * (W - 40), y: 16 + rnd() * (H - 32) });
    for (let i = 0; i < N; i++) {
      const bold = rnd(), p = { x: TOWERS[0].x + rnd() * 6, y: TOWERS[0].y + (rnd() - 0.5) * 10, v: 0.62 + rnd() * 0.3, next: 1, plan: [], met: new Set(), side: rnd() < 0.5 ? 1 : -1, wait: i * 2.2, far: 0, done: false, over: null, been: new Set(), age: 0 };
      if (i % 5 === 0) p.plan = [free(), free()];
      // Большая гора видна отовсюду: часть людей решает сначала дойти до неё
      const big = things.filter(o => KINDS[o.kind].call); if (big.length && bold < KINDS.big.call * Math.min(2, big.length)) p.plan.push(big[Math.floor(rnd() * big.length)]);
      s.people.push(p);
    }
    s.step = () => {
      s.t++;
      for (const p of s.people) {
        if (p.done || p.wait-- > 0) continue; p.age++;
        const goal = p.plan[0] || TOWERS[p.next]; let dx = goal.x - p.x, dy = goal.y - p.y; const d = Math.hypot(dx, dy) || 1;
        const lid = p.plan.length && !goal.kind && things.find(o => p.over !== o && Math.hypot(o.x - goal.x, o.y - goal.y) < KINDS[o.kind].r); // цель оказалась внутри скалы
        if (d < 7 || (goal.kind && d < 9) || (lid && d < KINDS[lid.kind].r * 2 + 6)) {
          if (p.plan.length) { const g = p.plan.shift(); const i = FINDS.indexOf(g); if (i >= 0) s.found.add(i); } else if (++p.next >= TOWERS.length) { p.done = true; s.left--; continue; }
          continue;
        }
        dx /= d; dy /= d; let speed = p.v;
        for (const o of things) {
          const k = KINDS[o.kind], ox = o.x - p.x, oy = o.y - p.y, od = Math.hypot(ox, oy) || 0.01;
          if (od > k.r + 5) continue;
          if (o === goal) p.over = o;
          if (!p.met.has(o)) { p.met.add(o); o === goal || rnd() < k.climb ? p.over = o : p.side = rnd() < 0.5 ? 1 : -1; }
          if (p.over === o) {
            speed *= 0.6;
            if (od < k.r * 0.35 && k.view && !p.been.has(o)) {         // с вершины видно то, что было скрыто
              p.been.add(o); const news = FINDS.filter(f => !p.been.has(f) && Math.hypot(f.x - o.x, f.y - o.y) < k.view);
              if (news.length && p.plan.length < 3 && rnd() < 0.75) { const f = news[Math.floor(rnd() * news.length)]; p.been.add(f); p.plan.unshift(f); }
            }
          } else if (ox * dx + oy * dy > 0) {                         // обходим вдоль подножия
            const tx = -oy / od * p.side, ty = ox / od * p.side, push = od < k.r ? 0.9 : 0; dx = tx - ox / od * push; dy = ty - oy / od * push;
            const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
            if (k.r > 15 && od < k.r + 3 && !p.been.has(o) && rnd() < 0.02) { p.been.add(o); const f = FINDS.find(f => !p.been.has(f) && Math.hypot(f.x - o.x, f.y - o.y) < k.r + 45); if (f && o.kind !== 'box') { p.been.add(f); p.plan.unshift(f); } }
          }
        }
        if (p.over && Math.hypot(p.over.x - p.x, p.over.y - p.y) > KINDS[p.over.kind].r + 6) p.over = null;
        p.x = Math.max(4, Math.min(W - 4, p.x + dx * speed)); p.y = Math.max(6, Math.min(H - 4, p.y + dy * speed));
        p.far = Math.max(p.far, Math.abs(p.y - 110));
        // Застрял между двумя холмами: лезем на ближний, а если это скала, пробуем другую сторону
        if (p.age % 40 === 0) { if (p.mark && Math.hypot(p.x - p.mark[0], p.y - p.mark[1]) < 4) { p.side *= -1; p.over = things.find(o => KINDS[o.kind].climb && Math.hypot(o.x - p.x, o.y - p.y) < KINDS[o.kind].r + 6) || null; } p.mark = [p.x, p.y]; }
        if (p.age > 2600) { p.done = true; s.left--; }
        const c = Math.floor(p.y / CELL) * 18 + Math.floor(p.x / CELL); if (p.cell !== c) { p.cell = c; seen.set(c, (seen.get(c) || 0) + 1); }
      }
      return s.left > 0;
    };
    s.spread = () => { let n = 0; for (const v of seen.values()) n += v >= 4; return n / (18 * 11); };
    s.strayed = () => s.people.filter(p => p.far > 34).length / N;
    return s;
  }
  globalThis.TriSim = { W, H, N, TOWERS, KINDS, FINDS, create };
})();
