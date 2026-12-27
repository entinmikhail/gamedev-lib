// Режиссёр по слайдам Майка Бута: стресс игрока переключает четыре фазы.
// Время фазы отдыха в демке короче, чем в игре, иначе ждать пришлось бы полминуты.
(() => {
  const W = 360, H = 176, DT = 1 / 60;
  const K = { speed: 80, slow: 38, fast: 74, range: 84, rate: 0.23, engaged: 62, decay: 11, bite: 0.7, max: 70 };
  const PHASES = { build: 'Нагнетание', peak: 'Пик', fade: 'Спад', relax: 'Отдых' };

  // cfg: { mode: 'director' | 'flat', peak: порог 20..100, relax: секунд отдыха }
  function create(cfg, rnd = Math.random) {
    const s = { t: 0, me: { x: W / 2, y: H / 2 }, hp: 100, down: 0, downs: 0, kills: 0, stress: 0, phase: 'build', pt: 0, zs: [], cool: 0, mob: 5, wander: 1, spawned: 0, shot: null, dead: [], log: [] };
    const go = p => { s.phase = p; s.pt = 0; s.log.push(p); if (p === 'build') { s.mob = 4 + rnd() * 3; s.wander = 0.5; } };
    const stress = v => { s.stress = Math.min(100, s.stress + v); };
    function spawn(side, fast) {
      if (s.zs.length >= K.max) return; const e = side ?? Math.floor(rnd() * 4), r = rnd();
      s.zs.push({ x: e === 0 ? -8 : e === 1 ? W + 8 : r * W, y: e === 2 ? -8 : e === 3 ? H + 8 : r * H, v: (fast ? K.fast : K.slow) * (0.85 + rnd() * 0.3), bite: 0, w: rnd() * 6 }); s.spawned++;
    }
    function threats() {
      if (cfg.mode === 'flat') { if ((s.wander -= DT) <= 0) { s.wander = 0.5; spawn(null, rnd() < 0.5); } return; }
      if (s.phase !== 'build' && s.phase !== 'peak') return;    // на спаде и отдыхе никого не добавляем
      if ((s.wander -= DT) <= 0) { s.wander = 1.1 + rnd(); spawn(null, false); }
      if ((s.mob -= DT) <= 0) { s.mob = 6 + rnd() * 4; const side = Math.floor(rnd() * 4), n = 14 + rnd() * 8; for (let i = 0; i < n; i++) spawn(rnd() < 0.8 ? side : null, true); }
    }
    s.step = (dx, dy) => {
      s.t += DT; s.pt += DT; const m = s.me, l = Math.max(1, Math.hypot(dx, dy));
      if (s.down > 0) { if ((s.down -= DT) <= 0) { s.down = 0; s.hp = 100; } } else { m.x = Math.max(8, Math.min(W - 8, m.x + dx / l * K.speed * DT)); m.y = Math.max(8, Math.min(H - 8, m.y + dy / l * K.speed * DT)); }
      let near = null, nd = 1e9;
      for (const z of s.zs) {
        const x = m.x - z.x, y = m.y - z.y, d = Math.hypot(x, y) || 1; z.d = d; if (d < nd) { nd = d; near = z; }
        const go = d > 13 && !s.down ? 1 : s.down ? -0.6 : 0; z.w += DT * 7; z.x += x / d * z.v * DT * go; z.y += y / d * z.v * DT * go; z.a = Math.atan2(y, x);
        if (d < 16 && !s.down && (z.bite -= DT) <= 0) { z.bite = K.bite; s.hp -= 6; stress(9); s.hurt = 1; if (s.hp <= 0) { s.down = 2.2; s.downs++; stress(100); } }
      }
      for (let i = 0; i < s.zs.length; i++) for (let j = i + 1; j < s.zs.length; j++) { const a = s.zs[i], b = s.zs[j], x = b.x - a.x, y = b.y - a.y, d = Math.hypot(x, y); if (d < 10 && d > 0.01) { const q = (10 - d) / d * 0.3; a.x -= x * q; a.y -= y * q; b.x += x * q; b.y += y * q; } }
      s.shot = null; s.cool -= DT;
      if (near && nd < K.range && s.cool <= 0 && !s.down) {
        s.cool = K.rate; s.shot = { x: near.x, y: near.y }; s.zs.splice(s.zs.indexOf(near), 1); s.kills++; s.dead.push({ x: near.x, y: near.y, t: 1 });
        stress(13 * (1 - nd / K.range));                  // чем ближе убил, тем страшнее
      }
      s.dead = s.dead.filter(d => (d.t -= DT * 1.5) > 0);
      s.engaged = s.zs.some(z => z.d < K.engaged);
      if (!s.engaged) s.stress = Math.max(0, s.stress - K.decay * DT); // рядом кто-то есть: стресс не спадает
      if (s.phase === 'relax' && s.hp < 100 && !s.down) s.hp = Math.min(100, s.hp + 12 * DT);
      if (cfg.mode === 'director') {
        if (s.phase === 'build' && s.stress >= cfg.peak) go('peak');
        else if (s.phase === 'peak' && s.pt > 4) go('fade');
        else if (s.phase === 'fade' && s.stress < cfg.peak * 0.6 && !s.engaged) go('relax');
        else if (s.phase === 'relax' && s.pt > cfg.relax) go('build');
      } else s.hp = s.down || s.engaged ? s.hp : Math.min(100, s.hp + 4 * DT);
      threats();
    };
    s.restart = () => { go('build'); };
    return s;
  }
  globalThis.DirectorSim = { W, H, DT, K, PHASES, create };
})();
