// Круг боя: враг бьёт, только если держит жетон. Жетонов меньше, чем врагов.
(() => {
  const W = 360, H = 240, DT = 1 / 60, K = { foes: 8, speed: 96, ring: 72, walk: 58, rush: 112, wind: 0.5, damage: 12, reach: 48 };

  // cfg: { tokens: 1..8, steal: можно ли отобрать жетон }
  function create(cfg, rnd = Math.random) {
    const s = { t: 0, me: { x: W / 2, y: H / 2 + 10, hp: 100, face: 1, run: 0, arm: 0, calm: 0 }, foes: [], cool: 0, hits: 0, kills: 0, downs: 0, down: 0, stolen: 0 };
    const add = far => { const a = rnd() * 6.283, r = far ? 250 : 110; s.foes.push({ x: Math.max(-14, Math.min(W + 14, W / 2 + Math.cos(a) * r)), y: Math.max(20, Math.min(H + 14, H / 2 + Math.sin(a) * r)), st: 'circle', t: 0, rest: 0.6 + rnd() * 1.6, tok: false, hp: 2, spin: rnd() < 0.5 ? 1 : -1, turn: rnd() * 2, run: 0, face: 1, hurt: 0, u: 0, v: 0, arm: 0 }); };
    for (let i = 0; i < K.foes; i++) add(false);
    const held = () => s.foes.reduce((n, f) => n + f.tok, 0);
    const free = f => { f.tok = false; f.st = 'circle'; f.rest = 1 + rnd() * 1.4; };
    // Насколько враг удобно стоит: близко и перед глазами игрока. Меньше значит лучше.
    const worth = f => f.d + ((f.x - s.me.x) * s.me.face < 0 ? 45 : 0);
    s.held = held;
    s.punch = () => {
      if (s.cool > 0 || s.down) return; s.cool = 0.27; s.me.arm = 1; let b = null; for (const f of s.foes) if (f.d < K.reach && (!b || f.d < b.d)) b = f;
      if (!b) return; const m = s.me, x = b.x - m.x, y = b.y - m.y; m.face = x < 0 ? -1 : 1; m.x += x * 0.25; m.y += y * 0.25;
      if (b.tok) free(b); b.st = 'hurt'; b.t = 0.45; b.hurt = 1; b.u = x / b.d * 150; b.v = y / b.d * 150;
      if (--b.hp <= 0) { s.foes.splice(s.foes.indexOf(b), 1); s.kills++; s.fell = { x: b.x, y: b.y }; add(true); }
    };
    s.step = (dx, dy) => {
      s.t += DT; s.cool -= DT; const m = s.me, l = Math.max(1, Math.hypot(dx, dy)); m.arm *= 0.85; m.calm += DT;
      if (s.down > 0) { if ((s.down -= DT) <= 0) { s.down = 0; m.hp = 100; } } else { m.x = Math.max(14, Math.min(W - 14, m.x + dx / l * K.speed * DT)); m.y = Math.max(34, Math.min(H - 8, m.y + dy / l * K.speed * DT)); if (dx || dy) m.run += 0.3; if (dx) m.face = Math.sign(dx); if (m.calm > 2) m.hp = Math.min(100, m.hp + 9 * DT); }
      for (const f of s.foes) {
        const x = m.x - f.x, y = m.y - f.y, d = f.d = Math.hypot(x, y) || 1, ux = x / d, uy = y / d; let vx = 0, vy = 0; f.arm *= 0.86; f.hurt *= 0.86;
        if (f.st === 'hurt') { vx = f.u; vy = f.v; f.u *= 0.9; f.v *= 0.9; if ((f.t -= DT) <= 0) { f.st = 'circle'; f.rest = 0.7 + rnd(); } }
        else if (s.down) { if (f.tok) free(f); vx = -ux * 40 * (d < 95); vy = -uy * 40 * (d < 95); }
        else if (f.st === 'circle') {
          if ((f.turn -= DT) <= 0) { f.turn = 1 + rnd() * 2; f.spin = rnd() < 0.5 ? 1 : -1; }
          const pull = Math.max(-1, Math.min(1, (d - K.ring) / 14)); vx = ux * pull * K.walk - uy * f.spin * 22; vy = uy * pull * K.walk + ux * f.spin * 22; f.rest -= DT;
          if (f.rest <= 0 && d < 112) {                                 // просим право на удар
            if (held() < cfg.tokens) f.tok = true;
            else if (cfg.steal) { const o = s.foes.filter(o => o.tok && o.st === 'rush').sort((a, b) => worth(b) - worth(a))[0]; if (o && worth(f) < worth(o) - 25) { free(o); f.tok = true; s.stolen++; } }
            if (f.tok) f.st = 'rush'; else f.rest = 0.15;
          }
        } else if (f.st === 'rush') { vx = ux * K.rush; vy = uy * K.rush; if (d < 30) { f.st = 'wind'; f.t = K.wind; } }
        else if (f.st === 'wind') { if ((f.t -= DT) <= 0) { f.arm = 1; if (d < 38) { s.hits++; m.hp -= K.damage; m.calm = 0; s.ouch = 1; if (m.hp <= 0) { m.hp = 0; s.down = 1.8; s.downs++; } } free(f); } }
        for (const o of s.foes) if (o !== f) { const a = f.x - o.x, b = f.y - o.y, q = Math.hypot(a, b); if (q < 24 && q > 0.01) { vx += a / q * (24 - q) * 5; vy += b / q * (24 - q) * 5; } }
        if (d < 20) { vx -= ux * 60; vy -= uy * 60; }
        f.x += vx * DT; f.y = Math.max(26, f.y + vy * DT); f.face = x > 0 ? 1 : -1; if (Math.hypot(vx, vy) > 8) f.run += 0.22;
      }
    };
    return s;
  }
  globalThis.CircleSim = { W, H, DT, K, create };
})();
