// Админка. Данные лежат в базе артефакта и доступны только владельцу и редакторам:
//   ideas/<id>      идеи для статей (их добавляет Claude)
//   decisions/<id>  решение по идее: verdict yes|no, reason
//   articles/<id>   статус статьи, его видят все
//   reviews/<id>    комментарий к доработке
//   access/admin    метка: кто её видит, у того есть права
{
  const $ = (s, r = document) => r.querySelector(s), esc = GDL.esc, box = $('#admin');
  const NAMES = { graphics: 'Графика', design: 'Геймдизайн', network: 'Сеть', ai: 'ИИ', physics: 'Физика и анимация', sound: 'Звук', levels: 'Уровни и миры' };
  const REASONS = ['Банально', 'Скучно', 'Уже было', 'Слишком сложно'];
  const S = { ready: false, off: '', ideas: null, dec: null, notes: {}, tab: 'ideas', last: null, busy: new Set() };
  let db = null;
  const store = { get: k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

  async function boot() {
    const slow = setTimeout(() => { if (!S.ready && !S.off) { S.off = 'slow'; render(); } }, 10000);
    db = await globalThis.claude?.use?.('db').catch(() => null) ?? null;
    if (!db) { clearTimeout(slow); S.off = 'none'; return render(); }
    const fail = e => { console.error(e); clearTimeout(slow); S.off = 'error'; render(); };
    db.collection('articles').onSnapshot(q => { GDL.status = Object.fromEntries(q.docs.map(d => [d.id, d.data()])); GDL.refresh(); render(); }, fail);
    db.doc('access/admin').onSnapshot(s => {
      if (!s.exists && s.metadata.fromCache) return;
      clearTimeout(slow); S.off = '';
      const was = GDL.isAdmin; GDL.isAdmin = s.exists; $('#nav-admin').hidden = !s.exists; S.ready = true;
      if (s.exists && !was) {
        db.collection('ideas').onSnapshot(q => { S.ideas = q.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => a.order - b.order); render(); }, fail);
        db.collection('decisions').onSnapshot(q => { S.dec = Object.fromEntries(q.docs.map(d => [d.id, d.data()])); render(); }, fail);
        db.collection('reviews').onSnapshot(q => { S.notes = Object.fromEntries(q.docs.map(d => [d.id, d.data()])); render(); }, fail);
      }
      GDL.refresh(); render();
    }, fail);
  }

  async function write(path, data) {
    if (S.busy.has(path)) return false; S.busy.add(path);
    try { if (data) await db.doc(path).set(data); else await db.doc(path).delete(); return true; }
    catch (e) { console.error(e); toast('Не сохранилось. Проверь интернет и попробуй ещё раз.'); return false; }
    finally { S.busy.delete(path); }
  }
  let tt;
  function toast(t) { let e = $('#toast'); if (!e) { e = document.createElement('p'); e.id = 'toast'; e.setAttribute('role', 'status'); document.body.append(e); } e.textContent = t; e.className = 'on'; clearTimeout(tt); tt = setTimeout(() => { e.className = ''; }, 3500); }

  const queue = () => S.ideas.filter(i => !S.dec[i.id]);
  async function decide(id, verdict) {
    const idea = S.ideas.find(i => i.id === id); if (!idea || S.busy.has('decisions/' + id)) return;
    S.last = { id, verdict, title: idea.title };
    const ok = await write('decisions/' + id, { verdict, reason: '', title: idea.title, at: new Date().toISOString() });
    if (scrollY > 80) scrollTo(0, 0);
    if (!ok) { S.last = null; shown = null; render(); }
  }

  let shown = null, frame = '';
  function render() {
    if (box.hidden) return;
    const review = GDL.articles.filter(a => !['published', 'rejected'].includes(GDL.status[a.id]?.status)).length;
    if (!S.ready || !GDL.isAdmin) {
      frame = ''; shown = null;
      const t = S.ready ? 'Админка открыта только владельцу сайта.' : { none: 'Админка работает по ссылке на claude.ai, когда ты вошёл в свой аккаунт. Здесь базы нет.', slow: 'База пока не отвечает. Страница продолжает пробовать.', error: 'Связь с базой потерялась. Обнови страницу.' }[S.off] || 'Открываю админку…';
      box.innerHTML = `<div class="wrap gate"><h1>Админка</h1><p>${t}</p></div>`; return;
    }
    if (!frame) {
      box.innerHTML = `<div class="wrap adm"><h1>Админка</h1><div class="tabs chips" role="group" aria-label="Раздел админки"></div><div class="pane"></div></div>`;
    }
    const left = S.ideas && S.dec ? queue().length : 0;
    $('.tabs', box).innerHTML = [['ideas', 'Идеи', left], ['articles', 'Статьи', review], ['log', 'Решения', 0]].map(([id, n, c]) => `<button type="button" data-tab="${id}" aria-pressed="${S.tab === id}">${n}${c ? ` <b>${c}</b>` : ''}</button>`).join('');
    if (frame !== S.tab) { frame = S.tab; shown = null; $('.pane', box).innerHTML = ''; }
    ({ ideas: deck, articles: list, log })[S.tab]($('.pane', box));
  }

  // Колода
  const cardHTML = i => `<p class="sec">${esc(NAMES[i.section] || i.section)}</p><h2>${esc(i.title)}</h2><p>${esc(i.hook)}</p>
    <p class="play"><b>Что можно потрогать.</b> ${esc(i.demo)}</p>
    ${i.games?.length ? `<p class="games">${i.games.map(g => `<span>${esc(g)}</span>`).join('')}</p>` : ''}
    <p class="src">${(i.sources || []).filter(s => /^https:\/\//.test(s.url)).map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>`).join('')}</p>
    ${i.note ? `<p class="note">Проверить: ${esc(i.note)}</p>` : ''}`;

  function deck(p) {
    if (!S.ideas || !S.dec) { p.innerHTML = '<p>Загружаю идеи…</p>'; return; }
    const q = queue(), top = q[0];
    if (!p.firstElementChild?.classList.contains('deck')) {
      p.innerHTML = `<div class="deck"><div class="why" aria-live="polite"></div><div class="pile"></div><div class="acts"><button type="button" class="no" data-v="no">Нет</button><button type="button" class="undo" data-undo>Вернуть</button><button type="button" class="yes" data-v="yes">Пишем</button></div><p class="tip">Свайп вправо: пишем статью. Влево: не нужна. На клавиатуре работают стрелки.</p></div>`;
      shown = null;
    }
    const key = top ? top.id + '|' + (q[1]?.id || '') : 'empty';
    if (shown !== key) {
      shown = key;
      $('.pile', p).innerHTML = top
        ? `${q[1] ? `<div class="idea under s-${esc(q[1].section)}" aria-hidden="true">${cardHTML(q[1])}</div>` : ''}<div class="idea s-${esc(top.section)}" data-id="${esc(top.id)}">${cardHTML(top)}<i class="stamp y">Пишем</i><i class="stamp n">Нет</i></div>`
        : `<div class="empty"><h2>${S.ideas.length ? 'Колода разобрана' : 'Идей пока нет'}</h2><p>${S.ideas.length ? 'Все решения лежат во вкладке «Решения», их можно изменить.' : 'Новые карточки появятся здесь сами.'}</p></div>`;
      if (q[1]) $('.under', p).inert = true;
      if (top) swipe($('.idea:not(.under)', p));
    }
    for (const b of p.querySelectorAll('[data-v]')) b.disabled = !top;
    $('[data-undo]', p).disabled = !S.last;
    const w = $('.why', p), d = S.last && S.dec[S.last.id];
    w.innerHTML = d?.verdict === 'no' ? `<p>Почему «нет»? Это поможет отбирать темы точнее.</p><div class="chips">${REASONS.map(r => `<button type="button" data-r="${r}" aria-pressed="${d.reason === r}">${r}</button>`).join('')}</div>` : '';
  }

  function fly(el, v) {
    const id = el.dataset.id, calm = matchMedia('(prefers-reduced-motion:reduce)').matches; if (el.dataset.gone) return; el.dataset.gone = 1;
    el.classList.add('fly'); el.style.transform = `translateX(${v === 'yes' ? 120 : -120}%) rotate(${v === 'yes' ? 14 : -14}deg)`; el.style.opacity = 0;
    $(v === 'yes' ? '.y' : '.n', el).style.opacity = 1;
    setTimeout(() => decide(id, v), calm ? 0 : 190);
  }
  function swipe(el) {
    let x0 = 0, dx = 0, id = null, t0 = 0;
    const put = () => { el.style.transform = `translateX(${dx}px) rotate(${dx / 22}deg)`; $('.y', el).style.opacity = Math.max(0, Math.min(1, dx / 90)); $('.n', el).style.opacity = Math.max(0, Math.min(1, -dx / 90)); };
    el.addEventListener('pointerdown', e => { if (e.button || id !== null || e.target.closest('a')) return; id = e.pointerId; x0 = e.clientX; dx = 0; t0 = e.timeStamp; el.classList.remove('back'); });
    el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; dx = e.clientX - x0; if (Math.abs(dx) > 8 && !el.hasPointerCapture(id)) el.setPointerCapture(id); if (Math.abs(dx) > 8) put(); });
    const end = e => {
      if (e.pointerId !== id) return; id = null;
      const fast = Math.abs(dx) > 45 && Math.abs(dx) / (e.timeStamp - t0) > 0.55;
      if (e.type === 'pointerup' && (Math.abs(dx) > Math.min(110, el.clientWidth * 0.3) || fast)) fly(el, dx > 0 ? 'yes' : 'no');
      else { dx = 0; el.classList.add('back'); put(); }
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }

  // Статьи
  const NOW = { published: 'Опубликована', rework: 'На доработке', rejected: 'Отклонена' };
  function list(p) {
    p.innerHTML = `<ul class="arts">${GDL.articles.map(a => { const st = GDL.status[a.id]?.status, n = S.notes[a.id]?.note; return `<li class="f-${a.id}"><div><b>${a.title}</b><p>${NOW[st] || 'Ждёт твоей проверки'}${st === 'rework' && n ? `: ${esc(n)}` : ''}</p></div><a class="btn" href="#${a.id}">${st ? 'Открыть' : 'Прочитать и решить'}</a></li>`; }).join('')}</ul><p class="tip">Кнопки «Опубликовать», «На доработку» и «Отклонить» стоят в конце самой статьи. Пока статья не опубликована, другие люди с аккаунтом claude.ai не увидят её на главной. Это не защита: тексты лежат в открытом репозитории.</p>`;
  }

  function log(p) {
    if (!S.ideas || !S.dec) return;
    const all = Object.entries(S.dec).sort((a, b) => (a[1].at < b[1].at ? 1 : -1));
    const part = (v, t) => { const l = all.filter(([, d]) => d.verdict === v); return `<section><h2>${t}: ${l.length}</h2>${l.length ? `<ul>${l.map(([id, d]) => `<li><span>${esc(d.title)}${d.reason ? ` <em>${esc(d.reason)}</em>` : ''}</span><button type="button" class="btn" data-back="${esc(id)}">Вернуть в колоду</button></li>`).join('')}</ul>` : '<p>Пока пусто.</p>'}</section>`; };
    p.innerHTML = `<div class="log">${part('yes', 'Пишем')}${part('no', 'Не нужны')}</div>`;
  }

  box.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.tab) { S.tab = d.tab; render(); }
    if (d.v) { const el = $('.idea:not(.under)', box); if (el) fly(el, d.v); }
    if ('undo' in d && S.last) { const id = S.last.id; if (await write('decisions/' + id)) { S.last = null; render(); } }
    if (d.r && S.last) { const c = S.dec[S.last.id]; if (c) await write('decisions/' + S.last.id, { ...c, reason: c.reason === d.r ? '' : d.r }); }
    if (d.back) { if (S.last?.id === d.back) S.last = null; write('decisions/' + d.back); }
  });
  addEventListener('keydown', e => {
    if (box.hidden || S.tab !== 'ideas' || e.target.closest?.('input,textarea')) return;
    const v = { ArrowRight: 'yes', ArrowLeft: 'no' }[e.key], el = $('.idea:not(.under)', box); if (v && el) { e.preventDefault(); fly(el, v); }
  });

  // Решение по статье: блок сразу после текста
  GDL.reviewBar = a => {
    const bar = $('#review'); if (!bar) return;
    if (!GDL.isAdmin) { bar.innerHTML = ''; return; }
    const st = GDL.status[a.id]?.status, sig = a.id + st; if (bar.dataset.sig === sig) return; bar.dataset.sig = sig;
    const main = () => {
      bar.innerHTML = `<div class="ask"><p>${NOW[st] || 'Публикуем статью?'}</p><div>${st === 'published' ? '<button type="button" class="btn" data-s="review">Снять с публикации</button>' : '<button type="button" class="btn main" data-s="published">Опубликовать</button>'}<button type="button" class="btn" data-note>На доработку</button>${st === 'rejected' ? '' : '<button type="button" class="btn" data-s="rejected">Отклонить</button>'}</div></div>`;
    };
    const form = () => {
      bar.innerHTML = `<form class="ask"><label for="rework-note">Что поправить?</label><textarea id="rework-note" rows="3" required></textarea><div><button class="btn main">Отправить на доработку</button><button type="button" class="btn" data-cancel>Отмена</button></div></form>`;
      const t = $('textarea', bar); t.value = store.get('note-' + a.id) || S.notes[a.id]?.note || ''; t.oninput = () => store.set('note-' + a.id, t.value); t.focus();
    };
    const save = async (status, note) => {
      const at = new Date().toISOString();
      if (note !== undefined && !(await write('reviews/' + a.id, { note, at }))) return;
      if (await write('articles/' + a.id, { status, at })) { toast({ published: 'Статья опубликована.', rework: 'Комментарий сохранён.', rejected: 'Статья отклонена.', review: 'Статья снята с публикации.' }[status]); if (note !== undefined) { store.set('note-' + a.id, ''); if (status === st) main(); } }
    };
    main();
    bar.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.s) save(b.dataset.s); if ('note' in b.dataset) form(); if ('cancel' in b.dataset) main(); };
    bar.onsubmit = e => { e.preventDefault(); const v = $('textarea', bar).value.trim(); if (v) save('rework', v); };
  };
  GDL.admin = () => { frame = ''; render(); };
  boot();
}
