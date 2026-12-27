// Симуляция клиента и сервера внутри одной страницы: пакеты кладутся в очередь
// и «доходят» через половину пинга. Рисованием занимается netcode.js.
(() => {
  const W = 360, H = 240, R = 11, SPEED = 130, BOT_SPEED = 120, DT = 1 / 60;
  const WALLS = [{ x: 168, y: 78, w: 24, h: 84 }, { x: 272, y: 20, w: 16, h: 58 }, { x: 272, y: 162, w: 16, h: 58 }];
  const PATH = [{ x: 236, y: 34 }, { x: 236, y: 206 }, { x: 326, y: 206 }, { x: 326, y: 34 }];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;

  // Одна и та же функция работает и у клиента, и на сервере. Без этого предсказание не сойдётся.
  function move(p, dx, dy) {
    const l = Math.hypot(dx, dy) || 1, k = (SPEED * DT) / Math.max(1, l);
    let x = clamp(p.x + dx * k, R, W - R), y = clamp(p.y + dy * k, R, H - R);
    for (const w of WALLS) {
      const cx = clamp(x, w.x, w.x + w.w), cy = clamp(y, w.y, w.y + w.h);
      const ox = x - cx, oy = y - cy, d = Math.hypot(ox, oy);
      if (d >= R) continue;
      if (d > 0) { x = cx + (ox / d) * R; y = cy + (oy / d) * R; }
      else if (dx > 0) x = w.x - R; else if (dx < 0) x = w.x + w.w + R;
      else if (dy > 0) y = w.y - R; else y = w.y + w.h + R;
    }
    return { x, y };
  }

  const LEN = PATH.map((p, i) => { const q = PATH[(i + 1) % PATH.length]; return Math.hypot(q.x - p.x, q.y - p.y); });
  const TOTAL = LEN.reduce((a, b) => a + b, 0);
  function botAt(t) {
    let d = (t * BOT_SPEED) % TOTAL;
    for (let i = 0; i < PATH.length; i++) {
      if (d <= LEN[i]) {
        const p = PATH[i], q = PATH[(i + 1) % PATH.length];
        return { x: lerp(p.x, q.x, d / LEN[i]), y: lerp(p.y, q.y, d / LEN[i]) };
      }
      d -= LEN[i];
    }
    return PATH[0];
  }

  // Расстояние от луча до точки и пересечение луча со стеной
  function rayMiss(o, d, p) {
    const t = Math.max(0, (p.x - o.x) * d.x + (p.y - o.y) * d.y);
    return { dist: Math.hypot(o.x + d.x * t - p.x, o.y + d.y * t - p.y), t };
  }
  function rayWall(o, d) {
    let best = Infinity;
    for (const w of WALLS) {
      let a = 0, b = Infinity;
      for (const [s, v, lo, hi] of [[o.x, d.x, w.x, w.x + w.w], [o.y, d.y, w.y, w.y + w.h]]) {
        if (Math.abs(v) < 1e-9) { if (s < lo || s > hi) { a = 1; b = 0; } continue; }
        const t1 = (lo - s) / v, t2 = (hi - s) / v;
        a = Math.max(a, Math.min(t1, t2)); b = Math.min(b, Math.max(t1, t2));
      }
      if (a <= b) best = Math.min(best, a);
    }
    return best;
  }
  function judge(o, d, p) {
    const m = rayMiss(o, d, p);
    return m.dist <= R + 1 && rayWall(o, d) > m.t - R;
  }

  function create(cfg, rnd = Math.random) {
    const start = { x: 60, y: 120 };
    const S = {
      cfg, now: 0, seq: 0,
      server: { me: { ...start }, bot: botAt(0), ack: 0, next: 0, hist: [] },
      client: { me: { ...start }, bot: botAt(0), pending: [], snaps: [], last: null, seenAt: 0 },
      up: [], down: [], fix: 0, results: [],
    };
    const send = (q, msg) => {
      if (rnd() * 100 < cfg.loss && msg.type !== 'result' && msg.type !== 'shot') return;
      const at = S.now + (cfg.ping / 2000) * (0.95 + rnd() * 0.1);
      // Порядок пакетов сохраняем, чтобы не усложнять модель
      msg.at = q.length ? Math.max(at, q[q.length - 1].at) : at;
      q.push(msg);
    };

    S.shoot = (tx, ty) => {
      const o = { ...S.client.me }, l = Math.hypot(tx - o.x, ty - o.y) || 1;
      const d = { x: (tx - o.x) / l, y: (ty - o.y) / l };
      const shot = { type: 'shot', o, d, seen: S.client.seenAt, looked: judge(o, d, S.client.bot), sentAt: S.now };
      send(S.up, shot);
      return shot;
    };

    S.step = (dx, dy) => {
      S.now += DT;
      const { server: sv, client: cl } = S;

      // Клиент: отправить ввод и, если включено предсказание, сразу походить самому
      const cmd = { type: 'cmd', seq: ++S.seq, dx, dy };
      if (cfg.predict) { cl.me = move(cl.me, dx, dy); cl.pending.push(cmd); }
      send(S.up, { ...cmd });

      // Сервер: принять ввод, посчитать мир
      sv.bot = botAt(S.now);
      sv.hist.push({ t: S.now, ...sv.bot });
      while (sv.hist.length && sv.hist[0].t < S.now - 1) sv.hist.shift();
      while (S.up.length && S.up[0].at <= S.now) {
        const m = S.up.shift();
        if (m.type === 'cmd') { sv.me = move(sv.me, m.dx, m.dy); sv.ack = m.seq; continue; }
        let p = sv.bot;
        if (cfg.lagcomp) {
          // Перематываем бота туда, где его видел стрелок
          p = sv.hist.reduce((a, b) => (Math.abs(b.t - m.seen) < Math.abs(a.t - m.seen) ? b : a));
        }
        const hit = judge(m.o, m.d, p);
        const blocked = !judge(m.o, m.d, sv.bot);
        send(S.down, { type: 'result', hit, looked: m.looked, behind: hit && blocked,
          judged: { x: p.x, y: p.y }, real: { ...sv.bot }, gap: Math.hypot(p.x - sv.bot.x, p.y - sv.bot.y),
          off: Math.hypot(sv.bot.x - botAt(m.seen).x, sv.bot.y - botAt(m.seen).y), o: m.o, d: m.d });
      }
      if (S.now >= sv.next) {
        sv.next = Math.max(sv.next + 1 / cfg.tick, S.now);
        send(S.down, { type: 'snap', t: S.now, me: { ...sv.me }, bot: { ...sv.bot }, ack: sv.ack });
      }

      // Клиент: принять снимки мира
      while (S.down.length && S.down[0].at <= S.now) {
        const m = S.down.shift();
        if (m.type === 'result') { S.results.push(m); continue; }
        cl.last = m; cl.snaps.push(m);
        while (cl.snaps.length > 40) cl.snaps.shift();
        const before = cl.me;
        let p = { ...m.me };
        if (cfg.predict) {
          cl.pending = cl.pending.filter(c => c.seq > m.ack);
          // Сверка: берём ответ сервера и заново проигрываем то, что он ещё не видел
          if (cfg.reconcile) for (const c of cl.pending) p = move(p, c.dx, c.dy);
        }
        cl.me = p;
        S.fix = Math.max(S.fix * 0.9, Math.hypot(p.x - before.x, p.y - before.y));
      }

      // Чужой игрок: либо последний снимок, либо плавно между двумя прошлыми
      if (cl.last) {
        if (cfg.interp) {
          const t = Math.min(S.now - cfg.ping / 2000 - 2 / cfg.tick - 0.01, cl.last.t);
          let a = cl.snaps[0], b = a;
          for (const s of cl.snaps) { if (s.t <= t) a = s; b = s; if (s.t > t) break; }
          const k = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0;
          cl.bot = { x: lerp(a.bot.x, b.bot.x, k), y: lerp(a.bot.y, b.bot.y, k) };
          cl.seenAt = lerp(a.t, b.t, k);
        } else { cl.bot = { ...cl.last.bot }; cl.seenAt = cl.last.t; }
      }
    };
    return S;
  }

  globalThis.NetSim = { W, H, R, DT, WALLS, create, botAt, judge, rayWall };
})();
