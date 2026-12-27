// Арена с ботом: видно и то, что рисует клиент, и то, что в этот момент знает сервер.
(() => {
  const N = globalThis.NetSim, { W, H, R } = N;
  const INK = '#22193f', ME = '#e5432a', BOT = '#3b2bb0';

  GDL.demos.netcode = root => {
    root.innerHTML = `
      <div class="stage arena" tabindex="0" aria-label="Арена. WASD или стрелки для бега, нажатие по арене для выстрела."><canvas></canvas><p class="verdict" role="status"></p></div>
      <div class="pads net"><div class="stick" aria-label="Джойстик"><i></i></div><p>Веди джойстик, чтобы бежать. Тапни по синему боту, чтобы выстрелить.</p></div>
      <div class="panel">
        <p class="keys">На клавиатуре: WASD или стрелки, выстрел мышью.</p>
        <dl class="score"><div><dt>Попаданий</dt><dd data-s="hit">0 из 0</dd></div><div><dt>Свой игрок отстаёт</dt><dd data-s="lag">0 мс</dd></div><div><dt>Рывок поправки</dt><dd data-s="fix">0 px</dd></div></dl>
        ${GDL.seg('mode', 'Чем лечим задержку', [['0', 'Ничем'], ['1', 'Предсказание'], ['2', 'И интерполяция'], ['3', 'Всё вместе']])}
        <div class="sliders">
          ${GDL.range('ping', 'Пинг', 0, 400, 200, ' мс', 10)}
          ${GDL.range('loss', 'Потери пакетов', 0, 30, 0, '%')}
          ${GDL.range('tick', 'Снимков мира в секунду', 5, 60, 20, '')}
        </div>
        <div class="row">${GDL.check('predict', 'Предсказание', true)}${GDL.check('reconcile', 'Сверка с сервером', true)}${GDL.check('interp', 'Интерполяция', true)}${GDL.check('lagcomp', 'Компенсация лага', true)}${GDL.check('ghost', 'Показать сервер', true)}</div>
      </div>`;
    const stage = root.querySelector('.stage'), cv = root.querySelector('canvas'), c = cv.getContext('2d');
    const verdict = root.querySelector('.verdict'), stick = root.querySelector('.stick'), knob = stick.firstElementChild;
    const cfg = { ping: 200, loss: 0, tick: 20, predict: true, reconcile: true, interp: true, lagcomp: true };
    const sim = N.create(cfg);
    let ghost = true, joy = { x: 0, y: 0 }, keys = {}, shots = [], fx = [], hit = 0, total = 0, vt = 0, face = 0, acc = 0, last = 0, raf = 0, shown = true, alive = true, ut = 0, fixMax = 0, me = { ...sim.client.me };

    const say = (t, k) => { verdict.textContent = t; verdict.className = 'verdict on ' + k; vt = 3.4; };
    const MODES = [[0, 0, 0, 0], [1, 1, 0, 0], [1, 1, 1, 0], [1, 1, 1, 1]], NAMES = ['predict', 'reconcile', 'interp', 'lagcomp'];

    function tick() {
      const x = (keys.r || 0) - (keys.l || 0) + joy.x, y = (keys.d || 0) - (keys.u || 0) + joy.y;
      if (x || y) face = Math.atan2(y, x);
      sim.step(x, y); fixMax = Math.max(fixMax * 0.985, sim.fix);
      me = sim.client.me;
      while (sim.results.length) {
        const r = sim.results.shift(); total++; if (r.hit) hit++;
        fx.push({ ...r, t: 1.8 });
        const px = Math.round(r.off);
        if (r.hit && r.behind) say(`Попал, хотя на сервере бот уже ушёл с линии на ${px} px. Для него это «убили за углом».`, 'ok');
        else if (r.hit) say('Попал. Сервер согласен.', 'ok');
        else if (r.looked) say(`На экране ты попал, а сервер видел бота на ${px} px дальше. Мимо.`, 'bad');
        else say('Мимо. На твоём экране пуля тоже не долетела до бота.', 'bad');
      }
      shots = shots.filter(s => (s.t -= N.DT) > 0); fx = fx.filter(s => (s.t -= N.DT) > 0);
      if (vt > 0 && (vt -= N.DT) <= 0) verdict.classList.remove('on');
      if ((ut += N.DT) > 0.2) {
        ut = 0; const q = n => root.querySelector(`[data-s=${n}]`);
        q('hit').textContent = `${hit} из ${total}`; q('lag').textContent = `${cfg.predict ? 0 : Math.round(cfg.ping + 500 / cfg.tick)} мс`; q('fix').textContent = `${Math.round(fixMax)} px`;
      }
    }

    function bot(x, y, a, col, dash) {
      c.save(); c.translate(x, y); c.rotate(a);
      if (dash) { c.setLineDash([3, 3]); c.lineWidth = 1.6; c.strokeStyle = col; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke(); c.restore(); return; }
      c.fillStyle = INK; c.beginPath(); c.roundRect(4, -3, 14, 6, 2); c.fill();
      c.fillStyle = 'rgba(34,25,63,.2)'; c.beginPath(); c.ellipse(-1, 3, R, R, 0, 0, 7); c.fill();
      c.fillStyle = col; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.arc(0, 0, R - 3.4, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.roundRect(1.5, -5, 4, 10, 2); c.fill();
      c.restore();
    }
    const ray = (o, d) => { const t = Math.min(N.rayWall(o, d), 460); c.beginPath(); c.moveTo(o.x + d.x * 18, o.y + d.y * 18); c.lineTo(o.x + d.x * t, o.y + d.y * t); c.stroke(); };

    let botA = Math.PI / 2, prev = { ...sim.client.bot };
    function draw() {
      const k = cv.width / W; c.setTransform(k, 0, 0, k, 0, 0);
      c.fillStyle = '#fff1bd'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#ffe48a'; for (let y = 0; y < H; y += 24) for (let x = (y / 24) % 2 ? 24 : 0; x < W; x += 48) c.fillRect(x, y, 24, 24);
      for (const w of N.WALLS) { c.fillStyle = 'rgba(34,25,63,.18)'; c.fillRect(w.x + 4, w.y + 6, w.w, w.h); c.fillStyle = INK; c.beginPath(); c.roundRect(w.x, w.y, w.w, w.h, 4); c.fill(); c.fillStyle = '#4a3b78'; c.beginPath(); c.roundRect(w.x + 3, w.y + 3, w.w - 6, w.h - 10, 3); c.fill(); }
      const b = sim.client.bot, dx = b.x - prev.x, dy = b.y - prev.y; if (Math.hypot(dx, dy) > 0.2) { botA = Math.atan2(dy, dx); } prev = { ...b };
      for (const f of fx) { c.globalAlpha = Math.min(1, f.t); c.fillStyle = f.hit ? 'rgba(229,67,42,.35)' : 'rgba(34,25,63,.14)'; c.beginPath(); c.arc(f.judged.x, f.judged.y, R + 6, 0, 7); c.fill(); c.globalAlpha = 1; }
      if (ghost) { bot(sim.server.bot.x, sim.server.bot.y, 0, BOT, true); bot(sim.server.me.x, sim.server.me.y, 0, ME, true); }
      bot(b.x, b.y, botA, BOT); bot(me.x, me.y, face, ME);
      for (const s of shots) { c.globalAlpha = Math.min(1, s.t * 3); c.strokeStyle = ME; c.lineWidth = 2.4; ray(s.o, s.d); c.globalAlpha = 1; }
      c.font = '600 11px "Golos Text",sans-serif'; c.textAlign = 'center'; c.fillStyle = INK;
      c.fillText('ты', me.x, me.y - 16); c.fillText('бот', b.x, b.y - 16);
      if (ghost) {
        const label = (p, q) => { if (Math.hypot(p.x - q.x, p.y - q.y) > 26) c.fillText('на сервере', Math.max(32, Math.min(W - 32, p.x)), p.y > H - 30 ? p.y - 16 : p.y + 23); };
        label(sim.server.bot, b); label(sim.server.me, me);
      }
    }

    function frame(ts) {
      raf = 0; if (!alive || !shown) return;
      const dt = Math.min(0.1, (ts - last) / 1000 || 0); last = ts; acc += dt;
      while (acc >= N.DT) { tick(); acc -= N.DT; }
      draw(); raf = requestAnimationFrame(frame);
    }
    const wake = () => { if (!raf && alive && shown) raf = requestAnimationFrame(frame); };

    const MAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
    const kd = e => { const k = MAP[e.code]; if (!k || !shown || e.ctrlKey || e.metaKey) return; if (e.target.closest?.('input,textarea')) return; if (e.code.startsWith('Arrow') && !root.contains(document.activeElement)) return; e.preventDefault(); keys[k] = 1; };
    const ku = e => { const k = MAP[e.code]; if (k) keys[k] = 0; };
    const off = () => { keys = {}; joy = { x: 0, y: 0 }; knob.style.transform = ''; };
    addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', off);

    stage.addEventListener('pointerdown', e => {
      const b = cv.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * W, y = ((e.clientY - b.top) / b.height) * H;
      const s = sim.shoot(x, y); face = Math.atan2(s.d.y, s.d.x); shots.push({ ...s, t: 0.5 }); stage.focus({ preventScroll: true });
    });
    let sid = null;
    const drag = e => {
      if (e.pointerId !== sid) return; const b = stick.getBoundingClientRect(), r = b.width / 2;
      let x = (e.clientX - b.left - r) / (r * 0.7), y = (e.clientY - b.top - r) / (r * 0.7); const l = Math.max(1, Math.hypot(x, y)); x /= l; y /= l;
      joy = Math.hypot(x, y) < 0.18 ? { x: 0, y: 0 } : { x, y }; knob.style.transform = `translate(${x * r * 0.55}px,${y * r * 0.55}px)`;
    };
    stick.addEventListener('pointerdown', e => { e.preventDefault(); sid = e.pointerId; try { stick.setPointerCapture(sid); } catch {} drag(e); });
    stick.addEventListener('pointermove', drag);
    for (const n of ['pointerup', 'pointercancel']) stick.addEventListener(n, e => { if (e.pointerId === sid) { sid = null; joy = { x: 0, y: 0 }; knob.style.transform = ''; } });

    let mode = null;
    const ui = GDL.bind(root, v => {
      if (mode !== null && v.mode !== '' && v.mode !== mode) {
        mode = v.mode; const m = MODES[+mode]; hit = total = 0;
        ui.set(Object.fromEntries(NAMES.map((n, i) => [n, !!m[i]]))); return;
      }
      const i = MODES.findIndex(m => m.every((x, j) => !!x === v[NAMES[j]]));
      mode = i < 0 ? '' : String(i); ui.mark('mode', mode);
      if (NAMES.some(n => cfg[n] !== v[n])) hit = total = 0;
      if (cfg.predict !== v.predict) sim.client.pending = [];
      for (const n in cfg) cfg[n] = typeof cfg[n] === 'number' ? +v[n] : v[n];
      root.querySelector('[name=reconcile]').disabled = !v.predict; ghost = v.ghost;
      sim.server.next = Math.min(sim.server.next, sim.now + 1 / cfg.tick);
    });
    ui.set({ mode: '3' }); mode = '3';

    const ro = new ResizeObserver(() => { const r = Math.min(devicePixelRatio || 1, 2); cv.width = cv.clientWidth * r; cv.height = cv.clientHeight * r; draw(); wake(); }); ro.observe(cv);
    const io = new IntersectionObserver(es => { shown = es[es.length - 1].isIntersecting; if (shown) wake(); else off(); }); io.observe(stage);
    return {
      preset: v => ui.set(v), debug: { sim, tick },
      destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', off); },
    };
  };
})();
