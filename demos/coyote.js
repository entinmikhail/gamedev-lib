// Мини-платформер. Физика в coyote-physics.js, уровень в coyote-level.js, здесь управление и картинка.
(() => {
  const P = globalThis.CoyotePhysics, L = globalThis.CoyoteLevel, K = P.K;
  const INK = '#2a1430';

  function fox(c, s, run, squash) {
    c.save(); c.translate(s.x + K.w / 2, s.y + K.h); c.scale(s.face, 1);
    c.scale(1 + squash * 0.25, 1 - squash * 0.25);
    const leg = s.ground ? Math.sin(run) * 2.4 : 2;
    c.strokeStyle = INK; c.lineWidth = 2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-2, -3.5); c.lineTo(-2 - leg, -0.8); c.moveTo(2, -3.5); c.lineTo(2 + leg, -0.8); c.stroke();
    const tail = Math.sin(run * 0.5) * 1.5 - s.vy * 0.02;
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-3, -5); c.quadraticCurveTo(-10, -4 + tail, -12, -10 + tail); c.quadraticCurveTo(-5, -11 + tail, -3, -7); c.fill();
    c.fillStyle = '#3b2bb0'; c.beginPath(); c.roundRect(-4.2, -9, 8.4, 7, 3); c.fill();
    c.beginPath(); c.moveTo(-3.5, -12); c.lineTo(-3.4, -16.5); c.lineTo(0, -14); c.lineTo(3, -16.5); c.lineTo(4.5, -12); c.quadraticCurveTo(8, -9.5, 7.5, -8.6); c.quadraticCurveTo(2, -6, -3, -7.6); c.closePath(); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(7.5, -8.6); c.quadraticCurveTo(2, -6, -2, -7.8); c.quadraticCurveTo(3, -9, 7.6, -9.2); c.fill();
    c.fillStyle = '#ffcf33'; c.beginPath(); c.arc(2.8, -11, 0.95, 0, 7); c.fill();
    c.restore();
  }

  GDL.demos.coyote = root => {
    root.innerHTML = `
      <div class="stage game" tabindex="0" aria-label="Мини-платформер. Стрелки для бега, пробел для прыжка."><canvas></canvas><p class="verdict" role="status"></p></div>
      <div class="pads"><div><button type="button" class="pad" data-k="left" aria-label="Влево">${GDL.arrow(180)}</button><button type="button" class="pad" data-k="right" aria-label="Вправо">${GDL.arrow(0)}</button></div><button type="button" class="pad jump" data-k="jump">Прыжок</button></div>
      <div class="panel">
        <p class="keys">На клавиатуре: стрелки или A и D, пробел для прыжка. Нажми позже, чем кажется правильным.</p>
        <dl class="score"><div><dt>Прыжков спасено</dt><dd data-s="saved">0</dd></div><div><dt>Опоздал</dt><dd data-s="late">0</dd></div><div><dt>Падений</dt><dd data-s="falls">0</dd></div></dl>
        <div class="open">
          <div class="sliders">
            ${GDL.range('coyote', 'Coyote Time', 0, 300, 100, ' мс', 10)}
            ${GDL.range('buffer', 'Буфер прыжка', 0, 200, 80, ' мс', 10)}
          </div>
          <div class="row">${GDL.check('zone', 'Показать окно', true)}${GDL.check('slow', 'Замедлить вчетверо', false)}<button type="button" class="btn" data-blind>Проверить себя вслепую</button></div>
        </div>
        <div class="blind" hidden><p>Я спрятал настройки и сам решил, включён ли Coyote Time. Попрыгай с самых краёв и ответь.</p><div class="row"><button type="button" class="btn" data-guess="1">Включён</button><button type="button" class="btn" data-guess="0">Выключен</button></div></div>
        <p class="answer" role="status"></p>
      </div>`;
    const stage = root.querySelector('.stage'), cv = root.querySelector('canvas'), c = cv.getContext('2d');
    const verdict = root.querySelector('.verdict'), answer = root.querySelector('.answer');
    const key = { left: 0, right: 0, jump: 0 }; let pressed = false, blind = null;
    const score = { saved: 0, late: 0, falls: 0 };
    let cfg = {}, s = P.create(L.start.x, L.start.y), spawn = { ...L.start }, camX = 0, run = 0, squash = 0, acc = 0, last = 0;
    let marks = [], trail = [], won = { flag: false, star: false }, shown = true, alive = true, raf = 0, vt = 0, hold = 0;
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

    const say = (t, kind) => { verdict.textContent = t; verdict.className = 'verdict on ' + kind; vt = 2.6; };
    const put = () => { for (const k in score) root.querySelector(`[data-s=${k}]`).textContent = score[k]; };

    function tick() {
      const input = { dir: Math.sign(key.right - key.left), jump: !!key.jump, pressed };
      pressed = false;
      if (hold > 0) { hold -= K.dt; return; }
      const use = blind ? { coyote: blind.on ? 0.1 : 0, buffer: 0 } : { coyote: cfg.coyote / 1000, buffer: cfg.buffer / 1000 };
      for (const e of P.step(s, input, use, L.solids)) {
        if (e.type === 'jump') {
          squash = -1;
          if (e.saved) {
            score.saved++; marks.push({ x: s.leftX, y: s.leftY, x2: s.x, y2: s.y, ok: true, t: 5 });
            if (!blind) say(`Прыжок через ${Math.round(e.late * 1000)} мс после края. Сработал.`, 'ok');
          } else if (e.fromBuffer && !blind) say('Нажал до приземления. Прыжок взят из буфера.', 'ok');
          put();
        }
        if (e.type === 'late' && e.late < 0.45) {
          score.late++; put(); marks.push({ x: s.leftX, y: s.leftY, x2: s.x, y2: s.y, ok: false, t: 5 });
          if (!blind) say(`Нажал через ${Math.round(e.late * 1000)} мс после края. Поздно.`, 'bad');
        }
        if (e.type === 'land') { squash = 1; const b = L.solids.find(b => s.x + K.w > b.x && s.x < b.x + b.w); if (b) spawn = { x: Math.max(b.x + 6, 24), y: b.y - K.h }; }
      }
      if (s.x < 0) { s.x = 0; s.vx = 0; }
      if (s.x > L.width - K.w) { s.x = L.width - K.w; s.vx = 0; }
      if (s.y > 230) { score.falls++; put(); s = P.create(spawn.x, spawn.y); trail = []; hold = 0.15; }
      if (!won.flag && s.x > L.flag) { won.flag = true; say('Дошёл до флага! Дальше пропасть, которую без Coyote Time не взять.', 'ok'); vt = 5; }
      if (!won.star && s.x > L.star - 6) { won.star = true; say('Звезда твоя. Без Coyote Time сюда не допрыгнуть.', 'ok'); vt = 5; }
      if (s.ground) run += Math.abs(s.vx) * K.dt * 0.32;
      trail.push(s.x + 4, s.y + 6); if (trail.length > 90) trail.splice(0, 2);
      squash *= 0.82; if (vt > 0 && (vt -= K.dt) <= 0) verdict.classList.remove('on');
      marks = marks.filter(m => (m.t -= K.dt) > 0);
    }

    function draw() {
      const W = cv.width, H = cv.height, k = H / 160, vw = W / k;
      const want = Math.max(0, Math.min(L.width - vw, s.x - vw * 0.38 + s.face * 8)); camX += (want - camX) * (calm ? 1 : 0.12);
      c.setTransform(k, 0, 0, k, 0, 0);
      const g = c.createLinearGradient(0, 0, 0, 160); g.addColorStop(0, '#f7a63a'); g.addColorStop(1, '#ffd98a'); c.fillStyle = g; c.fillRect(0, 0, vw, 160);
      c.fillStyle = '#fff3cf'; c.beginPath(); c.arc(vw * 0.76, 40, 17, 0, 7); c.fill();
      for (const [par, col, y0, hh, st] of [[0.12, '#f08a3c', 78, 24, 74], [0.3, '#e0632d', 100, 30, 58]]) {
        c.fillStyle = col; const off = camX * par;
        for (let i = Math.floor(off / st) - 1; i * st < off + vw + st; i++) {
          const r = Math.abs(Math.sin(i * 12.9)) , x = i * st - off, h = hh * (0.5 + r);
          c.beginPath(); c.moveTo(x - 4, 160); c.lineTo(x + 3, y0 - h + 12); c.lineTo(x + 6, y0 - h); c.lineTo(x + st * (0.4 + r * 0.3), y0 - h); c.lineTo(x + st * (0.46 + r * 0.3), y0 - h + 14); c.lineTo(x + st * 0.9, 160); c.fill();
        }
        c.fillRect(0, y0 + 14, vw, 160);
      }
      c.save(); c.translate(-camX, 0);
      for (const b of L.solids) {
        if (b.x > camX + vw || b.x + b.w < camX) continue;
        c.fillStyle = '#8f2a24'; c.fillRect(b.x, b.y, b.w, 200);
        c.fillStyle = '#74201f'; c.fillRect(b.x + b.w - 7, b.y + 5, 7, 200);
        c.fillStyle = '#a93a2a'; for (let i = 0; i < 4; i++) c.fillRect(b.x + 5 + i * 3, b.y + 14 + i * 13, b.w - 22 - i * 5, 2.5);
        c.fillStyle = '#ffbe55'; c.beginPath(); c.roundRect(b.x - 1.5, b.y, b.w + 3, 5, 2); c.fill();
        if (cfg.zone && !blind && cfg.coyote && b.x + b.w < L.width) {
          const w = K.maxRun * cfg.coyote / 1000; c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(b.x + b.w + 1.5, b.y - 1, w, 2);
          c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(b.x + b.w + 1.5, b.y - 16, w, 15);
        }
      }
      const fl = L.solids[L.solids.length - 2].y;
      c.fillStyle = INK; c.fillRect(L.flag, fl - 26, 1.6, 26); c.fillStyle = won.flag ? '#3b2bb0' : '#fff'; c.beginPath(); c.moveTo(L.flag + 1.6, fl - 26); c.lineTo(L.flag + 17, fl - 21); c.lineTo(L.flag + 1.6, fl - 15); c.fill();
      if (!won.star) { c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 3.4 : 8, a = i * 0.6283 - 1.5708; c.lineTo(L.star + 4 + Math.cos(a) * r, 88 + Math.sin(a) * r); } c.fill(); }
      c.fillStyle = 'rgba(59,43,176,.28)'; for (let i = 0; i < trail.length; i += 6) { c.beginPath(); c.arc(trail[i], trail[i + 1], 1.1, 0, 7); c.fill(); }
      for (const m of marks) {
        c.globalAlpha = Math.min(1, m.t); c.strokeStyle = m.ok ? '#fff' : INK; c.lineWidth = 1; c.setLineDash([2, 2]);
        c.strokeRect(m.x, m.y, K.w, K.h); c.setLineDash([]); c.beginPath(); c.moveTo(m.x + 4, m.y + 5); c.lineTo(m.x2 + 4, m.y2 + 5); c.stroke();
        c.fillStyle = m.ok ? '#fff' : INK; c.beginPath(); c.arc(m.x2 + 4, m.y2 + 5, 2, 0, 7); c.fill(); c.globalAlpha = 1;
      }
      fox(c, s, run, squash); c.restore();
    }

    function frame(ts) {
      raf = 0; if (!alive || !shown) return;
      const dt = Math.min(0.1, (ts - last) / 1000 || 0); last = ts;
      acc += dt * (cfg.slow ? 0.25 : 1);
      while (acc >= K.dt) { tick(); acc -= K.dt; }
      draw(); raf = requestAnimationFrame(frame);
    }
    const wake = () => { if (!raf && alive && shown) raf = requestAnimationFrame(frame); };

    const press = (k, on) => { if (k === 'jump' && on && !key.jump) pressed = true; key[k] = on ? 1 : 0; };
    const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'jump', ArrowUp: 'jump', KeyW: 'jump' };
    const kd = e => {
      const k = MAP[e.code]; if (!k || !shown) return;
      const t = e.target; if (t.closest?.('input,textarea,button,a') && !(root.contains(t) && t.type !== 'range' && k !== 'jump')) return;
      e.preventDefault(); press(k, true);
    };
    const ku = e => { const k = MAP[e.code]; if (k) press(k, false); };
    const off = () => { for (const k in key) key[k] = 0; };
    addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', off);
    for (const b of root.querySelectorAll('.pad')) {
      b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} b.classList.add('on'); press(b.dataset.k, true); });
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { b.classList.remove('on'); press(b.dataset.k, false); });
      b.addEventListener('contextmenu', e => e.preventDefault());
    }
    stage.addEventListener('pointerdown', () => stage.focus({ preventScroll: true }));

    const ui = GDL.bind(root, v => { cfg = v; }); cfg = ui.get();
    const setBlind = on => { root.querySelector('.open').hidden = on; root.querySelector('.blind').hidden = !on; for (const k in score) score[k] = 0; put(); verdict.classList.remove('on'); s = P.create(spawn.x, spawn.y); };
    root.querySelector('[data-blind]').onclick = () => { blind = { on: Math.random() < 0.5 }; answer.textContent = ''; setBlind(true); root.querySelector('.score').hidden = true; };
    for (const b of root.querySelectorAll('[data-guess]')) b.onclick = () => {
      const right = +b.dataset.guess === +blind.on, was = blind.on, st = { ...score }; blind = null; setBlind(false); root.querySelector('.score').hidden = false;
      answer.textContent = `${right ? 'Верно' : 'Не угадал'}: Coyote Time был ${was ? 'включён' : 'выключен'}. ` + (was ? `Он спас прыжков: ${st.saved}.` : `Прыжков, на которые ты опоздал: ${st.late}.`);
    };

    const ro = new ResizeObserver(() => { const r = Math.min(devicePixelRatio || 1, 2); cv.width = cv.clientWidth * r; cv.height = cv.clientHeight * r; draw(); wake(); });
    ro.observe(cv);
    const io = new IntersectionObserver(es => { shown = es[es.length - 1].isIntersecting; if (shown) wake(); else off(); }); io.observe(stage);

    return {
      preset: v => ui.set(v), debug: { press, get s() { return s; }, tick, draw },
      destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', off); },
    };
  };
})();
