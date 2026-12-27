// Перестрелка с четырьмя выключателями лжи. Всё, чем игра подыграла, попадает в журнал.
(() => {
  const W = 360, H = 240, DT = 1 / 60, K = { speed: 88, bullet: 150, damage: 16, total: 12, alive: 5, aim: 0.45 };

  // cfg: { miss: первый выстрел мимо, grace: спасение от смерти, sliver: последние 20% прочнее, pair: стреляют не больше двух }
  function create(cfg, rnd = Math.random) {
    const s = { cfg, t: 0, me: { x: W / 2, y: H - 46, hp: 100, safe: 0, face: 1, run: 0 }, foes: [], shots: [], left: K.total, kills: 0, over: null, log: [], cool: 0, ray: null, spawn: 0.3 };
    const lie = (type, extra) => s.log.push({ t: s.t, type, ...extra });
    s.shoot = (x, y) => {
      if (s.over || s.cool > 0) return; s.cool = 0.24; const m = s.me, d = Math.hypot(x - m.x, y - m.y) || 1, ux = (x - m.x) / d, uy = (y - m.y) / d; m.face = ux < 0 ? -1 : 1;
      let best = null, bd = 420; for (const f of s.foes) { const fx = f.x - m.x, fy = f.y - m.y, a = fx * ux + fy * uy, off = Math.abs(fx * uy - fy * ux); if (a > 0 && off < 15 && a < bd) { bd = a; best = f; } }
      s.ray = { x: m.x, y: m.y, u: m.x + ux * bd, v: m.y + uy * bd, t: 1 };
      if (best && (best.hurt = 0.12, --best.hp <= 0)) { s.foes.splice(s.foes.indexOf(best), 1); s.kills++; if (s.kills === K.total) s.over = 'win'; }
    };
    s.step = (dx, dy) => {
      if (s.over) return; s.t += DT; s.cool -= DT; const m = s.me, l = Math.max(1, Math.hypot(dx, dy)); m.x = Math.max(12, Math.min(W - 12, m.x + dx / l * K.speed * DT)); m.y = Math.max(30, Math.min(H - 8, m.y + dy / l * K.speed * DT)); if (dx || dy) m.run += 0.3; if (dx) m.face = Math.sign(dx);
      if (m.safe > 0) m.safe -= DT;
      if (s.left && s.foes.length < K.alive && (s.spawn -= DT) <= 0) { s.spawn = 0.55; s.left--; const side = rnd() < 0.5; s.foes.push({ x: side ? -10 : W + 10, y: 40 + rnd() * 90, hp: 3, tx: 30 + rnd() * (W - 60), ty: 34 + rnd() * 110, cool: 0.5 + rnd() * 0.8, aim: 0, shots: 0, hurt: 0, run: 0, face: side ? 1 : -1 }); }
      for (const f of s.foes) {
        f.hurt -= DT; f.face = m.x > f.x ? 1 : -1;
        if (f.aim > 0) {
          if ((f.aim -= DT) > 0) continue; f.cool = 0.8 + rnd() * 1.1;
          let a = Math.atan2(m.y - f.y, m.x - f.x) + (rnd() - 0.5) * 0.12, dodge = false; if (!f.shots++ && cfg.miss) { a += (rnd() < 0.5 ? 1 : -1) * 0.42; dodge = true; lie('miss'); }
          s.shots.push({ x: f.x, y: f.y - 8, u: Math.cos(a) * K.bullet, v: Math.sin(a) * K.bullet, dodge }); continue;
        }
        const x = f.tx - f.x, y = f.ty - f.y, d = Math.hypot(x, y); if (d < 5) { f.tx = 30 + rnd() * (W - 60); f.ty = 34 + rnd() * 120; } else { f.x += x / d * 42 * DT; f.y += y / d * 42 * DT; f.run += 0.2; }
        if ((f.cool -= DT) <= 0) { if (cfg.pair && s.foes.filter(o => o.aim > 0).length >= 2) { if (!f.held) { f.held = 1; lie('pair'); } f.cool = 0.4; } else { f.held = 0; f.aim = K.aim; } }
      }
      s.shots = s.shots.filter(b => {
        b.x += b.u * DT; b.y += b.v * DT; if (b.x < -9 || b.y < -9 || b.x > W + 9 || b.y > H + 9) return false;
        if (Math.hypot(b.x - m.x, b.y - (m.y - 12)) > 11) return true; if (m.safe > 0) return false;
        let dmg = K.damage; if (cfg.sliver && m.hp <= 20) { dmg /= 2; lie('sliver'); }
        s.hit = 1;
        if (m.hp - dmg <= 0 && cfg.grace && !s.graced) { s.graced = true; m.hp = 1; m.safe = 1.5; lie('grace'); return false; }
        m.hp -= dmg; if (m.hp <= 0) { m.hp = 0; s.over = 'lose'; } return false;
      });
    };
    return s;
  }
  globalThis.LiesSim = { W, H, DT, K, create };
})();
