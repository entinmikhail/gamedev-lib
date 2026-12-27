// Поле сверху: ставишь холмы, отправляешь сто путников и смотришь, где они прошли.
(() => {
  const T = globalThis.TriSim, { W, H, KINDS, TOWERS, FINDS } = T, VH = 240, INK = '#22193f';
  const SCENES = {
    road: [],
    hills: [['big', 96, 62], ['big', 262, 150], ['mid', 104, 126], ['mid', 150, 84], ['mid', 226, 106], ['mid', 284, 86], ['mid', 178, 160], ['small', 60, 104], ['small', 130, 150], ['small', 206, 66], ['small', 316, 124]],
    boxes: [['box', 90, 70], ['box', 104, 128], ['box', 150, 96], ['box', 230, 124], ['box', 262, 74], ['box', 284, 128]],
  };
  const STYLE = { big: ['#8a6bd1', '#6a4bb5'], mid: ['#4f9d5b', '#37794a'], small: ['#8fbf4e', '#6d9c38'], box: ['#a08c7a', '#7a6858'] };

  GDL.demos.triangles = root => {
    root.innerHTML = `
      <div class="stage arena" tabindex="0" aria-label="Поле сверху. Нажми, чтобы поставить выбранный предмет."><canvas style="cursor:crosshair"></canvas><p class="verdict" role="status"></p></div>
      <div class="panel">
        ${GDL.seg('tool', 'Что ставишь на поле', [['big', 'Гора'], ['mid', 'Холм'], ['small', 'Кочка'], ['box', 'Скала'], ['erase', 'Убрать']])}
        <div class="row"><button type="button" class="btn main" data-go>Отправить сто путников</button><button type="button" class="btn" data-clear>Очистить поле</button></div>
        <dl class="score"><div><dt>Свернули с дороги</dt><dd data-s="stray">0%</dd></div><div><dt>Карты исхожено</dt><dd data-s="spread">0%</dd></div><div><dt>Находок открыто</dt><dd data-s="found">0 из 10</dd></div></dl>
        ${GDL.seg('scene', 'Готовая карта', [['road', 'Только башни'], ['hills', 'Треугольники'], ['boxes', 'Скалы'], ['own', 'Своя']])}
      </div>`;
    const V = GDL.verdict(root), q = s => root.querySelector(s), heat = document.createElement('canvas'); heat.width = W * 2; heat.height = H * 2; const hc = heat.getContext('2d'); hc.scale(2, 2);
    let things = [], sim = null, on = false, S = null, v = {}, scene = null, t = 0;
    const put = () => { q('[data-s=stray]').textContent = `${sim ? Math.round(sim.strayed() * 100) : 0}%`; q('[data-s=spread]').textContent = `${sim ? Math.round(sim.spread() * 100) : 0}%`; q('[data-s=found]').textContent = `${sim ? sim.found.size : 0} из 10`; };
    const wipe = () => { on = false; sim = null; hc.clearRect(0, 0, W, H); put(); };
    const start = () => { wipe(); sim = T.create(things); on = true; };
    function finish() {
      on = false; put(); const a = Math.round(sim.strayed() * 100), f = sim.found.size;
      if (a < 35) V.say(things.length ? 'Почти все прошли той же дорогой. Рельеф никого не заманил.' : 'Почти все прошли от башни к башне. С этим и столкнулись в Nintendo.', 'bad', 8);
      else if (a < 70) V.say(`С дороги свернули ${a}%. Уже лучше, но карта ещё не играет сама.`, 'ok', 8);
      else V.say(`С дороги свернули ${a}%, найдено тайников: ${f}. Теперь у каждого свой путь.`, 'ok', 8);
    }
    function tick() {
      t++; V.tick(1 / 60); if (!on) return;
      for (let n = 0; n < 3 && on; n++) {
        const was = sim.people.map(p => [p.x, p.y]); const go = sim.step(); hc.strokeStyle = 'rgba(229,67,42,.2)'; hc.lineWidth = 2.2; hc.lineCap = 'round';
        sim.people.forEach((p, i) => { if (p.x !== was[i][0] || p.y !== was[i][1]) { hc.beginPath(); hc.moveTo(...was[i]); hc.lineTo(p.x, p.y); hc.stroke(); } });
        if (!go) finish();
      }
      if (t % 10 === 0) put();
    }
    function hill(c, o) {
      const r = KINDS[o.kind].r, [a, b] = STYLE[o.kind], y = o.y + r * 0.55;
      c.fillStyle = 'rgba(34,25,63,.16)'; c.beginPath(); c.ellipse(o.x + r * 0.15, y, r * 1.1, r * 0.34, 0, 0, 7); c.fill();
      if (o.kind === 'box') { c.fillStyle = a; c.fillRect(o.x - r, y - r * 1.5, r * 1.5, r * 1.5); c.fillStyle = b; c.fillRect(o.x + r * 0.5, y - r * 1.5, r * 0.5, r * 1.5); return; }
      const top = y - r * (o.kind === 'big' ? 2 : 1.6); c.fillStyle = a; c.beginPath(); c.moveTo(o.x - r, y); c.lineTo(o.x - r * 0.08, top); c.lineTo(o.x + r * 0.3, y); c.fill(); c.fillStyle = b; c.beginPath(); c.moveTo(o.x + r * 0.3, y); c.lineTo(o.x - r * 0.08, top); c.lineTo(o.x + r, y); c.fill();
      if (o.kind === 'big') { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(o.x - r * 0.08, top); c.lineTo(o.x - r * 0.32, top + r * 0.52); c.lineTo(o.x + r * 0.02, top + r * 0.4); c.lineTo(o.x + r * 0.25, top + r * 0.6); c.fill(); }
    }
    function tower(c, o) { c.fillStyle = INK; c.beginPath(); c.moveTo(o.x - 7, o.y + 6); c.lineTo(o.x - 3.5, o.y - 32); c.lineTo(o.x + 3.5, o.y - 32); c.lineTo(o.x + 7, o.y + 6); c.fill(); c.fillStyle = '#ff9d2e'; c.beginPath(); c.arc(o.x, o.y - 34, 6, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(o.x, o.y - 34, 2.4, 0, 7); c.fill(); }
    function draw() {
      const c = S?.c || q('canvas').getContext('2d'), k = c.canvas.width / W; c.setTransform(k, 0, 0, k, 0, 0);
      c.fillStyle = '#cbe88f'; c.fillRect(0, 0, W, VH); c.fillStyle = '#bfe07e'; for (let i = 0; i < 26; i++) { c.beginPath(); c.ellipse((i * 97) % W, (i * 61) % VH, 20, 6, 0, 0, 7); c.fill(); }
      c.strokeStyle = '#f3e3b0'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.moveTo(TOWERS[0].x, TOWERS[0].y); for (const o of TOWERS) c.lineTo(o.x, o.y); c.stroke();
      c.drawImage(heat, 0, 0, W, H);
      const list = [...things.map(o => [o.y + KINDS[o.kind].r * 0.55, () => hill(c, o)]), ...TOWERS.map(o => [o.y + 6, () => tower(c, o)]), ...FINDS.map((o, i) => [o.y, () => { const f = sim?.found.has(i); c.fillStyle = f ? '#ffcf33' : 'rgba(34,25,63,.28)'; c.beginPath(); for (let j = 0; j < 8; j++) { const r = j % 2 ? 2.4 : f ? 7 : 4.6, a = j * 0.7854 - 1.5708; c.lineTo(o.x + Math.cos(a) * r, o.y - 3 + Math.sin(a) * r); } c.fill(); }])];
      if (sim) for (const p of sim.people) if (!p.done && p.wait <= 0) list.push([p.y + (p.over ? 30 : 0), () => { const lift = p.over ? Math.max(0, 1 - Math.hypot(p.x - p.over.x, p.y - p.over.y) / KINDS[p.over.kind].r) * KINDS[p.over.kind].r * 1.2 : 0, y = p.y - lift; c.fillStyle = '#3b2bb0'; c.beginPath(); c.arc(p.x, y - 6.4, 2, 0, 7); c.fill(); c.fillRect(p.x - 1.8, y - 5, 3.6, 5); }]);
      list.sort((a, b) => a[0] - b[0]).forEach(e => e[1]());
    }
    S = GDL.stage(root, { dt: 1 / 60, tick, draw });
    const ui = GDL.bind(root, n => { v = n; if (n.scene !== scene) { scene = n.scene; if (SCENES[scene]) { things = SCENES[scene].map(([kind, x, y]) => ({ kind, x, y })); wipe(); } } });
    S.cv.addEventListener('pointerup', e => {
      const b = S.cv.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * W, y = Math.min(H - 6, (e.clientY - b.top) / b.height * VH); if (x < 0 || x > W || y < 0) return;
      if (v.tool === 'erase') { const o = things.map(o => [Math.hypot(o.x - x, o.y - y), o]).sort((a, b) => a[0] - b[0])[0]; if (o && o[0] < 34) things = things.filter(z => z !== o[1]); else return; }
      else { if (things.length >= 16) return V.say('Хватит, шестнадцать предметов. Убери что-нибудь лишнее.', 'bad', 3); if (TOWERS.some(o => Math.hypot(o.x - x, o.y - y) < KINDS[v.tool].r + 12)) return V.say('Слишком близко к башне.', 'bad', 2); things = [...things, { kind: v.tool, x, y }]; }
      wipe(); scene = 'own'; ui.set({ scene: 'own' });
    });
    q('[data-go]').onclick = () => { GDL.showStage(root); start(); }; q('[data-clear]').onclick = () => { things = []; wipe(); scene = 'own'; ui.set({ scene: 'own' }); };
    ui.set({}); start();
    return { preset: o => { scene = null; ui.set(o); start(); }, debug: { get sim() { return sim; }, get things() { return things; }, tick, draw }, destroy: S.destroy };
  };
})();
