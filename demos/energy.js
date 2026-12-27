// Ты геймдизайнер: крутишь энергию, а толпа из 150 игроков проживает месяц.
(() => {
  const E = globalThis.EnergySim, W = 360, H = 240, INK = '#22193f';
  const WHY = { burn: ['#e5432a', 'выгорели'], angry: ['#a42466', 'разозлились'], done: ['#3b2bb0', 'прошли всё'], life: ['#7d8f8a', 'просто ушли'] };
  const COLS = 25, ROWS = 6, SPEED = 40; // часов модели в секунду

  GDL.demos.energy = root => {
    root.innerHTML = `
      <div class="stage arena" tabindex="0" role="img" aria-label="Толпа игроков и график того, сколько из них осталось"><canvas></canvas><p class="verdict" role="status"></p></div>
      <div class="panel">
        <div class="row"><button type="button" class="btn main" data-go>Прожить месяц</button>${GDL.check('on', 'Энергия включена', true)}</div>
        <dl class="score"><div><dt>День</dt><dd data-s="day">0 из 30</dd></div><div><dt>Осталось игроков</dt><dd data-s="left">100%</dd></div><div><dt>Лучший результат</dt><dd data-s="best">нет</dd></div></dl>
        <div class="sliders">
          ${GDL.range('cap', 'Запас энергии', 3, 40, 20, '')}
          ${GDL.range('regen', 'Одна единица за', 2, 120, 10, ' мин', 2)}
          ${GDL.range('content', 'Уровней в игре', 300, 3000, 900, '', 100)}
        </div>
        <p class="keys" data-note></p>
      </div>`;
    const V = GDL.verdict(root), q = n => root.querySelector(`[data-s=${n}]`), go = root.querySelector('[data-go]'), note = root.querySelector('[data-note]');
    note.style.display = 'block';
    let cfg = { on: true, cap: 20, regen: 10, content: 900 }, sim = E.create(cfg), on = false, old = [], best = 0, t = 0;

    const put = () => { q('day').textContent = `${Math.floor(sim.hour / 24)} из 30`; q('left').textContent = `${Math.round(sim.alive() / E.N * 100)}%`; if (best) q('best').textContent = `${best}%`; };
    const start = () => { if (sim.hour >= E.HOURS) old.push(sim.curve); old = old.slice(-3); sim = E.create(cfg); on = true; go.textContent = 'Начать заново'; put(); };
    function finish() {
      on = false; go.textContent = 'Прожить ещё месяц';
      const left = Math.round(sim.alive() / E.N * 100), g = sim.gone, top = ['burn', 'angry', 'done'].sort((a, b) => g[b] - g[a])[0];
      const hint = {
        burn: 'Больше всего выгорело: люди играли слишком подолгу.',
        angry: 'Больше всего ушло со злости: заходили, а играть нельзя.',
        done: 'Больше всего прошло игру до конца: уровни кончились раньше месяца.',
      }[top];
      best = Math.max(best, left); put();
      V.say(left >= 60 ? `Осталось ${left}%. Редкий баланс: люди уходят, пока ещё хочется.` : `Осталось ${left}%. ${hint}`, left >= 60 ? 'ok' : 'bad', 9);
    }
    function tick() {
      t++; V.tick(1 / SPEED);
      if (!on) return;
      sim.step(); if (sim.hour % 8 === 0) put();
      if (sim.hour >= E.HOURS) finish();
    }

    function person(c, x, y, p, i) {
      const hop = !p.out && p.play > 0.2 && !GDL.calm() ? Math.abs(Math.sin(t * 0.35 + i)) * 3 * p.play : 0;
      if (p.out) {
        const a = Math.min(1, (sim.hour - p.outAt) / 30); c.globalAlpha = 1 - a * 0.45; c.fillStyle = WHY[p.out][0];
      } else c.fillStyle = p.play > 0.2 ? '#fff' : '#0d4a41';
      c.beginPath(); c.arc(x, y - 11 - hop, 3, 0, 7); c.fill();
      c.beginPath(); c.roundRect(x - 3.6, y - 7.4 - hop, 7.2, 7.4, [3.4, 3.4, 1, 1]); c.fill();
      if (!p.out && p.play > 0.2) { c.fillStyle = '#ffcf33'; c.fillRect(x + 2, y - 7 - hop, 3, 4.4); }
      c.globalAlpha = 1;
    }
    function draw() {
      const c = S?.c || root.querySelector('canvas').getContext('2d'), k = c.canvas.width / W; c.setTransform(k, 0, 0, k, 0, 0);
      c.fillStyle = '#52c2a4'; c.fillRect(0, 0, W, H);
      const h = sim.hour % 24, night = on && h < 8;
      c.fillStyle = night ? '#46ad93' : '#66d0b3'; for (let r = 0; r < ROWS; r += 2) c.fillRect(0, 9 + r * 21, W, 21);
      sim.people.forEach((p, i) => person(c, 12 + (i % COLS) * 14 + (Math.floor(i / COLS) % 2) * 3, 27 + Math.floor(i / COLS) * 21, p, i));
      // График
      const x0 = 34, x1 = W - 12, y0 = 216, y1 = 160, X = d => x0 + (x1 - x0) * d / 30, Y = v => y0 - (y0 - y1) * v;
      c.fillStyle = '#fff'; c.fillRect(0, 142, W, 98);
      c.strokeStyle = '#ddd6ee'; c.lineWidth = 1; for (const v of [0, 0.5, 1]) { c.beginPath(); c.moveTo(x0, Y(v)); c.lineTo(x1, Y(v)); c.stroke(); }
      c.font = '500 9.5px "Golos Text",sans-serif'; c.fillStyle = '#5b5278'; c.textAlign = 'right';
      for (const v of [0, 0.5, 1]) c.fillText(`${v * 100}%`, x0 - 5, Y(v) + 3);
      c.textAlign = 'left'; c.fillText('Сколько осталось', x0, 153); c.textAlign = 'right'; c.fillText('30 дней', x1, 153);
      const line = (cv, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); cv.forEach((v, d) => c.lineTo(X(d), Y(v))); c.stroke(); };
      old.forEach(o => line(o, '#b9d9d0', 1.6)); line([...sim.curve, sim.alive() / E.N], '#14705f', 3);
      let x = 8; c.textAlign = 'left'; c.font = '500 9px "Golos Text",sans-serif';
      for (const id in WHY) { c.fillStyle = WHY[id][0]; c.beginPath(); c.arc(x + 3, 230, 3.4, 0, 7); c.fill(); c.fillStyle = INK; const s = `${WHY[id][1]} ${sim.gone[id]}`; c.fillText(s, x + 10, 233.2); x += c.measureText(s).width + 19; }
    }
    let S = null;
    S = GDL.stage(root, { dt: 1 / SPEED, tick, draw });
    const ui = GDL.bind(root, v => {
      Object.assign(cfg, { on: v.on, cap: v.cap, regen: v.regen, content: v.content });
      for (const n of ['cap', 'regen']) root.querySelector(`[name=${n}]`).disabled = !v.on;
      const full = v.cap * v.regen, time = full < 60 ? `${full} мин` : `${+(full / 60).toFixed(1)} ч`.replace('.', ',');
      note.textContent = v.on ? `Пустой запас наполнится за ${time}. В сутки игрок получит не больше ${Math.round(1440 / v.regen)} единиц, один уровень стоит одну.` : 'Играть можно сколько угодно.';
    });
    ui.set({});
    go.onclick = () => { GDL.showStage(root); start(); };
    return { preset: v => { ui.set(v); start(); }, debug: { get sim() { return sim; }, tick }, destroy: S.destroy };
  };
})();
