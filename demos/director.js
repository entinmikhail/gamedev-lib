// Отбиваешься от орды, а под ареной бежит график твоего стресса.
(() => {
  const D = globalThis.DirectorSim, { W, PHASES, DT } = D, AH = D.H, H = 240, INK = '#22193f';
  const COL = { build: '#ffcf33', peak: '#ff6a4d', fade: '#c79be8', relax: '#7fd6c0', flat: '#d9d2ec' }, SPAN = 60;

  GDL.demos.director = root => {
    root.innerHTML = `
      <div class="stage arena" tabindex="0" aria-label="Арена с зомби. WASD или стрелки для бега, стрельба автоматическая."><canvas></canvas><p class="verdict" role="status"></p></div>
      <div class="pads net"><div class="stick" aria-label="Джойстик"><i></i></div><p>Веди джойстик, чтобы бежать. Стрельба автоматическая.</p></div>
      <div class="panel">
        <p class="keys">На клавиатуре: WASD или стрелки. Стрельба автоматическая.</p>
        ${GDL.seg('mode', 'Кто управляет ордой', [['director', 'Режиссёр'], ['flat', 'Ровный поток']])}
        <dl class="score" style="grid-template-columns:1.7fr 1fr 1fr"><div><dt>Сейчас</dt><dd data-s="phase">Нагнетание</dd></div><div><dt>Убито</dt><dd data-s="kills">0</dd></div><div><dt>Сбили с ног</dt><dd data-s="downs">0</dd></div></dl>
        <div class="sliders">
          ${GDL.range('peak', 'Порог пика', 20, 100, 70, '', 5)}
          ${GDL.range('relax', 'Отдых', 0, 45, 10, ' с')}
        </div>
      </div>`;
    const V = GDL.verdict(root), cfg = { mode: 'director', peak: 70, relax: 10 }, sim = D.create(cfg);
    let S = null, hist = [], n = 0, aim = 0, run = 0, flash = 0, shots = [], said = '', played = false;
    const TELL = { peak: 'Порог взят. Режиссёр держит пик ещё 4 секунды.', fade: 'Новых зомби больше нет. Он ждёт, пока ты добьёшь этих.', relax: 'Тишина. Можно выдохнуть.', build: 'Отдых кончился. Снова нагнетаем.' };

    function tick() {
      n++; V.tick(DT); const h = S?.held || {}, j = S?.joy || { x: 0, y: 0 };
      const x = (h.r || 0) - (h.l || 0) + j.x, y = (h.d || 0) - (h.u || 0) + j.y; if (x || y) { run += 0.3; played = true; aim = sim.shot ? aim : Math.atan2(y, x); }
      sim.step(x, y);
      if (sim.shot) { aim = Math.atan2(sim.shot.y - sim.me.y, sim.shot.x - sim.me.x); shots.push({ x: sim.me.x, y: sim.me.y, u: sim.shot.x, v: sim.shot.y, t: 1 }); }
      shots = shots.filter(s => (s.t -= 0.14) > 0); if (sim.hurt) { flash = 1; sim.hurt = 0; } flash *= 0.9;
      if (n % 10 === 0) { hist.push([sim.stress, cfg.mode === 'flat' ? 'flat' : sim.phase]); if (hist.length > SPAN * 6) hist.shift(); }
      if (cfg.mode === 'director' && sim.phase !== said) { if (said) V.say(TELL[sim.phase], sim.phase === 'peak' ? 'bad' : 'ok', 3.4); said = sim.phase; }
      if (n % 12 === 0) { const q = k => root.querySelector(`[data-s=${k}]`); q('phase').textContent = cfg.mode === 'flat' ? 'Без фаз' : PHASES[sim.phase]; q('kills').textContent = sim.kills; q('downs').textContent = sim.downs; }
    }
    function draw() {
      const c = S?.c || root.querySelector('canvas').getContext('2d'), k = c.canvas.width / W; c.setTransform(k, 0, 0, k, 0, 0);
      c.save(); c.beginPath(); c.rect(0, 0, W, AH); c.clip();
      c.fillStyle = '#ffe07a'; c.fillRect(0, 0, W, AH); c.fillStyle = '#ffd552';
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) c.fillRect(x * 48 + (y % 2) * 24, y * 24, 24, 24);
      c.strokeStyle = 'rgba(34,25,63,.14)'; c.lineWidth = 1; c.beginPath(); c.arc(sim.me.x, sim.me.y, D.K.engaged, 0, 7); c.stroke();
      for (const d of sim.dead) { c.globalAlpha = d.t * 0.6; c.fillStyle = '#4f8f3a'; c.beginPath(); c.ellipse(d.x, d.y, 9, 6, 0, 0, 7); c.fill(); } c.globalAlpha = 1;
      for (const s of shots) { c.globalAlpha = s.t; c.strokeStyle = '#e5432a'; c.lineWidth = 2; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.u, s.v); c.stroke(); } c.globalAlpha = 1;
      for (const z of sim.zs) {
        c.save(); c.translate(z.x, z.y); c.rotate(z.a || 0); const w = Math.sin(z.w) * 1.6;
        c.strokeStyle = '#3f7a2e'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(2, -4); c.lineTo(9 + w, -3.4); c.moveTo(2, 4); c.lineTo(9 - w, 3.4); c.stroke();
        c.fillStyle = z.v > 45 ? '#2f6b4f' : '#4f8f3a'; c.beginPath(); c.arc(0, 0, 5.6, 0, 7); c.fill(); c.fillStyle = '#d7ecc0'; c.fillRect(2, -2.6, 1.8, 1.8); c.fillRect(2, 0.8, 1.8, 1.8); c.restore();
      }
      const m = sim.me; c.save(); c.translate(m.x, m.y); c.rotate(aim); c.globalAlpha = sim.down > 0 ? 0.45 : 1;
      c.fillStyle = INK; c.beginPath(); c.roundRect(4, -2, 12, 4, 1.5); c.fill(); c.fillStyle = '#3b2bb0'; c.beginPath(); c.arc(0, 0, 7.4, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(1, -3.8, 3, 7.6, 1.4); c.fill(); c.restore();
      c.fillStyle = INK; c.fillRect(m.x - 12, m.y - 16, 24, 3.6); c.fillStyle = sim.hp > 35 ? '#fff' : '#ff6a4d'; c.fillRect(m.x - 11, m.y - 15, 22 * Math.max(0, sim.hp) / 100, 1.6);
      if (flash > 0.05) { c.fillStyle = `rgba(210,40,20,${flash * 0.28})`; c.fillRect(0, 0, W, AH); }
      c.restore();
      // График стресса за последнюю минуту
      const y0 = 234, y1 = 184, X = i => W - (hist.length - i) * W / (SPAN * 6), Y = v => y0 - (y0 - y1) * v / 100;
      c.fillStyle = '#fff'; c.fillRect(0, AH, W, H - AH);
      hist.forEach(([, p], i) => { c.fillStyle = COL[p]; c.fillRect(X(i), AH, W / (SPAN * 6) + 0.6, H - AH); });
      if (cfg.mode === 'director') { c.strokeStyle = 'rgba(34,25,63,.55)'; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(0, Y(cfg.peak)); c.lineTo(W, Y(cfg.peak)); c.stroke(); c.setLineDash([]); }
      c.strokeStyle = INK; c.lineWidth = 2.4; c.lineJoin = 'round'; c.beginPath(); hist.forEach(([v], i) => c.lineTo(X(i), Y(v))); c.stroke();
      c.font = '600 10.5px "Golos Text",sans-serif'; c.fillStyle = INK; c.textAlign = 'left'; let last = null;
      hist.forEach(([, p], i) => { if (p !== last) { last = p; let e = i; while (e < hist.length && hist[e][1] === p) e++; const x = Math.max(4, X(i) + 4), s = p === 'flat' ? 'Стресс' : PHASES[p]; if (X(e) - x > c.measureText(s).width + 2) c.fillText(s, x, AH + 13); } });
    }
    S = GDL.stage(root, { dt: DT, tick, draw, map: { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' } });
    const ui = GDL.bind(root, v => { if (v.mode !== cfg.mode) { sim.restart(); said = ''; } Object.assign(cfg, { mode: v.mode, peak: v.peak, relax: v.relax }); for (const x of ['peak', 'relax']) root.querySelector(`[name=${x}]`).disabled = v.mode === 'flat'; });
    ui.set({});
    return { preset: v => ui.set(v), debug: { sim, tick, draw, get hist() { return hist; } }, destroy: S.destroy };
  };
})();
