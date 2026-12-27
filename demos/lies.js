// Два раунда одной перестрелки: честный и со скрытой помощью. Потом угадай, где тебе подыграли.
(() => {
  const N = globalThis.LiesSim, { W, H, DT } = N, INK = '#22193f', LIES = ['miss', 'grace', 'sliver', 'pair'];
  const TELL = { miss: 'Враг нарочно промазал первым выстрелом', grace: 'Смертельная пуля оставила тебе 1% здоровья и полторы секунды защиты', sliver: 'Последние 20% здоровья приняли половину урона', pair: 'Врагу запретили стрелять, потому что целились уже двое' };

  GDL.demos.lies = root => {
    root.innerHTML = `
      <div class="stage arena" tabindex="0" aria-label="Перестрелка. WASD или стрелки для бега, нажатие по врагу для выстрела."><canvas></canvas><p class="verdict" role="status"></p></div>
      <div class="pads net"><div class="stick" aria-label="Джойстик"><i></i></div><p>Веди джойстик, чтобы уворачиваться. Тапай по врагам, чтобы стрелять.</p></div>
      <div class="panel">
        <p class="keys">На клавиатуре: WASD или стрелки. Выстрел мышью.</p>
        <p class="answer" role="status" data-say></p>
        <div class="row"><button type="button" class="btn main" data-go>Начать первый раунд</button></div>
        <div class="row" data-guess hidden><button type="button" class="btn" data-g="0">Подыграли в первом</button><button type="button" class="btn" data-g="1">Подыграли во втором</button></div>
        <ul data-log hidden style="margin:0;padding-left:1.2em;display:grid;gap:6px;font-size:15px"></ul>
        <div class="open" hidden><div class="row">${GDL.check('miss', 'Первый выстрел мимо', true)}${GDL.check('grace', 'Спасение от смерти', true)}${GDL.check('sliver', 'Прочный остаток здоровья', true)}${GDL.check('pair', 'Стреляют не больше двух', true)}</div></div>
      </div>`;
    const V = GDL.verdict(root), q = s => root.querySelector(s), note = q('[data-say]'), go = q('[data-go]'), guess = q('[data-guess]'), logBox = q('[data-log]'), open = q('.open');
    let mode = 'intro', helped = Math.random() < 0.5 ? 0 : 1, round = 0, past = [], sim = N.create({}), on = false, S = null, cfg = {}, ow = 0, over = 0, boom = [];
    const all = b => Object.fromEntries(LIES.map(n => [n, b]));

    const begin = c => { sim = N.create(c); on = true; over = 0; boom = []; V.say('Уложи двенадцать врагов.', 'ok', 2); };
    function showLog(s) {
      const n = Object.fromEntries(LIES.map(k => [k, s.log.filter(e => e.type === k)]));
      const rows = LIES.filter(k => n[k].length).map(k => `<li>${TELL[k]}${n[k].length > 1 ? `: ${n[k].length} ${GDL.plural(n[k].length, 'раз', 'раза', 'раз')}` : ` на ${Math.round(n[k][0].t)}-й секунде`}.</li>`);
      logBox.innerHTML = rows.join('') || `<li>${LIES.some(k => s.cfg[k]) ? 'Помощь была включена, но ты справился раньше, чем она понадобилась.' : 'В этом раунде игра ни разу не соврала.'}</li>`; logBox.hidden = false;
    }
    function ended() {
      const res = sim.over === 'win' ? `Победа, здоровья осталось ${Math.max(1, Math.round(sim.me.hp))}%.` : `Тебя подстрелили. Врагов уложено: ${sim.kills} из ${N.K.total}.`;
      if (mode === 'test') {
        past.push(sim); round++;
        if (round < 2) { note.textContent = `${res} Теперь второй раунд, враги те же.`; go.textContent = 'Начать второй раунд'; go.parentElement.hidden = false; }
        else { note.textContent = `${res} В одном из раундов игра тебе помогала. В каком?`; guess.hidden = false; }
      } else { note.textContent = res; showLog(sim); go.textContent = 'Ещё раз'; go.parentElement.hidden = false; }
    }
    guess.onclick = e => {
      const g = e.target.dataset.g; if (g === undefined) return; guess.hidden = true; mode = 'free'; open.hidden = false; go.textContent = 'Играть со своими настройками'; go.parentElement.hidden = false;
      note.textContent = `${+g === helped ? 'Верно' : 'Не угадал'}: подыграли ${helped ? 'во втором' : 'в первом'} раунде. Вот что игра от тебя скрыла:`; showLog(past[helped]);
    };
    go.onclick = () => { GDL.showStage(root); go.parentElement.hidden = true; note.textContent = ''; if (mode === 'free') { logBox.hidden = true; begin({ ...cfg }); } else { mode = 'test'; begin(all(round === helped)); } };

    function tick() {
      V.tick(DT); if (!on) return; const h = S?.held || {}, j = S?.joy || { x: 0, y: 0 };
      sim.step((h.r || 0) - (h.l || 0) + j.x, (h.d || 0) - (h.u || 0) + j.y); if (sim.hit) { ow = 1; sim.hit = 0; } ow *= 0.9;
      if (sim.ray && (sim.ray.t -= 0.12) <= 0) sim.ray = null; boom = boom.filter(b => (b.t -= 0.04) > 0);
      if (sim.over && (over += DT) > 0.7) { on = false; ended(); }
    }
    function shoot(e) {
      if (!on) return; const b = S.cv.getBoundingClientRect(), was = sim.foes.slice(); sim.shoot((e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H + 8);
      for (const f of was) if (!sim.foes.includes(f)) boom.push({ x: f.x, y: f.y - 14, t: 1 });
    }
    function draw() {
      const c = S?.c || q('canvas').getContext('2d'), k = c.canvas.width / W; c.setTransform(k, 0, 0, k, 0, 0);
      c.fillStyle = '#4c2f73'; c.fillRect(0, 0, W, H); c.fillStyle = '#573883'; for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) c.fillRect(x * 64 + (y % 2) * 32, y * 30 + 24, 32, 30);
      c.fillStyle = '#2f1c4d'; c.fillRect(0, 0, W, 24); for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#e5709a' : '#6fd0ff'; c.fillRect(i * 42 + 8, 8, 20, 6); }
      const m = sim.me, list = [...sim.foes.map(f => [f.y, () => {
        if (f.aim > 0) { c.fillStyle = '#ffcf33'; c.font = '400 15px "Dela Gothic One",sans-serif'; c.textAlign = 'center'; c.fillText('!', f.x, f.y - 34); }
        GDL.fox(c, { x: f.x, y: f.y, face: f.face, size: 1.75, coat: '#e5709a', scarf: '#6fd0ff', run: f.run, arm: f.aim > 0 ? 0.6 : 0.2, flash: f.hurt > 0 });
      }]), [m.y, () => { if (sim.over === 'lose') { c.save(); c.translate(m.x, m.y - 4); c.rotate(-1.4); GDL.fox(c, { x: 0, y: 6, size: 2, coat: '#ffb53d' }); c.restore(); } else if (on || sim.t) GDL.fox(c, { x: m.x, y: m.y, face: m.face, size: 2, coat: '#ffb53d', scarf: '#fff', run: m.run, arm: sim.ray ? 0.9 : 0.4, flash: ow > 0.6 }); }]];
      list.sort((a, b) => a[0] - b[0]).forEach(e => e[1]());
      if (sim.ray) { c.globalAlpha = sim.ray.t; c.strokeStyle = '#fff3cf'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(sim.ray.x, sim.ray.y - 12); c.lineTo(sim.ray.u, sim.ray.v - 12); c.stroke(); c.globalAlpha = 1; }
      for (const b of sim.shots) { c.fillStyle = '#6fd0ff'; c.beginPath(); c.arc(b.x, b.y, 4.4, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(b.x, b.y, 2, 0, 7); c.fill(); }
      for (const b of boom) { c.globalAlpha = b.t; c.fillStyle = '#ffcf33'; c.beginPath(); for (let i = 0; i < 12; i++) { const r = (i % 2 ? 7 : 17) * (1.5 - b.t * 0.7), a = i * 0.5236; c.lineTo(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r); } c.fill(); c.globalAlpha = 1; }
      if (ow > 0.05) { c.fillStyle = `rgba(229,67,42,${ow * 0.35})`; c.fillRect(0, 0, W, H); }
      c.fillStyle = INK; c.beginPath(); c.roundRect(10, H - 18, 132, 11, 5.5); c.fill(); if (m.hp > 0) { c.fillStyle = m.hp > 20 ? '#fff' : '#ff6a4d'; c.beginPath(); c.roundRect(12, H - 16, Math.max(5, 128 * m.hp / 100), 7, 3.5); c.fill(); }
      c.font = '600 11px "Golos Text",sans-serif'; c.fillStyle = '#fff'; c.textAlign = 'right'; c.fillText(`Врагов: ${N.K.total - sim.kills}`, W - 10, H - 9);
      if (!on && !sim.over && !sim.t) { c.fillStyle = 'rgba(34,25,63,.45)'; c.fillRect(0, 0, W, H); GDL.fox(c, { x: W / 2, y: 150, size: 5, coat: '#ffb53d', scarf: '#fff', arm: 0.5 }); }
    }
    S = GDL.stage(root, { dt: DT, tick, draw, map: { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' } });
    S.cv.addEventListener('pointerdown', shoot);
    note.textContent = 'Будет два одинаковых раунда. В одном правила честные, в другом игра тайно поможет. Попробуй почувствовать где.';
    const ui = GDL.bind(root, v => { cfg = Object.fromEntries(LIES.map(n => [n, v[n]])); }); ui.set({});
    return { preset: v => { mode = 'free'; open.hidden = false; guess.hidden = true; logBox.hidden = true; go.parentElement.hidden = true; note.textContent = ''; ui.set(v); begin({ ...cfg }); }, debug: { get sim() { return sim; }, tick, draw }, destroy: S.destroy };
  };
})();
