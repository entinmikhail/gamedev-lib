// Физика мини-платформера. Числа взяты из опубликованного Player.cs игры Celeste:
// https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs
// Координаты в пикселях исходной игры, ось Y направлена вниз.
(() => {
  const K = {
    gravity: 900, maxFall: 160, halfGrav: 40,
    maxRun: 90, runAccel: 1000, runReduce: 400, airMult: 0.65,
    jumpSpeed: 105, jumpBoost: 40, varJump: 0.2,
    w: 8, h: 11, dt: 1 / 60,
  };
  const approach = (v, to, d) => (v < to ? Math.min(v + d, to) : Math.max(v - d, to));

  const create = (x, y) => ({
    x, y, vx: 0, vy: 0, ground: false, grace: 0, buffer: 0, varT: 0, varV: 0,
    t: 0, leftAt: null, leftX: 0, leftY: 0, jumped: false, face: 1,
  });

  const hits = (s, x, y, solids) =>
    solids.find(b => x < b.x + b.w && x + K.w > b.x && y < b.y + b.h && y + K.h > b.y);

  // input: {dir: -1|0|1, jump: зажата, pressed: нажата в этом кадре}
  // cfg: {coyote, buffer} в секундах. Возвращает список событий кадра.
  function step(s, input, cfg, solids) {
    const { dt } = K, ev = [];
    s.t += dt;

    // Сердце приёма: на земле таймер полный, в воздухе он тикает.
    if (s.ground) s.grace = cfg.coyote;
    else if (s.grace > 0) s.grace -= dt;

    if (input.pressed) s.buffer = cfg.buffer + dt / 2;
    else if (s.buffer > 0) s.buffer -= dt;

    const mult = s.ground ? 1 : K.airMult;
    const over = Math.abs(s.vx) > K.maxRun && Math.sign(s.vx) === input.dir;
    s.vx = approach(s.vx, K.maxRun * input.dir, (over ? K.runReduce : K.runAccel) * mult * dt);
    if (input.dir) s.face = input.dir;

    if (!s.ground) {
      const soft = Math.abs(s.vy) < K.halfGrav && input.jump ? 0.5 : 1;
      s.vy = approach(s.vy, K.maxFall, K.gravity * soft * dt);
    }
    if (s.varT > 0) {
      s.varT -= dt;
      if (input.jump) s.vy = Math.min(s.vy, s.varV); else s.varT = 0;
    }

    const late = s.leftAt === null ? 0 : s.t - s.leftAt;
    if (s.buffer > 0 && (s.ground || s.grace > 1e-6)) {
      ev.push({ type: 'jump', late: s.ground ? 0 : late, saved: !s.ground, fromBuffer: !input.pressed });
      s.buffer = 0; s.grace = 0; s.varT = K.varJump; s.varV = -K.jumpSpeed;
      s.vy = -K.jumpSpeed; s.vx += K.jumpBoost * input.dir;
      s.ground = false; s.jumped = true;
    } else if (input.pressed && !s.ground && !s.jumped && s.leftAt !== null) {
      ev.push({ type: 'late', late });
    }

    let nx = s.x + s.vx * dt;
    let b = hits(s, nx, s.y, solids);
    if (b) { nx = s.vx > 0 ? b.x - K.w : b.x + b.w; s.vx = 0; }
    s.x = nx;

    const was = s.ground;
    let ny = s.y + s.vy * dt;
    b = hits(s, s.x, ny, solids);
    if (b) {
      if (s.vy >= 0) ny = b.y - K.h; else { ny = b.y + b.h; s.varT = 0; }
      s.vy = 0;
    }
    s.y = ny;
    s.ground = s.vy >= 0 && !!hits(s, s.x, s.y + 0.5, solids);

    if (s.ground) {
      if (!was) ev.push({ type: 'land' });
      s.jumped = false; s.leftAt = null;
    } else if (was && !s.jumped) {
      s.leftAt = s.t; s.leftX = s.x; s.leftY = s.y;
      ev.push({ type: 'leave' });
    }
    return ev;
  }

  globalThis.CoyotePhysics = { K, create, step };
})();
