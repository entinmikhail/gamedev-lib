// Песочница: рисуешь веществами, а мир из 24 тысяч клеток живёт по правилам из sand-sim.js.
(() => {
  const { W, H, CH, M, create } = globalThis.SandSim;
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const COL = { air: '#2b1238', sand: '#ffc860', water: '#3f9df2', oil: '#7a4a2a', wood: '#c9713d', stone: '#6b5a86', fire: '#ff7a2a', smoke: '#5a4568', steam: '#b9d6ee' };
  const RGB = Object.keys(M).map(k => hex(COL[k]));
  const NOISE = Uint8Array.from({ length: W * H }, () => Math.random() * 26);

  const SCENES = {
    beam(s) {
      s.rect(0, 116, W, 12, M.stone); s.rect(14, 60, 10, 56, M.stone); s.rect(168, 60, 10, 56, M.stone);
      s.rect(24, 60, 144, 7, M.wood); s.rect(52, 40, 4, 20, M.wood); s.rect(136, 40, 4, 20, M.wood); s.rect(48, 36, 96, 5, M.wood);
      s.rect(62, 28, 68, 8, M.sand); s.rect(78, 50, 36, 10, M.sand);
    },
    oil(s) {
      s.rect(0, 118, W, 10, M.stone); s.rect(18, 62, 8, 56, M.stone); s.rect(166, 62, 8, 56, M.stone);
      s.rect(26, 88, 140, 30, M.water); s.rect(26, 74, 140, 14, M.oil); s.rect(80, 68, 32, 6, M.wood);
    },
    pit(s) {
      s.rect(0, 118, W, 10, M.stone);
      for (const [x, y, w] of [[20, 44, 52], [96, 62, 60], [34, 84, 66], [130, 92, 40]]) { s.rect(x, y, w, 5, M.stone); s.rect(x, y - 6, 4, 6, M.stone); }
      s.rect(30, 14, 30, 22, M.sand); s.rect(108, 30, 36, 20, M.water);
    },
  };

  GDL.demos.noita = root => {
    root.innerHTML = `
      <div class="stage arena" tabindex="0" aria-label="Песочница. Веди пальцем или мышью, чтобы рисовать веществом."><canvas style="touch-action:none;cursor:crosshair"></canvas><p class="verdict" role="status"></p></div>
      <div class="panel">
        ${GDL.seg('mat', 'Чем рисуешь', [['sand', 'Песок'], ['water', 'Вода'], ['oil', 'Масло'], ['wood', 'Дерево'], ['stone', 'Камень'], ['fire', 'Огонь'], ['air', 'Стереть']])}
        <dl class="score"><div><dt>Считается клеток</dt><dd data-s="cells">0%</dd></div><div><dt>Кусков спит</dt><dd data-s="sleep">0 из 96</dd></div><div><dt>Песчинок</dt><dd data-s="sand">0</dd></div></dl>
        ${GDL.seg('scene', 'Сцена', [['beam', 'Балка'], ['oil', 'Масло на воде'], ['pit', 'Каскад'], ['empty', 'Пусто']])}
        <div class="sliders">${GDL.range('size', 'Размер кисти', 1, 10, 4, '')}</div>
        <div class="row">${GDL.check('chunks', 'Показать, что считается', false)}${GDL.check('all', 'Считать весь мир', false)}${GDL.check('slow', 'Замедлить вчетверо', false)}</div>
      </div>`;
    const V = GDL.verdict(root), sim = create(), off = document.createElement('canvas'); off.width = W; off.height = H;
    const oc = off.getContext('2d'), img = oc.createImageData(W, H), px = img.data;
    let v = {}, S = null, scene = null, t = 0, pen = null, from = null, seenFall = false;

    const load = n => { sim.clear(); SCENES[n]?.(sim); scene = n; seenFall = false; };
    const put = () => {
      const q = n => root.querySelector(`[data-s=${n}]`); let a = 0; for (const c of sim.awake) a += c;
      q('cells').textContent = `${Math.round(sim.cells / (W * H) * 100)}%`; q('sleep').textContent = `${v.all ? 0 : 96 - a} из 96`; q('sand').textContent = sim.count(M.sand);
    };
    function stroke() {
      if (!pen) return; const a = from || pen, n = Math.max(1, Math.ceil(Math.hypot(pen.x - a.x, pen.y - a.y) / 2));
      for (let i = 1; i <= n; i++) sim.paint(Math.round(a.x + (pen.x - a.x) * i / n), Math.round(a.y + (pen.y - a.y) * i / n), v.size, M[v.mat]);
      from = { ...pen };
    }
    function tick() {
      t++; V.tick(1 / 60); stroke(); sim.step();
      if (sim.falling && !seenFall && scene === 'beam') { seenFall = true; V.say('Опора прогорела. Кусок дерева падает целиком, а песок сыплется сам по себе.', 'ok', 4); }
      if (t % 12 === 0) put();
    }
    function draw() {
      const c = S?.c || root.querySelector('canvas').getContext('2d'), g = sim.g;
      for (let i = 0, p = 0; i < g.length; i++, p += 4) {
        const m = g[i], b = RGB[m]; let n = m === M.air ? 0 : m === M.water || m === M.oil ? NOISE[i] >> 2 : NOISE[i], r = b[0], G = b[1], B = b[2];
        if (sim.hot[i] || m === M.fire) { const f = Math.random(); r = 255; G = 90 + f * 130; B = 30 + f * 30; n = 0; }
        px[p] = r - n; px[p + 1] = G - n; px[p + 2] = B - n; px[p + 3] = 255;
      }
      oc.putImageData(img, 0, 0); c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false; c.drawImage(off, 0, 0, c.canvas.width, c.canvas.height);
      if (v.chunks) {
        const k = c.canvas.width / W; c.setTransform(k, 0, 0, k, 0, 0); c.lineWidth = 0.7;
        for (let y = 0; y < sim.CHH; y++) for (let x = 0; x < sim.CW; x++) if (v.all || sim.awake[y * sim.CW + x]) { c.fillStyle = 'rgba(255,255,255,.13)'; c.strokeStyle = '#fff'; c.fillRect(x * CH, y * CH, CH, CH); c.strokeRect(x * CH + 0.5, y * CH + 0.5, CH - 1, CH - 1); }
      }
    }
    S = GDL.stage(root, { dt: 1 / 60, tick, draw, speed: () => (v.slow ? 0.25 : 1) });
    const pos = e => { const b = S.cv.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width * W, y: (e.clientY - b.top) / b.height * H }; };
    let id = null;
    S.cv.addEventListener('pointerdown', e => { id = e.pointerId; try { S.cv.setPointerCapture(id); } catch {} pen = pos(e); from = null; });
    S.cv.addEventListener('pointermove', e => { if (e.pointerId === id) pen = pos(e); });
    for (const n of ['pointerup', 'pointercancel']) S.cv.addEventListener(n, e => { if (e.pointerId === id) { id = pen = from = null; } });
    const ui = GDL.bind(root, n => { v = n; sim.all = n.all; if (n.scene !== scene) load(n.scene); });
    ui.set({ mat: 'fire', scene: 'beam' });
    return { preset: o => { if (o.scene) scene = null; ui.set(o); }, debug: { sim, tick, draw }, destroy: S.destroy };
  };
})();
