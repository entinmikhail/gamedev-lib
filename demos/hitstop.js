// Груша, лис и ползунок паузы. Покадровая логика в hitstop-sim.js, здесь картинка и звук.
(() => {
  const X = globalThis.HitSim, W = 360, H = 200, FLOOR = 158, INK = '#2a1430', FOX = { x: 150, size: 4 }, PIVOT = { x: 238, y: 8 }, ROPE = 62;

  GDL.demos.hitstop = root => {
    root.innerHTML = `
      <div class="stage game" tabindex="0" aria-label="Лис бьёт грушу. J слабый удар, K сильный."><canvas></canvas><p class="verdict" role="status"></p></div>
      <div class="pads always"><button type="button" class="pad jump" data-k="light">Слабый</button><button type="button" class="pad jump" data-k="heavy">Сильный</button></div>
      <div class="panel">
        <p class="keys">На клавиатуре: J слабый удар, K или пробел сильный. Можно бить и нажатием по груше.</p>
        <div class="sliders">
          ${GDL.range('stop', 'Пауза при сильном ударе', 0, 40, 0, ' кадров')}
          ${GDL.range('shake', 'Тряска экрана', 0, 12, 0, '')}
          ${GDL.range('sparks', 'Искры', 0, 40, 0, '')}
        </div>
        <div class="row">${GDL.check('third', 'Третий боец', false)}${GDL.check('sound', 'Звук', false)}${GDL.check('slow', 'Замедлить вчетверо', false)}</div>
      </div>`;
    const V = GDL.verdict(root), cfg = { stop: 0, third: false }, sim = X.create(cfg);
    let v = {}, shake = 0, parts = [], film = [], t = 0, flash = 0, arm = 0, S = null, duck = 0, ac = null;

    function thump(kind, stop) {
      if (!v.sound) return;
      try {
        ac ??= new AudioContext(); ac.resume(); const now = ac.currentTime, big = kind === 'heavy', len = (big ? 0.2 : 0.11) + stop / 120;
        const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(big ? 150 : 220, now); o.frequency.exponentialRampToValueAtTime(42, now + len);
        g.gain.setValueAtTime(big ? 0.7 : 0.4, now); g.gain.exponentialRampToValueAtTime(0.001, now + len); o.connect(g).connect(ac.destination); o.start(now); o.stop(now + len);
        const b = ac.createBuffer(1, 2400, 48000), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
        const n = ac.createBufferSource(), ng = ac.createGain(); n.buffer = b; ng.gain.value = big ? 0.4 : 0.22; n.connect(ng).connect(ac.destination); n.start(now);
      } catch (e) { console.error(e); }
    }

    function tick() {
      t++; V.tick(1 / 60);
      for (const e of sim.step()) {
        if (e.type === 'hit') {
          flash = Math.max(3, e.stop * 0.4); arm = 1; thump(e.move, e.stop);
          const n = Math.round(v.sparks * (e.move === 'heavy' ? 1 : 0.5));
          for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, sp = 1.5 + Math.random() * 5; parts.push({ x: 212, y: 128, vx: Math.cos(a) * sp + 1, vy: Math.sin(a) * sp, l: 1, r: 1.5 + Math.random() * 2.5 }); }
          if (!v.third) V.say(e.stop ? `Мир замер на ${e.stop} ${GDL.plural(e.stop, 'кадр', 'кадра', 'кадров')}, это ${Math.round(e.stop / 0.06)} мс.` : 'Паузы нет. Кулак проходит насквозь.', 'ok', 1.6);
        }
        if (e.type === 'release' && !GDL.calm()) shake = v.shake * (e.move === 'heavy' ? 1 : 0.5);
        if (e.type === 'punished') { shake = 5; duck = 0; V.say('Пока лис стоял в паузе, третий успел ударить.', 'bad', 3); }
        if (e.type === 'dodged') { duck = 24; V.say('Лис освободился раньше и пригнулся.', 'ok', 2); }
      }
      if (sim.film.length) film = sim.film.slice();
      if (sim.phase === 'idle') arm *= 0.6; else if (sim.phase === 'rec' && !sim.freeze) arm *= 0.9;
      parts = parts.filter(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.vx *= 0.95; return (p.l -= 0.035) > 0; });
      shake *= 0.86; if (flash > 0) flash--; if (duck > 0) duck--;
    }

    function draw() {
      const c = S?.c || root.querySelector('canvas').getContext('2d'), cw = c.canvas.width, ch = c.canvas.height, k = Math.min(cw / W, ch / H);
      c.setTransform(k, 0, 0, k, (cw - W * k) / 2, (ch - H * k) / 2);
      const L = -(cw / k - W) / 2, FW = cw / k, T = -(ch / k - H) / 2, FH = ch / k;
      c.fillStyle = '#ffb3a3'; c.fillRect(L, T, FW, FH);
      c.save(); c.translate((Math.random() - 0.5) * shake * 2, (Math.random() - 0.5) * shake * 2);
      c.fillStyle = '#ffd9b8'; c.beginPath(); c.arc(PIVOT.x - 20, 96, 84, 0, 7); c.fill();
      c.fillStyle = '#c4475a'; c.fillRect(L - 20, FLOOR, FW + 40, FH); c.fillStyle = '#a5324c'; c.fillRect(L - 20, FLOOR, FW + 40, 5);
      // Груша
      const still = sim.freeze > 0, j = still ? (sim.freeze % 2 ? 1 : -1) * Math.min(4, 1 + sim.freeze * 0.25) : 0, a = -Math.min(1.35, Math.max(-0.75, sim.bag));
      c.save(); c.translate(PIVOT.x + j, PIVOT.y); c.rotate(a);
      c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -60); c.lineTo(0, ROPE); c.stroke();
      const sq = still ? 0.86 : 1; c.scale(sq, 1 / sq);
      c.fillStyle = flash > 0 && sim.freeze ? '#fff' : '#3b2bb0'; c.beginPath(); c.roundRect(-21, ROPE - 4, 42, 84, 17); c.fill();
      c.fillStyle = flash > 0 && sim.freeze ? '#ffe3dc' : '#6657d4'; c.fillRect(-21, ROPE + 14, 42, 8); c.fillRect(-21, ROPE + 52, 42, 8);
      c.restore();
      // Третий боец
      if (v.third) {
        const p = sim.third, wind = p >= 20 && p < X.THIRD ? (p - 20) / 12 : 0, hit = p >= X.THIRD && p < X.THIRD + 12 ? 1 : 0;
        GDL.fox(c, { x: 72 + hit * 14, y: FLOOR, size: 4, coat: '#22193f', scarf: '#ffcf33', windup: wind, arm: hit * 1.1, lean: hit * 0.1 });
      }
      const m = X.MOVES[sim.move], wu = sim.phase === 'wind' ? sim.f / m.wind : 0, hurt = sim.stun > 0;
      GDL.fox(c, { x: FOX.x + (hurt ? 8 : arm * 6 - wu * 7), y: FLOOR + (duck > 0 ? 9 : 0), size: FOX.size * (duck > 0 ? 0.84 : 1), windup: wu, arm, lean: hurt ? 0.5 : arm * 0.12 - wu * 0.12, flash: hurt && sim.stun % 8 > 4, coat: '#7a2fb8' });
      if (sim.freeze > 0 && v.sparks) { c.fillStyle = '#fff'; c.beginPath(); const R = 14 + v.sparks * 0.5; for (let i = 0; i < 16; i++) { const r = i % 2 ? R * 0.42 : R, q = i * 0.3927 + sim.total; c.lineTo(212 + Math.cos(q) * r, 128 + Math.sin(q) * r); } c.fill(); }
      for (const p of parts) { c.globalAlpha = p.l; c.fillStyle = p.r > 2.6 ? '#ffcf33' : '#fff'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); } c.globalAlpha = 1;
      c.restore();
      // Плёнка последнего удара: один прямоугольник равен одному кадру
      const COL = { wind: '#ffcf33', stop: '#fff', rec: '#7a2fb8' }, n = film.length, cell = Math.min(7, (W - 24) / Math.max(n, 1)), y = H - 17;
      c.font = '600 10.5px "Golos Text",sans-serif'; c.textAlign = 'left'; let x = 12;
      if (!n) { c.fillStyle = '#fff'; c.fillText('Здесь появится покадровая плёнка удара', 12, y + 7); }
      film.forEach((f, i) => { c.fillStyle = COL[f]; c.fillRect(12 + i * cell, y, cell - 1, 10); });
      if (n) for (const [id, name] of [['wind', 'замах'], ['stop', 'пауза'], ['rec', 'отлёт']]) { const q = film.filter(f => f === id).length; if (!q) continue; c.fillStyle = COL[id]; c.fillRect(x, y - 13, 7, 7); c.fillStyle = '#fff'; const s = `${name} ${q}`; c.fillText(s, x + 11, y - 6); x += c.measureText(s).width + 24; }
    }

    S = GDL.stage(root, { dt: 1 / 60, tick, draw, speed: () => (v.slow ? 0.25 : 1), map: { KeyJ: 'light', KeyK: 'heavy', Space: 'heavy' }, onPress: k => sim.press(k) });
    S.stage.addEventListener('pointerdown', () => sim.press('heavy'));
    const ui = GDL.bind(root, n => { v = n; cfg.stop = n.stop; cfg.third = n.third; }); ui.set({});
    return { preset: o => { ui.set(o); setTimeout(() => sim.press('heavy'), 700); }, debug: { sim, tick, draw }, destroy() { S.destroy(); ac?.close(); } };
  };
})();
