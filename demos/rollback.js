// Драка с ботом через плохую сеть. Всё, что видно, это твой экран, а призрак показывает отменённую догадку.
(() => {
  const N = globalThis.RollbackSim, { K, FIELD } = N, W = 360, H = 200, FLOOR = 142, SIZE = 3.1, INK = '#22193f';

  GDL.demos.rollback = root => {
    root.innerHTML = `
      <div class="stage game" tabindex="0" aria-label="Файтинг против бота. A и D для шага, J для удара."><canvas></canvas><p class="verdict" role="status"></p></div>
      <div class="pads"><div><button type="button" class="pad" data-k="l" aria-label="Назад">${GDL.arrow(180)}</button><button type="button" class="pad" data-k="r" aria-label="Вперёд">${GDL.arrow(0)}</button></div><button type="button" class="pad jump" data-k="p">Удар</button></div>
      <div class="panel">
        <p class="keys">На клавиатуре: A и D или стрелки, удар J или пробел. Шаг назад блокирует удар.</p>
        ${GDL.seg('mode', 'Как игра ждёт соперника', [['delay', 'Задержка ввода'], ['rollback', 'Откат']])}
        <dl class="score"><div><dt>Твоя кнопка сработает через</dt><dd data-s="lag">0 мс</dd></div><div><dt>Откатов</dt><dd data-s="rolls">0</dd></div><div><dt>Зависаний</dt><dd data-s="stalls">0</dd></div></dl>
        <div class="sliders">
          ${GDL.range('ping', 'Пинг', 0, 400, 180, ' мс', 10)}
          ${GDL.range('jitter', 'Скачки пинга', 0, 150, 0, ' мс', 10)}
          ${GDL.range('delay', 'Задержка ввода при откате', 0, 8, 2, ' кадра')}
        </div>
        <div class="row">${GDL.check('ghost', 'Показать отменённые догадки', true)}${GDL.check('slow', 'Замедлить вчетверо', false)}</div>
      </div>`;
    const V = GDL.verdict(root), cfg = { mode: 'delay', ping: 180, jitter: 0, delay: 2 };
    let sim = N.create(cfg), v = {}, S = null, ghosts = [], sparks = [], t = 0, prev = sim.state, stallShow = 0, hits = [0, 0], freezes = 0, was = false;

    const reset = () => { sim = N.create(cfg); prev = sim.state; ghosts = []; sparks = []; hits = [0, 0]; freezes = 0; was = false; };
    const put = () => { const q = n => root.querySelector(`[data-s=${n}]`); q('lag').textContent = `${Math.round(sim.inputDelay() * N.MS)} мс`; q('rolls').textContent = sim.rolls; q('stalls').textContent = freezes; };
    function tick() {
      t++; V.tick(1 / 60); const h = S?.held || {};
      const ok = sim.step((h.l ? N.L : 0) | (h.r ? N.R : 0) | (h.p ? N.P : 0)), s = sim.state;
      if (!ok && !was) freezes++; was = !ok; stallShow = ok ? Math.max(0, stallShow - 1) : 12;
      if (sim.ghost) ghosts.push({ ...sim.ghost, t: 1, d: sim.depth });
      ghosts = ghosts.filter(g => (g.t -= 0.045) > 0).slice(-4);
      if (s.sa > hits[0]) { sparks.push({ x: s.b.x - 10, t: 1 }); }
      if (s.sb > hits[1]) { sparks.push({ x: s.a.x + 10, t: 1 }); }
      if (s.sa < hits[0]) V.say('Удар был, а потом его отменили: игра узнала, что соперник сделал другое.', 'bad', 4);
      hits = [s.sa, s.sb]; sparks = sparks.filter(p => (p.t -= 0.08) > 0);
      prev = s; if (t % 10 === 0) put();
    }

    function fighter(c, p, face, coat, scarf, outline) {
      const punch = p.act === 1, arm = punch ? (p.t < K.startup ? 0 : p.t < K.startup + K.active + 3 ? 1 : Math.max(0, 1 - (p.t - K.startup - K.active - 3) / 8)) : 0;
      GDL.fox(c, { x: p.x + (punch && arm ? face * 4 * arm : 0), y: FLOOR, face, size: SIZE, coat, scarf, outline, run: p.mv ? p.x * 0.16 : 0, arm, windup: punch && p.t < K.startup ? p.t / K.startup : 0, lean: p.act === 2 ? -0.35 : p.act === 3 ? -0.12 : arm * 0.14, flash: p.act === 2 && p.t < 5 && !outline });
      if (p.act === 3 && !outline) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(p.x, FLOOR - 26, 28, face > 0 ? -1 : 2.14, face > 0 ? 1 : 4.14); c.stroke(); }
    }
    function draw() {
      const c = S?.c || root.querySelector('canvas').getContext('2d'), cw = c.canvas.width, ch = c.canvas.height, k = Math.min(cw / W, ch / H);
      c.setTransform(k, 0, 0, k, (cw - W * k) / 2, (ch - H * k) / 2);
      const L = -(cw / k - W) / 2, FW = cw / k, T = -(ch / k - H) / 2, FH = ch / k, s = sim.state;
      c.fillStyle = '#9fd4ff'; c.fillRect(L, T, FW, FH);
      c.fillStyle = '#fff4dc'; c.beginPath(); c.arc(W / 2, 92, 46, 0, 7); c.fill();
      c.fillStyle = '#6fb1ee'; c.beginPath(); c.moveTo(L, FLOOR); c.lineTo(L, 104); for (let i = 0; i <= 8; i++) c.lineTo(L + FW * i / 8, i % 2 ? 84 + (i * 7) % 16 : 112); c.lineTo(L + FW, FLOOR); c.fill();
      c.fillStyle = '#1b3d7a'; c.fillRect(L, FLOOR, FW, FH); c.fillStyle = '#2b59a8'; c.fillRect(L, FLOOR, FW, 6);
      for (const x of [14, FIELD - 20]) { c.fillStyle = '#e5432a'; c.fillRect(x, 88, 6, FLOOR - 88); }
      if (v.ghost) for (const g of ghosts) { c.globalAlpha = g.t; fighter(c, g, -1, null, null, '#e5432a'); c.globalAlpha = 1; }
      fighter(c, s.b, -1, '#3b2bb0', '#ffcf33'); fighter(c, s.a, 1, '#d23a22', '#fff');
      for (const p of sparks) { c.globalAlpha = p.t; c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 14; i++) { const r = (i % 2 ? 7 : 18) * (1.4 - p.t * 0.6), a = i * 0.4488; c.lineTo(p.x + Math.cos(a) * r, FLOOR - 24 + Math.sin(a) * r); } c.fill(); c.globalAlpha = 1; }
      c.font = '400 20px "Dela Gothic One",sans-serif'; c.textAlign = 'center'; c.fillStyle = INK; c.fillText(`${s.sa} : ${s.sb}`, W / 2, 40);
      c.font = '600 11px "Golos Text",sans-serif'; c.fillText('ты', s.a.x, FLOOR - 58); c.fillText('бот', s.b.x, FLOOR - 58);
      if (v.ghost && ghosts.length) { const g = ghosts[ghosts.length - 1]; if (Math.abs(g.x - s.b.x) > 14) { c.globalAlpha = g.t; c.fillStyle = '#b32a14'; c.fillText('догадка', g.x, FLOOR - 68); c.globalAlpha = 1; } }
      if (stallShow) { c.fillStyle = 'rgba(34,25,63,.55)'; c.fillRect(L, T, FW, FH); c.fillStyle = '#fff'; c.font = '600 15px "Golos Text",sans-serif'; c.fillText('Жду соперника…', W / 2, 100); }
      // Лента кадров
      const n = 84, y = 181, cell = (W - 24) / n, COL = ['#8fc7ff', '#fff', '#ff6a4d'], a = Math.max(0, sim.f - n);
      for (let i = a; i < sim.f; i++) { const st = sim.strip[i] ?? 0; c.fillStyle = COL[st]; c.fillRect(12 + (i - a) * cell, y, cell - 0.8, 9); }
      c.font = '600 10px "Golos Text",sans-serif'; c.textAlign = 'left'; let x = 12;
      for (const [i, name] of [[0, 'ввод известен'], [1, 'догадка'], [2, 'догадка неверна, пересчитали']]) { c.fillStyle = COL[i]; c.fillRect(x, y - 13, 7, 7); c.fillStyle = '#fff'; c.fillText(name, x + 11, y - 6.5); x += c.measureText(name).width + 22; }
    }
    S = GDL.stage(root, { dt: 1 / 60, tick, draw, speed: () => (v.slow ? 0.25 : 1), map: { KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyJ: 'p', Space: 'p' } });
    const ui = GDL.bind(root, n => {
      const redo = ['mode', 'ping', 'jitter', 'delay'].some(x => cfg[x] !== n[x]); v = n;
      for (const x in cfg) cfg[x] = n[x];
      const d = root.querySelector('[name=delay]'), o = d.parentElement.querySelector('output'); d.disabled = n.mode === 'delay'; o.textContent = `${n.delay} ${GDL.plural(n.delay, 'кадр', 'кадра', 'кадров')}`;
      if (redo) { reset(); put(); }
    });
    ui.set({}); put();
    return { preset: o => ui.set(o), debug: { get sim() { return sim; }, tick, draw }, destroy: S.destroy };
  };
})();
