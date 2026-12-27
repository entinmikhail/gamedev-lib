// Падающий песок. Мир обновляется снизу вверх, считаются только куски, где что-то менялось.
(() => {
  const W = 192, H = 128, CH = 16, CW = W / CH, CHH = H / CH;
  const M = { air: 0, sand: 1, water: 2, oil: 3, wood: 4, stone: 5, fire: 6, smoke: 7, steam: 8 };
  // Чем больше плотность, тем ниже вещество. Газы легче воздуха и поднимаются.
  const DENS = [0, 5, 3, 2, 99, 99, -1, -2, -2];
  const LIQ = m => m === M.water || m === M.oil, GAS = m => m >= M.fire;
  const burns = m => (m === M.oil ? 0.35 : m === M.wood ? 0.05 : 0);

  function create(rnd = Math.random) {
    const g = new Uint8Array(W * H), life = new Uint8Array(W * H), seen = new Uint32Array(W * H), hot = new Uint8Array(W * H);
    let now = new Uint8Array(CW * CHH).fill(1), soon = new Uint8Array(CW * CHH), tick = 0, dirtyWood = true;
    const s = { W, H, CH, CW, CHH, g, hot, cells: 0, all: false, awake: now, falling: 0 };
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? M.stone : g[y * W + x]);
    // Разбудить кусок и соседей: рядом с границей изменение касается и их
    function wake(x, y) {
      const a = Math.max(0, x - 2) >> 4, b = Math.min(W - 1, x + 2) >> 4, c = Math.max(0, y - 2) >> 4, d = Math.min(H - 1, y + 2) >> 4;
      for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) soon[j * CW + i] = 1;
    }
    function set(x, y, m, l = 0) {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const i = y * W + x; if (g[i] === M.wood || m === M.wood || g[i] === M.stone || m === M.stone) dirtyWood = true;
      g[i] = m; life[i] = l; hot[i] = 0; seen[i] = tick; wake(x, y);
    }
    function swap(x, y, u, v) {
      const i = y * W + x, j = v * W + u, m = g[i], l = life[i]; g[i] = g[j]; life[i] = life[j]; g[j] = m; life[j] = l;
      seen[i] = seen[j] = tick; wake(x, y); wake(u, v);
    }
    // Можно ли веществу m встать в клетку: легче меня снизу, тяжелее меня сверху
    const sinks = (m, x, y) => { const o = at(x, y); return DENS[o] < DENS[m] && DENS[o] < 90; };
    const rises = (m, x, y) => { const o = at(x, y); return o === M.air || (LIQ(o) && m !== M.fire); };

    function flow(x, y, m, dir, reach, ok) {
      let to = 0; for (let k = 1; k <= reach; k++) { if (!ok(m, x + dir * k, y)) break; to = k; }
      if (to) { swap(x, y, x + dir * to, y); return true; } return false;
    }
    function cell(x, y) {
      const i = y * W + x, m = g[i]; if (!m || m === M.stone || seen[i] === tick) return;
      const d = rnd() < 0.5 ? 1 : -1;
      if (hot[i]) return burn(x, y, i, m);
      if (m === M.wood) return;
      if (m === M.sand || LIQ(m)) {
        if (sinks(m, x, y + 1)) return swap(x, y, x, y + 1);
        if (sinks(m, x + d, y + 1) && sinks(m, x + d, y)) return swap(x, y, x + d, y + 1);
        if (sinks(m, x - d, y + 1) && sinks(m, x - d, y)) return swap(x, y, x - d, y + 1);
        if (LIQ(m) && !flow(x, y, m, d, 5, sinks)) flow(x, y, m, -d, 5, sinks);
        return;
      }
      if (m === M.fire) {
        wake(x, y); ignite(x, y);
        if (!life[i]-- || life[i] === 255) return set(x, y, rnd() < 0.4 ? M.smoke : M.air, 90);
      } else { wake(x, y); if (!life[i]) return set(x, y, m === M.steam && rnd() < 0.35 ? M.water : M.air); if (rnd() < 0.7) life[i]--; }
      if (rnd() < 0.25) return;
      if (rises(m, x, y - 1)) return swap(x, y, x, y - 1);
      if (rises(m, x + d, y - 1)) return swap(x, y, x + d, y - 1);
      if (at(x + d, y) === M.air) swap(x, y, x + d, y);
    }
    // Огонь смотрит в случайную сторону и пробует поджечь одного соседа
    function ignite(x, y) {
      const u = x + Math.floor(rnd() * 3) - 1, v = y + Math.floor(rnd() * 3) - 1, o = at(u, v);
      if (o === M.water) { set(u, v, M.steam, 160); return true; }
      if (rnd() < burns(o) && !hot[v * W + u]) { hot[v * W + u] = o === M.oil ? 30 : 160; wake(u, v); }
      return false;
    }
    function burn(x, y, i, m) {
      wake(x, y);
      if (ignite(x, y)) { hot[i] = 0; return; }             // вода потушила
      if (at(x, y - 1) === M.air && rnd() < 0.3) set(x, y - 1, M.fire, 6 + rnd() * 12);
      if (rnd() < 0.8 && !--hot[i]) set(x, y, rnd() < 0.3 ? M.smoke : M.air, 80);
      else if (m === M.oil && sinks(m, x, y + 1)) { const h = hot[i]; hot[i] = 0; swap(x, y, x, y + 1); hot[i + W] = h; }
    }

    // Дерево, потерявшее опору, падает целым куском. Опора: камень, край мира снизу или песок.
    const mark = new Int32Array(W * H);
    function bodies() {
      mark.fill(0); let id = 0; s.falling = 0; const st = [];
      for (let k = 0; k < W * H; k++) {
        if (g[k] !== M.wood || mark[k]) continue;
        id++; st.length = 0; st.push(k); mark[k] = id; const list = []; let held = false;
        while (st.length) {
          const i = st.pop(), x = i % W, y = (i / W) | 0; list.push(i);
          for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
            const o = at(u, v); if (o === M.stone && (u >= 0 && u < W && v >= 0 || v >= H)) held = true;
            if (o === M.sand && v > y) held = true;
            if (o === M.wood && !mark[v * W + u]) { mark[v * W + u] = id; st.push(v * W + u); }
          }
        }
        if (held) continue;
        s.falling++; list.sort((a, b) => b - a);
        for (const i of list) { const x = i % W, y = (i / W) | 0, h = hot[i]; hot[i] = 0; const below = i + W, hb = hot[below]; swap(x, y, x, y + 1); hot[below] = h; hot[i] = GAS(g[i]) || !g[i] ? 0 : hb; }
      }
      dirtyWood = s.falling > 0;
    }

    s.step = () => {
      tick++; s.cells = 0; const t = now; now = soon; soon = t; soon.fill(0); s.awake = now;
      for (let y = H - 1; y >= 0; y--) {
        const row = (y >> 4) * CW, ltr = (tick + y) & 1;
        for (let n = 0; n < CW; n++) {
          const cx = ltr ? n : CW - 1 - n; if (!s.all && !now[row + cx]) continue;
          s.cells += CH;
          for (let k = 0; k < CH; k++) cell(cx * CH + (ltr ? k : CH - 1 - k), y);
        }
      }
      if (dirtyWood || tick % 8 === 0) bodies();
    };
    s.paint = (x, y, r, m) => {
      for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) {
        if (u * u + v * v > r * r + 1) continue; const a = x + u, b = y + v, o = at(a, b);
        if (a < 0 || b < 0 || a >= W || b >= H) continue;
        if (m === M.fire) { if (burns(o)) hot[b * W + a] = o === M.oil ? 30 : 160, wake(a, b); else if (!o) set(a, b, M.fire, 12 + rnd() * 14); continue; }
        if (m === M.air) { set(a, b, M.air); continue; }
        if (o !== M.air && !GAS(o)) continue;
        if (m !== M.wood && m !== M.stone && rnd() < 0.45) continue;
        set(a, b, m);
      }
    };
    s.rect = (x, y, w, h, m) => { for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) set(x + u, y + v, m); };
    s.count = m => { let n = 0; for (const c of g) n += c === m; return n; };
    s.clear = () => { g.fill(0); life.fill(0); hot.fill(0); soon.fill(1); dirtyWood = true; };
    return s;
  }
  globalThis.SandSim = { W, H, CH, M, create };
})();
