// Файтинг на целых числах и сетевая прослойка. step() ничего не знает о сети и не использует случайность,
// поэтому любой кадр можно проиграть заново и получить то же самое.
(() => {
  const L = 1, R = 2, P = 4, FIELD = 360, MS = 1000 / 60;
  const K = { speed: 2, startup: 8, active: 3, recovery: 13, reach: 46, near: 26, stun: 20, block: 10, max: 10 };

  // Состояние: два бойца и счёт. act: 0 стоит, 1 удар, 2 получил, 3 блок. t: кадр внутри действия.
  const begin = () => ({ a: { x: 120, act: 0, t: 0, held: 0, hit: 0, mv: 0 }, b: { x: 240, act: 0, t: 0, held: 0, hit: 0, mv: 0 }, sa: 0, sb: 0 });

  function step(s, ia, ib) {
    const n = { a: { ...s.a }, b: { ...s.b }, sa: s.sa, sb: s.sb };
    for (const [me, inp] of [[n.a, ia], [n.b, ib]]) {
      const dir = (inp & R ? 1 : 0) - (inp & L ? 1 : 0); me.mv = 0;
      if (me.act) { me.t++; const len = [0, K.startup + K.active + K.recovery, K.stun, K.block][me.act]; if (me.t >= len) { me.act = 0; me.t = 0; } }
      if (!me.act) { if (inp & P && !(me.held & P)) { me.act = 1; me.t = 0; me.hit = 0; } else { me.x += dir * K.speed; me.mv = dir; } }
      me.held = inp;
    }
    const strike = (me, foe, away) => {
      if (me.act !== 1 || me.hit || me.t < K.startup || me.t >= K.startup + K.active || n.b.x - n.a.x > K.reach) return 0;
      me.hit = 1; if (foe.act === 2) return 0;
      const block = !foe.act && foe.mv === away; foe.act = block ? 3 : 2; foe.t = 0; return block ? 0 : 1;
    };
    const pa = strike(n.a, n.b, 1), pb = strike(n.b, n.a, -1); n.sa += pa; n.sb += pb;
    if (n.a.act === 2) n.a.x -= Math.max(0, 5 - (n.a.t >> 2)); if (n.b.act === 2) n.b.x += Math.max(0, 5 - (n.b.t >> 2));
    if (n.a.act === 3) n.a.x -= 1; if (n.b.act === 3) n.b.x += 1;
    n.a.x = Math.max(20, Math.min(FIELD - 20 - K.near, n.a.x)); n.b.x = Math.max(20 + K.near, Math.min(FIELD - 20, n.b.x));
    const over = K.near - (n.b.x - n.a.x); if (over > 0) { const h = over >> 1; n.a.x -= h; n.b.x += over - h; if (n.a.x < 20) { n.b.x += 20 - n.a.x; n.a.x = 20; } if (n.b.x > FIELD - 20) { n.a.x -= n.b.x - FIELD + 20; n.b.x = FIELD - 20; } }
    return n;
  }

  // cfg: { mode: 'delay' | 'rollback', ping, jitter (мс), delay (кадров задержки ввода при откате) }
  function create(cfg, rnd = Math.random) {
    const mine = [], theirs = [], known = [], used = [], snap = [begin()], truth = [begin()], mail = [];
    const s = { f: 0, now: 0, state: snap[0], truth: truth[0], stalled: 0, stalls: 0, rolls: 0, deepest: 0, wrong: 0, conf: 0, strip: [], ghost: null, snap, known, used, mine, theirs, truths: truth };
    const oneWay = () => cfg.ping / 2 / MS;
    s.inputDelay = () => (cfg.mode === 'delay' ? Math.ceil(oneWay()) + 1 : cfg.delay);
    const guess = k => (k < s.conf ? known[k] : s.conf ? known[s.conf - 1] : 0);   // соперник держит то же, что держал

    const ai = { t: 0, inp: 0 };
    function bot() {
      const w = s.truth, gap = w.b.x - w.a.x;
      if (--ai.t <= 0) {
        const r = rnd(); ai.t = 8 + rnd() * 22;
        if (gap > 90) ai.inp = r < 0.8 ? L : r < 0.9 ? R : 0;
        else if (gap > K.reach) ai.inp = r < 0.5 ? L : r < 0.75 ? R : r < 0.9 ? L | P : 0;
        else { ai.inp = r < 0.55 ? P : r < 0.85 ? R : 0; if (ai.inp & P) ai.t = 5; }
        if (w.b.x > FIELD - 40 && ai.inp === R) ai.inp = L;
      }
      return ai.inp;
    }
    function put(arr, at, v) { while (arr.length < at) arr.push(arr.length ? arr[arr.length - 1] : 0); if (arr.length === at) arr.push(v); }

    s.step = local => {
      s.now++;
      for (let i = mail.length - 1; i >= 0; i--) if (mail[i].at <= s.now) { known[mail[i].k] = mail[i].v; mail.splice(i, 1); }
      let bad = -1; s.ghost = null;
      while (known[s.conf] !== undefined) { const k = s.conf++; if (k < s.f && used[k] !== known[k]) { s.wrong++; if (s.strip[k]) s.strip[k] = 2; if (bad < 0) bad = k; } else if (s.strip[k] === 1) s.strip[k] = 0; }
      if (bad >= 0) {
        // Откат: старое состояние и все кадры до настоящего заново, за один шаг
        const was = s.state; let st = snap[bad];
        for (let k = bad; k < s.f; k++) { used[k] = guess(k); st = step(st, mine[k], used[k]); snap[k + 1] = st; }
        s.state = st; s.rolls++; s.depth = s.f - bad; s.deepest = Math.max(s.deepest, s.depth);
        if (was.b.x !== st.b.x || was.b.act !== st.b.act) s.ghost = was.b;
      }
      const wait = cfg.mode === 'delay' ? s.f >= s.conf && s.f >= s.inputDelay() : s.f - s.conf >= K.max;
      if (wait) { s.stalled++; s.stalls++; return false; }
      s.stalled = 0;
      const D = s.inputDelay(), f = s.f, from = theirs.length;
      put(mine, f + D, local); put(theirs, f + D, bot());
      for (let k = from; k < theirs.length; k++) mail.push({ k, v: theirs[k], at: s.now + oneWay() + rnd() * cfg.jitter / MS });
      const right = f < s.conf; used[f] = guess(f); s.strip[f] = right ? 0 : 1;
      s.state = snap[f + 1] = step(s.state, mine[f], used[f]);
      s.truth = truth[f + 1] = step(truth[f], mine[f], theirs[f]);
      s.f++; delete snap[f - 60]; delete truth[f - 60];
      return true;
    };
    return s;
  }
  globalThis.RollbackSim = { L, R, P, K, FIELD, MS, begin, step, create };
})();
