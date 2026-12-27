// Общее для демок: цикл с фиксированным шагом, клавиши, кнопки на экране, стик и лис.
(() => {
  // o: { dt, tick, draw, speed?, map?, onPress? }. Возвращает held (что зажато) и destroy.
  GDL.stage = (root, o) => {
    const stage = root.querySelector('.stage'), cv = root.querySelector('canvas'), c = cv.getContext('2d');
    const held = {}, joy = { x: 0, y: 0 }, map = o.map || {};
    let raf = 0, last = 0, acc = 0, shown = true, alive = true;
    const frame = ts => {
      raf = 0; if (!alive || !shown) return;
      acc += Math.min(0.1, (ts - last) / 1000 || 0) * (o.speed?.() ?? 1); last = ts;
      while (acc >= o.dt) { o.tick(); acc -= o.dt; }
      o.draw(); raf = requestAnimationFrame(frame);
    };
    const wake = () => { if (!raf && alive && shown) raf = requestAnimationFrame(frame); };
    const press = (k, on) => { if (on && !held[k]) o.onPress?.(k); held[k] = on ? 1 : 0; };
    const kd = e => {
      const k = map[e.code]; if (!k || !shown || e.ctrlKey || e.metaKey) return;
      const t = e.target, inside = root.contains(t);
      // Стрелки прокручивают страницу, пока читатель не начал играть. Пробел на кнопке нажимает кнопку.
      if (/^(Arrow|Space)/.test(e.code) && !inside) return;
      if (t.closest?.('textarea') || t.type === 'range' || (e.code === 'Space' && t.closest?.('input,button,a'))) return;
      if (t.type === 'radio' && e.code.startsWith('Arrow')) return;
      e.preventDefault(); press(k, true);
    };
    const ku = e => { const k = map[e.code]; if (k) press(k, false); };
    const knob = root.querySelector('.stick i');
    const off = () => { for (const k in held) held[k] = 0; joy.x = joy.y = 0; if (knob) knob.style.transform = ''; };
    addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', off);
    for (const b of root.querySelectorAll('.pad[data-k]')) {
      b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} b.classList.add('on'); press(b.dataset.k, true); });
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { b.classList.remove('on'); press(b.dataset.k, false); });
      b.addEventListener('contextmenu', e => e.preventDefault());
    }
    const stick = root.querySelector('.stick');
    if (stick) {
      let id = null;
      const drag = e => {
        if (e.pointerId !== id) return;
        const b = stick.getBoundingClientRect(), r = b.width / 2;
        let x = (e.clientX - b.left - r) / (r * 0.7), y = (e.clientY - b.top - r) / (r * 0.7);
        const l = Math.max(1, Math.hypot(x, y)); x /= l; y /= l;
        const dead = Math.hypot(x, y) < 0.18; joy.x = dead ? 0 : x; joy.y = dead ? 0 : y;
        knob.style.transform = `translate(${x * r * 0.55}px,${y * r * 0.55}px)`;
      };
      stick.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; try { stick.setPointerCapture(id); } catch {} drag(e); });
      stick.addEventListener('pointermove', drag);
      for (const n of ['pointerup', 'pointercancel']) stick.addEventListener(n, e => { if (e.pointerId === id) { id = null; off(); } });
    }
    stage.addEventListener('pointerdown', () => stage.focus({ preventScroll: true }));
    const ro = new ResizeObserver(() => { const r = Math.min(devicePixelRatio || 1, 2); cv.width = cv.clientWidth * r; cv.height = cv.clientHeight * r; o.draw(); wake(); });
    ro.observe(cv);
    const io = new IntersectionObserver(es => { shown = es[es.length - 1].isIntersecting; if (shown) wake(); else off(); });
    io.observe(stage);
    return {
      stage, cv, c, held, joy, press,
      destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', off); },
    };
  };

  // Плашка с выводом поверх демки. say(текст, 'ok' | 'bad', секунды)
  GDL.verdict = root => {
    const el = root.querySelector('.verdict'); let t = 0;
    return { say(s, kind = 'ok', sec = 3) { el.textContent = s; el.className = 'verdict on ' + kind; t = sec; }, tick(dt) { if (t > 0 && (t -= dt) <= 0) el.classList.remove('on'); } };
  };

  GDL.plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a > 1 && a < 5 && (b < 12 || b > 14) ? few : many; };
  // Кнопка запуска стоит под сценой: на телефоне возвращаем сцену на экран, если она ушла за край
  GDL.showStage = root => { if (root.querySelector('.stage').getBoundingClientRect().top < 56) root.scrollIntoView({ behavior: GDL.calm() ? 'auto' : 'smooth', block: 'start' }); };

  GDL.calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

  // Лис. Точка (x, y) между ступнями, рост около 17 единиц.
  // p: { x, y, face, size, coat, scarf, run, arm: 0..1, windup: 0..1, lean, flash, outline }
  GDL.fox = (c, p) => {
    const INK = '#2a1430', white = p.flash ? '#fff' : null, coat = white || p.coat || '#3b2bb0', light = p.outline ? 'transparent' : '#fff';
    c.save(); c.translate(p.x, p.y); c.scale((p.face || 1) * (p.size || 1), p.size || 1); c.rotate(p.lean || 0);
    c.lineCap = 'round'; c.lineJoin = 'round';
    const leg = Math.sin(p.run || 0) * 2.4 + (p.arm ? 1.6 : 0);
    const shape = () => (p.outline ? c.stroke() : c.fill());
    c.strokeStyle = p.outline || INK; c.lineWidth = p.outline ? 0.9 : 2;
    c.beginPath(); c.moveTo(-2, -3.5); c.lineTo(-2 - leg, -0.8); c.moveTo(2, -3.5); c.lineTo(2 + leg, -0.8); c.stroke();
    c.fillStyle = light; c.beginPath(); c.moveTo(-3, -5); c.quadraticCurveTo(-10, -4, -12, -10); c.quadraticCurveTo(-5, -11, -3, -7); shape();
    c.fillStyle = coat; c.beginPath(); c.roundRect(-4.2, -9, 8.4, 7, 3); shape();
    c.beginPath(); c.moveTo(-3.5, -12); c.lineTo(-3.4, -16.5); c.lineTo(0, -14); c.lineTo(3, -16.5); c.lineTo(4.5, -12); c.quadraticCurveTo(8, -9.5, 7.5, -8.6); c.quadraticCurveTo(2, -6, -3, -7.6); c.closePath(); shape();
    if (!p.outline) {
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(7.5, -8.6); c.quadraticCurveTo(2, -6, -2, -7.8); c.quadraticCurveTo(3, -9, 7.6, -9.2); c.fill();
      c.fillStyle = '#ffcf33'; c.beginPath(); c.arc(2.8, -11, 0.95, 0, 7); c.fill();
    }
    const reach = 4 + (p.arm || 0) * 11 - (p.windup || 0) * 8;
    c.strokeStyle = p.outline || coat; c.lineWidth = p.outline ? 0.9 : 2.4; c.beginPath(); c.moveTo(0, -6); c.lineTo(reach, -6.4); c.stroke();
    c.fillStyle = p.scarf || '#e5432a'; c.beginPath(); c.arc(reach, -6.4, 2.5, 0, 7); shape();
    c.restore();
  };
})();
