// Каркас сайта: список статей, маршруты по #hash, загрузка текста и демки, общие элементы управления.
const GDL = globalThis.GDL = { demos: {} };

// Новая статья = запись здесь + articles/<id>.html + файлы демки.
GDL.sections = [['graphics', 'Графика'], ['design', 'Геймдизайн'], ['network', 'Сеть']];
GDL.articles = [
  { id: 'snow', section: 'graphics', title: 'Снег, который проминается', lead: 'Тысячи следов в кадре, и ни один не нарисован заранее. Весь секрет в одной чёрно-белой картинке.', cta: 'Помять снег', demo: 'snow', files: ['demos/snow.js'] },
  { id: 'coyote', section: 'design', title: 'Coyote Time: прыжок с воздуха', lead: 'Хорошие платформеры разрешают прыгнуть, когда земли под ногами уже нет. И молчат об этом.', cta: 'Прыгнуть с края', demo: 'coyote', files: ['demos/coyote-physics.js', 'demos/coyote-level.js', 'demos/coyote.js'] },
  { id: 'netcode', section: 'network', title: 'Сетевая задержка: как игра её прячет', lead: 'Враг, в которого ты целишься, на самом деле уже ушёл. Четыре трюка, благодаря которым ты всё равно попадаешь.', cta: 'Выстрелить с пингом', demo: 'netcode', files: ['demos/net-sim.js', 'demos/netcode.js'] },
];

{
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  GDL.esc = esc;

  // Элементы управления демок
  let uid = 0;
  GDL.arrow = a => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M12 5l7 7-7 7" transform="rotate(${a} 12 12)"/></svg>`;
  GDL.seg = (name, label, opts) => `<fieldset class="seg"><legend>${label}</legend><div>${opts.map(([v, t], i) => `<label><input type="radio" name="${name}" id="${name}-${v}" value="${v}"${i ? '' : ' checked'}><span>${t}</span></label>`).join('')}</div></fieldset>`;
  GDL.range = (name, label, min, max, val, unit, step = 1) => `<label class="range" for="r-${name}"><span>${label}</span><output data-unit="${unit}">${val}${unit}</output><input type="range" id="r-${name}" name="${name}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
  GDL.check = (name, label, on) => `<label class="check"><input type="checkbox" id="c-${name}" name="${name}"${on ? ' checked' : ''}><span>${label}</span></label>`;
  GDL.bind = (root, onChange) => {
    const all = [...root.querySelectorAll('input[name]')];
    const get = () => {
      const v = {};
      for (const i of all) {
        if (i.type === 'radio') { if (i.checked) v[i.name] = i.value; else v[i.name] ??= ''; }
        else v[i.name] = i.type === 'checkbox' ? i.checked : +i.value;
      }
      return v;
    };
    const paint = () => { for (const i of all) if (i.type === 'range') { const o = i.parentElement.querySelector('output'); o.textContent = i.value + o.dataset.unit; } };
    const mark = (n, val) => { for (const i of all) if (i.name === n) i.checked = i.value === val; };
    const set = o => {
      for (const i of all) if (i.name in o) { if (i.type === 'radio') i.checked = i.value === String(o[i.name]); else if (i.type === 'checkbox') i.checked = !!o[i.name]; else i.value = o[i.name]; }
      paint(); onChange(get());
    };
    root.addEventListener('input', e => { if (e.target.name) { paint(); onChange(get()); } });
    return { get, set, mark };
  };

  const loaded = {};
  const load = src => loaded[src] ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete loaded[src]; no(new Error(src)); }; document.head.append(s); });
  const loadAll = async files => { for (const f of files) await load(f); };

  // Статус из админки: published | rework | rejected, иначе статья ждёт проверки
  GDL.status = {}; GDL.isAdmin = null;
  const NAMES = { published: '', rework: 'На доработке', rejected: 'Отклонена', review: 'Ждёт проверки' };
  GDL.statusName = id => NAMES[GDL.status[id]?.status ?? 'review'];
  const visible = a => GDL.isAdmin !== false || GDL.status[a.id]?.status === 'published';

  const ART = {
    snow: `<svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="260" fill="#ffd0b0"/><circle cx="292" cy="66" r="30" fill="#fff4dc"/><path d="M0 112 60 70l46 34 58-52 74 62 60-34 102 46v60H0z" fill="#c9a3cf"/><path d="M0 130q90-34 200-10t200-14v154H0z" fill="#f4ecff"/><path d="M0 176q120-40 220-14t180-18v116H0z" fill="#d9d2fb"/>${[[58, 236, 1.5], [128, 226, 1.3], [180, 200, 1.12], [238, 192, .96], [276, 172, .8], [318, 166, .68], [340, 151, .55]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(62)"><path d="M-9-20C-14-34 10-36 9-18 8-6 7-2 6 4H-6C-7-4-7-10-9-20zM-6 9H6C8 22-7 23-6 9z" fill="#6a5bd0"/><path d="M-5-19C-8-29 8-30 6-17 5-8 4-4 4 2H-3C-4-6-4-10-5-19z" fill="#3b2bb0"/></g>`).join('')}</svg>`,
    coyote: `<svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="260" fill="#ffc860"/><circle cx="306" cy="62" r="28" fill="#fff3cf"/><path d="M200 260V120l8-14h52l10 16 6 138zM330 260V96l10-8h60v172z" fill="#ec7a34"/><path d="M0 122h142q8 0 8 8l-6 130H0z" fill="#8f2a24"/><path d="M0 116h146q8 0 8 8t-8 8H0z" fill="#fff0c2"/><path d="M0 156h96v7H0zM0 188h70v7H0z" fill="#b5452f"/><path d="M158 108h64" stroke="#fff" stroke-width="5" stroke-dasharray="2 11" stroke-linecap="round"/><path d="M212 74q40-62 104 4" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="2 11" stroke-linecap="round"/><g transform="translate(196 114) scale(4.1)"><path d="M-3-5Q-10-6-12-12-5-12-3-7z" fill="#fff"/><path d="M-2-4-5-1M2-4 6-2" stroke="#2a1430" stroke-width="2" stroke-linecap="round"/><rect x="-4.2" y="-9" width="8.4" height="7" rx="3" fill="#3b2bb0"/><path d="M-3.5-12-3.4-16.5 0-14 3-16.5 4.500-12Q8-9.500 7.500-8.600 2-6-3-7.600z" fill="#3b2bb0"/><path d="M7.500-8.600Q2-6-2-7.800 3-9 7.600-9.200z" fill="#fff"/><circle cx="2.800" cy="-11" r="1.100" fill="#ffcf33"/></g></svg>`,
    netcode: `<svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="260" fill="#ffe08a"/>${[0, 1, 2, 3, 4].map(y => [0, 1, 2, 3].map(x => `<rect x="${x * 104 + (y % 2) * 52}" y="${y * 52}" width="52" height="52" fill="#ffd35c"/>`).join('')).join('')}<rect x="318" y="34" width="34" height="122" rx="6" fill="#22193f"/><rect x="323" y="39" width="24" height="106" rx="4" fill="#4a3b78"/><path d="M96 196 236 118" stroke="#e5432a" stroke-width="6"/><g transform="translate(74 208) rotate(-29)"><rect x="12" y="-8" width="40" height="16" rx="5" fill="#22193f"/><circle r="30" fill="#e5432a"/><circle r="20" fill="#f0745c"/><rect x="4" y="-14" width="11" height="28" rx="5" fill="#fff"/></g><g transform="translate(250 108) rotate(-30)"><circle r="30" fill="#3b2bb0"/><circle r="20" fill="#6657d4"/><rect x="4" y="-14" width="11" height="28" rx="5" fill="#fff"/></g><path d="M282 88l28-18" stroke="#22193f" stroke-width="4" stroke-dasharray="1 9" stroke-linecap="round"/><circle cx="366" cy="58" r="30" fill="none" stroke="#3b2bb0" stroke-width="5" stroke-dasharray="9 8"/></svg>`,
  };

  let filter = 'all';
  function cards() {
    const list = GDL.articles.filter(visible);
    $('.chips').innerHTML = [['all', 'Всё'], ...GDL.sections].map(([id, n]) => `<button type="button" aria-pressed="${filter === id}" data-f="${id}">${n}</button>`).join('');
    $('.cards').innerHTML = list.filter(a => filter === 'all' || a.section === filter).map(a => {
      const st = GDL.statusName(a.id);
      return `<a class="card f-${a.id}" href="#${a.id}"><div class="art">${ART[a.id] || ''}</div><div class="txt"><p>${GDL.sections.find(s => s[0] === a.section)[1]}${st && GDL.isAdmin ? ` <em>${st}</em>` : ''}</p><h3>${a.title}</h3><p>${a.lead}</p><span class="go">${a.cta}</span></div></a>`;
    }).join('') || '<p class="wrap none">Здесь пока нет опубликованных статей.</p>';
  }
  $('.chips').addEventListener('click', e => { const f = e.target.dataset?.f; if (f) { filter = f; cards(); } });

  let live = null, now = null, turn = 0;
  const stop = () => { live?.destroy(); live = null; };
  const show = id => { for (const m of document.querySelectorAll('main')) m.hidden = m.id !== id; };

  async function home() {
    show('home'); document.title = 'Gamedev lib'; cards();
    const box = $('.hero .snow'), t = turn; box.textContent = '';
    try { await load('demos/snow.js'); if (t === turn) live = GDL.demos.snowHero(box); } catch (e) { console.error(e); }
  }
  addEventListener('touched', () => $('.hero .hint').classList.add('gone'));

  async function article(a) {
    const t = turn, box = $('#article'); show('article'); document.title = a.title;
    box.innerHTML = `<div class="head f-${a.id}"><div class="wrap"><p>${GDL.sections.find(s => s[0] === a.section)[1]}</p><h1>${a.title}</h1><p class="lead">${a.lead}</p></div><div class="demo wide"><p class="load">Загружаю демку…</p></div></div><div class="body wrap"><p class="load">Загружаю текст…</p></div><div id="review" class="wrap"></div><div class="next"></div>`;
    GDL.reviewBar?.(a);
    const text = fetch(`articles/${a.id}.html`).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); });
    text.then(h => { if (t === turn) { $('.body', box).innerHTML = h; next(a); GDL.comments?.(a); } }, () => { if (t === turn) $('.body', box).innerHTML = '<p>Текст не загрузился. Обнови страницу.</p>'; });
    try { await loadAll(a.files); if (t !== turn) return; const d = $('.demo', box); d.textContent = ''; live = GDL.demos[a.demo](d); GDL.live = live; }
    catch (e) { console.error(e); if (t === turn) $('.demo', box).innerHTML = '<p class="load">Демка не загрузилась. Обнови страницу.</p>'; }
  }
  function next(a) {
    const l = GDL.articles.filter(visible).filter(x => x !== a);
    $('.next').innerHTML = l.length ? `<div class="wrap"><h2>Дальше</h2></div><div class="cards">${l.map(x => `<a class="card small f-${x.id}" href="#${x.id}"><div class="art">${ART[x.id] || ''}</div><div class="txt"><h3>${x.title}</h3></div></a>`).join('')}</div>` : '';
  }

  // Кнопки «Попробуй» внутри текста выставляют настройки демки и возвращают к ней
  $('#article').addEventListener('click', e => {
    const b = e.target.closest('[data-preset]'); if (!b || !live?.preset) return;
    live.preset(JSON.parse(b.dataset.preset));
    $('.demo').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  $('[data-topics]').addEventListener('click', () => setTimeout(() => $('#topics').scrollIntoView({ block: 'start' }), 30));

  function route() {
    const id = location.hash.slice(1); if (id === now) return;
    now = id; turn++; stop(); scrollTo(0, 0);
    const a = GDL.articles.find(x => x.id === id);
    if (a) article(a); else if (id === 'admin') { show('admin'); document.title = 'Админка'; GDL.admin?.(); } else home();
  }
  GDL.refresh = () => { const a = GDL.articles.find(x => x.id === now); if (!$('#home').hidden) cards(); if (a) { GDL.reviewBar?.(a); GDL.comments?.(a); if ($('.next').innerHTML) next(a); } };
  addEventListener('hashchange', route);
  addEventListener('DOMContentLoaded', route);
}
