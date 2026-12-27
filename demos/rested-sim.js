// Одна и та же усталость, поданная как штраф и как бонус. Монстры в демке заменяют часы игры.
(() => {
  const KILLS = 20, FRESH = 8, FADE = 6;   // сколько монстров герой бодр и за сколько устаёт
  const VIEWS = {
    penalty: { from: 1, to: 0.5, need: 500 },     // 100% падает до 50%
    bonus: { from: 2, to: 1, need: 1000 },        // 200% падает до 100%, но уровень вдвое дороже
  };
  const rate = (view, kill) => { const v = VIEWS[view], k = Math.max(0, Math.min(1, (kill - FRESH) / FADE)); return v.from + (v.to - v.from) * k; };
  const gain = (view, kill, mul = 1) => Math.round(100 * rate(view, kill) * mul);
  // Уровень с дробной частью после каждого монстра
  function levels(view, mul = 1) { let xp = 0; const out = [0]; for (let i = 0; i < KILLS; i++) { xp += gain(view, i, mul); out.push(xp / (VIEWS[view].need * mul)); } return out; }
  globalThis.RestedSim = { KILLS, VIEWS, rate, gain, levels };
})();
