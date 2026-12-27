// Две сессии прокачки вслепую, две оценки, а потом графики накладываются друг на друга.
(() => {
  const R = globalThis.RestedSim, W = 360, H = 200, FLOOR = 138, INK = '#22193f';
  const LOOK = { penalty: ['#8a9bd8', '#6478c4', '#c7d1f5'], bonus: ['#ffc25a', '#e08a2c', '#ffe6ac'] };
  const SLIME = ['#5fbf5a', '#3f9df2', '#e5709a', '#8d7be8'];

  GDL.demos.rested = root => {
    root.innerHTML = `
      <div class="stage game" tabindex="0" aria-label="Лис бьёт слизней и получает опыт. Нажми пробел или на сцену, чтобы ударить."><canvas></canvas><p class="verdict" role="status"></p></div>
      <div class="pads always"><p data-tip>Двадцать слизней в каждой сессии.</p><button type="button" class="pad jump" data-k="hit">Ударить</button></div>
      <div class="panel">
        <p class="answer" role="status" data-say></p>
        <fieldset class="seg" data-rate hidden><legend>Насколько приятно было качаться?</legend><div>${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" id="rate-${n}" value="${n}" data-score="${n}"><span>${n}</span></label>`).join('')}</div></fieldset>
        <div class="open" hidden>
          ${GDL.seg('view', 'Как подать усталость', [['penalty', 'Штраф'], ['bonus', 'Бонус']])}
          <div class="sliders">${GDL.range('mul', 'Умножить все числа на', 1, 20, 1, '')}</div>
        </div>
        <div class="row"><button type="button" class="btn" data-again>Пройти опыт заново</button></div>
      </div>`;
    const V = GDL.verdict(root), q = s => root.querySelector(s), note = q('[data-say]'), rateBox = q('[data-rate]'), open = q('.open');
    let order, turn, marks, mode, view = 'penalty', mul = 1, kills = 0, xp = 0, S = null, arm = 0, pops = [], bits = [], slime = 0, show = 0, up = 0, shake = 0;

    const session = v => { view = v; kills = 0; xp = 0; pops = []; slime = 0; };
    function restart() {
      order = Math.random() < 0.5 ? ['penalty', 'bonus'] : ['bonus', 'penalty']; turn = 0; marks = {}; mode = 'blind'; show = 0; mul = 1;
      open.hidden = true; rateBox.hidden = true; note.textContent = 'Сессия первая из двух. Бей слизней и следи за опытом.'; session(order[0]);
    }
    function ended() {
      if (mode === 'free') { V.say('Сессия закончилась. Ударь ещё раз, чтобы начать новую.', 'ok', 4); return; }
      mode = 'rate'; rateBox.hidden = false; for (const i of rateBox.querySelectorAll('input')) i.checked = false; note.textContent = 'Сессия закончилась. Поставь ей оценку.';
    }
    function reveal() {
      mode = 'reveal'; show = 0.01; rateBox.hidden = true; open.hidden = false;
      const d = marks.bonus - marks.penalty, m = `Штраф ты оценил на ${marks.penalty}, бонус на ${marks.bonus}.`;
      note.textContent = `${m} ${d > 0 ? 'Бонус понравился больше, как и игрокам WoW.' : d < 0 ? 'Тебе больше понравился штраф. Игроки WoW решили наоборот.' : 'Поровну: тебя не проведёшь.'} А скорость прокачки была одинаковой, смотри на график.`;
    }
    rateBox.addEventListener('change', e => {
      const n = +e.target.dataset.score; if (!n || mode !== 'rate') return; marks[view] = n;
      if (turn++) return reveal();
      rateBox.hidden = true; mode = 'blind'; session(order[1]); note.textContent = 'Сессия вторая. Правила немного другие.';
    });

    function hit() {
      if (mode === 'rate') { V.say('Сначала поставь оценку.', 'bad', 2); return; }
      if (mode === 'reveal') { mode = 'free'; session(view); }
      if (kills >= R.KILLS) { if (mode === 'free') session(view); else return; }
      if (slime > 0.55) return;
      const g = R.gain(view, kills, mul), need = R.VIEWS[view].need * mul, was = Math.floor(xp / need); xp += g; arm = 1; slime = 1;
      pops.push({ s: `+${g}`, t: 1 }); if (!GDL.calm()) for (let i = 0; i < 9; i++) { const a = Math.random() * 6.28; bits.push({ x: 236, y: FLOOR - 14, u: Math.cos(a) * 3, v: Math.sin(a) * 3 - 1.5, l: 1, c: SLIME[kills % 4] }); }
      if (Math.floor(xp / need) > was) up = 1;
      kills++;
      if (view === 'penalty' && kills === 9) V.say('Ты устал. Опыт за монстров снижается.', 'bad', 3.4);
      if (view === 'bonus' && kills === 1) V.say('Ты отдохнул! Опыт за монстров 200%.', 'ok', 3.4);
      if (view === 'bonus' && kills === 14) V.say('Бонус отдыха закончился. Опыт обычный, 100%.', 'ok', 3.4);
      if (kills === R.KILLS) ended();
    }
    function tick() {
      V.tick(1 / 60); arm *= 0.86; slime = Math.max(0, slime - 0.045); up = Math.max(0, up - 0.02); if (show) show = Math.min(1, show + 0.012);
      pops = pops.filter(p => (p.t -= 0.018) > 0); bits = bits.filter(b => { b.x += b.u; b.y += b.v; b.v += 0.2; return (b.l -= 0.04) > 0; });
    }

    function graph(c, L, FW, T, FH) {
      c.fillStyle = '#fff'; c.fillRect(L, T, FW, FH); const a = R.levels('penalty'), b = R.levels('bonus'), top = Math.ceil(a[R.KILLS]), X = i => 34 + i * 312 / R.KILLS, Y = v => 172 - v * 128 / top;
      c.font = '500 11px "Golos Text",sans-serif'; c.lineWidth = 1; c.textAlign = 'right';
      for (let v = 0; v <= top; v++) { c.strokeStyle = '#ddd6ee'; c.beginPath(); c.moveTo(34, Y(v)); c.lineTo(346, Y(v)); c.stroke(); c.fillStyle = '#5b5278'; c.fillText(v + 1, 27, Y(v) + 4); }
      c.textAlign = 'left'; c.fillText('Уровень героя', 34, 24); c.textAlign = 'right'; c.fillText('20 слизней', 346, 188);
      const n = Math.floor(show * R.KILLS + 0.001), line = (d, col, w, dash) => { c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash); c.lineJoin = c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= n; i++) c.lineTo(X(i), Y(d[i])); c.stroke(); c.setLineDash([]); };
      line(a, '#6478c4', 9, []); line(b, '#f7a63a', 4, [1, 9]);
      c.textAlign = 'left'; c.font = '600 12px "Golos Text",sans-serif'; c.fillStyle = '#6478c4'; c.fillRect(190, 130, 20, 8); c.fillStyle = '#f7a63a'; for (const x of [192, 200, 208]) { c.beginPath(); c.arc(x, 152, 2.6, 0, 7); c.fill(); }
      c.fillStyle = INK; c.fillText('Штраф за усталость', 218, 138); c.fillText('Бонус за отдых', 218, 156);
    }
    function draw() {
      const c = S?.c || q('canvas').getContext('2d'), cw = c.canvas.width, ch = c.canvas.height, k = Math.min(cw / W, ch / H); c.setTransform(k, 0, 0, k, (cw - W * k) / 2, (ch - H * k) / 2);
      const L = -(cw / k - W) / 2, FW = cw / k, T = -(ch / k - H) / 2, FH = ch / k, col = LOOK[view];
      if (mode === 'reveal') return graph(c, L, FW, T, FH);
      c.fillStyle = col[0]; c.fillRect(L, T, FW, FH); c.fillStyle = col[2]; c.beginPath(); c.arc(92, 74, 40, 0, 7); c.fill();
      c.fillStyle = col[1]; c.beginPath(); c.moveTo(L, FLOOR); for (let i = 0; i <= 10; i++) c.lineTo(L + FW * i / 10, 112 - (i % 2) * 20 - (i * 5) % 11); c.lineTo(L + FW, FLOOR); c.fill();
      c.fillStyle = '#2f5d3a'; c.fillRect(L, FLOOR, FW, FH); c.fillStyle = '#4b8a4c'; c.fillRect(L, FLOOR, FW, 6);
      for (let i = 2; i >= 0; i--) { const n = kills + i; if (n >= R.KILLS) continue; const x = 236 + i * 46 + slime * 46, b = 1 + Math.sin(performance.now() / 260 + n) * 0.05, y = FLOOR; c.fillStyle = SLIME[n % 4]; c.beginPath(); c.moveTo(x - 17 * b, y); c.quadraticCurveTo(x - 18 * b, y - 28 / b, x, y - 28 / b); c.quadraticCurveTo(x + 18 * b, y - 28 / b, x + 17 * b, y); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 8, y - 15, 3.4, 0, 7); c.arc(x + 1, y - 15, 3.4, 0, 7); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(x - 9, y - 15, 1.6, 0, 7); c.arc(x, y - 15, 1.6, 0, 7); c.fill(); }
      GDL.fox(c, { x: 168 + arm * 18, y: FLOOR, size: 3.6, coat: '#3b2bb0', scarf: '#e5432a', arm, lean: arm * 0.12 });
      for (const b of bits) { c.globalAlpha = b.l; c.fillStyle = b.c; c.beginPath(); c.arc(b.x, b.y, 3.4, 0, 7); c.fill(); } c.globalAlpha = 1;
      c.textAlign = 'center'; c.font = '400 20px "Dela Gothic One",sans-serif'; for (const p of pops) { c.globalAlpha = Math.min(1, p.t * 2); c.fillStyle = '#fff'; c.fillText(p.s, 236, FLOOR - 44 - (1 - p.t) * 34); } c.globalAlpha = 1;
      const need = R.VIEWS[view].need * mul, lv = Math.floor(xp / need);
      c.fillStyle = INK; c.beginPath(); c.roundRect(12, 166, W - 24, 18, 9); c.fill(); const f = xp % need / need; if (f > 0.02) { c.fillStyle = up > 0 ? '#fff' : view === 'penalty' ? '#a9b8f2' : '#ffcf33'; c.beginPath(); c.roundRect(14, 168, (W - 28) * f, 14, 7); c.fill(); }
      c.fillStyle = '#fff'; c.font = '600 12px "Golos Text",sans-serif'; c.textAlign = 'left'; c.fillText(`Уровень ${lv + 1}`, 14, 160); c.textAlign = 'right'; c.fillText(`${xp % need} из ${need}`, W - 14, 160);
      const r = Math.round(R.rate(view, Math.min(kills, R.KILLS - 1)) * 100); c.textAlign = 'center'; c.fillText(`Опыт ${r}%`, W / 2, 160);
    }
    S = GDL.stage(root, { dt: 1 / 60, tick, draw, map: { Space: 'hit', KeyJ: 'hit' }, onPress: hit });
    S.stage.addEventListener('pointerdown', hit); q('[data-again]').onclick = restart;
    restart();
    const ui = GDL.bind(root, v => { if (open.hidden) return; if (v.view !== view || v.mul !== mul) { mul = v.mul; mode = 'free'; session(v.view); note.textContent = v.view === 'penalty' ? 'Уровень стоит меньше, но опыт со временем урезают.' : 'Уровень вдвое дороже, зато начинаешь с двойного опыта.'; } });
    return { preset: v => { open.hidden = false; rateBox.hidden = true; mode = 'free'; session(v.view); ui.set(v); mul = v.mul ?? mul; }, debug: { hit, tick, draw, get s() { return { mode, view, kills, xp, marks }; } }, destroy: S.destroy };
  };
})();
