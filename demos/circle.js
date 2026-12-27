// Драка с толпой. Над врагом горит жетон, пока у него есть право ударить.
(() => {
  const N = globalThis.CircleSim, { W, H, DT, K } = N, INK = '#22193f';

  GDL.demos.circle = root => {
    root.innerHTML = `
      <div class="stage arena" tabindex="0" aria-label="Драка с толпой. WASD или стрелки для бега, J или пробел для удара."><canvas></canvas><p class="verdict" role="status"></p></div>
      <div class="pads always"><div class="stick" aria-label="Джойстик"><i></i></div><button type="button" class="pad jump" data-k="hit">Удар</button></div>
      <div class="panel">
        <p class="keys">На клавиатуре: WASD или стрелки, удар J или пробел.</p>
        <dl class="score"><div><dt>Повержено</dt><dd data-s="kills">0</dd></div><div><dt>Ударов по тебе в минуту</dt><dd data-s="rate">0</dd></div><div><dt>Сбили с ног</dt><dd data-s="downs">0</dd></div></dl>
        <div class="sliders">${GDL.range('tokens', 'Жетонов на восемь врагов', 1, 8, 2, '')}</div>
        <div class="row">${GDL.check('show', 'Показать жетоны', true)}${GDL.check('steal', 'Жетон можно отобрать', false)}</div>
      </div>`;
    const V = GDL.verdict(root), q = s => root.querySelector(s), cfg = { tokens: 2, steal: false };
    let sim = N.create(cfg), S = null, v = {}, ow = 0, puffs = [], n = 0, downs = 0, stolen = 0;
    const reset = () => { sim = N.create(cfg); puffs = []; downs = stolen = 0; };
    function tick() {
      V.tick(DT); n++; const h = S?.held || {}, j = S?.joy || { x: 0, y: 0 }, x = (h.r || 0) - (h.l || 0) + j.x, y = (h.d || 0) - (h.u || 0) + j.y;
      sim.step(x, y); if (sim.ouch) { ow = 1; sim.ouch = 0; } ow *= 0.88;
      if (sim.fell) { puffs.push({ ...sim.fell, t: 1 }); sim.fell = null; } puffs = puffs.filter(p => (p.t -= 0.03) > 0);
      if (sim.downs > downs) { downs = sim.downs; V.say(cfg.tokens > 3 ? `Жетонов ${cfg.tokens}, и толпа бьёт разом. Уклониться некуда.` : 'Сбили с ног. Бей того, над кем жетон, это прерывает атаку.', 'bad', 3.4); }
      if (sim.stolen > stolen) { stolen = sim.stolen; if (stolen === 1) V.say('Враг с лучшей позицией отобрал жетон у соседа.', 'ok', 3); }
      if (n % 15 === 0) { q('[data-s=kills]').textContent = sim.kills; q('[data-s=downs]').textContent = sim.downs; q('[data-s=rate]').textContent = Math.round(sim.hits / Math.max(20, sim.t) * 60); }
    }
    function draw() {
      const c = S?.c || q('canvas').getContext('2d'), k = c.canvas.width / W; c.setTransform(k, 0, 0, k, 0, 0); const m = sim.me;
      c.fillStyle = '#f58f5a'; c.fillRect(0, 0, W, H); c.fillStyle = '#ea7d49'; for (let i = 0; i < 9; i++) c.fillRect(i * 44 - 4, 0, 22, H);
      c.fillStyle = 'rgba(255,236,200,.35)'; c.beginPath(); c.ellipse(m.x, m.y, K.ring, K.ring * 0.82, 0, 0, 7); c.fill();
      const list = sim.foes.map(f => [f.y, () => {
        const wind = f.st === 'wind' ? 1 - f.t / K.wind : 0;
        if (wind) { c.fillStyle = 'rgba(229,40,30,.3)'; c.beginPath(); c.ellipse(f.x, f.y, 15 * wind + 5, 6 * wind + 2, 0, 0, 7); c.fill(); }
        GDL.fox(c, { x: f.x, y: f.y, face: f.face, size: 1.9, coat: f.tok ? '#c2202e' : '#54406f', scarf: INK, run: f.run, windup: wind, arm: f.arm, lean: f.st === 'hurt' ? -0.4 : 0, flash: f.hurt > 0.5 });
        if (v.show && f.tok) { c.fillStyle = '#ffcf33'; c.beginPath(); c.arc(f.x, f.y - 41, 6.4, 0, 7); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke(); c.fillStyle = INK; c.fillRect(f.x - 1, f.y - 44.4, 2, 7); }
      }]);
      list.push([m.y, () => { if (sim.down) { c.save(); c.translate(m.x, m.y); c.rotate(-1.4); GDL.fox(c, { x: 4, y: 6, size: 2.2, coat: '#3b2bb0' }); c.restore(); } else GDL.fox(c, { x: m.x + m.arm * 5 * m.face, y: m.y, face: m.face, size: 2.2, coat: '#3b2bb0', scarf: '#fff', run: m.run, arm: m.arm, lean: m.arm * 0.14, flash: ow > 0.6 }); }]);
      list.sort((a, b) => a[0] - b[0]).forEach(e => e[1]());
      for (const p of puffs) { c.globalAlpha = p.t; c.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { const a = i * 1.047; c.beginPath(); c.arc(p.x + Math.cos(a) * 18 * (1.2 - p.t), p.y - 12 + Math.sin(a) * 14 * (1.2 - p.t), 6 * p.t, 0, 7); c.fill(); } c.globalAlpha = 1; }
      if (ow > 0.05) { c.fillStyle = `rgba(194,32,46,${ow * 0.3})`; c.fillRect(0, 0, W, H); }
      c.fillStyle = INK; c.beginPath(); c.roundRect(10, H - 18, 132, 11, 5.5); c.fill(); if (m.hp > 0) { c.fillStyle = m.hp > 30 ? '#fff' : '#ffcf33'; c.beginPath(); c.roundRect(12, H - 16, Math.max(5, 128 * m.hp / 100), 7, 3.5); c.fill(); }
      if (v.show) for (let i = 0; i < cfg.tokens; i++) { c.fillStyle = i < cfg.tokens - sim.held() ? '#ffcf33' : 'rgba(34,25,63,.3)'; c.beginPath(); c.arc(W - 15 - i * 15, H - 12.5, 5.6, 0, 7); c.fill(); }
    }
    S = GDL.stage(root, { dt: DT, tick, draw, map: { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', KeyJ: 'hit', Space: 'hit' }, onPress: k => { if (k === 'hit') sim.punch(); } });
    S.cv.addEventListener('pointerdown', () => sim.punch());
    const ui = GDL.bind(root, n => { v = n; const redo = cfg.tokens !== n.tokens || cfg.steal !== n.steal; cfg.tokens = n.tokens; cfg.steal = n.steal; if (redo) reset(); }); ui.set({});
    return { preset: o => ui.set(o), debug: { get sim() { return sim; }, tick, draw }, destroy: S.destroy };
  };
})();
