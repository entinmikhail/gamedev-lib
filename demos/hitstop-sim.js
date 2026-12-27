// Удар по груше покадрово: замах, касание, пауза, отлёт. Всё считается в кадрах, 60 в секунду.
(() => {
  const MOVES = {
    light: { wind: 4, rec: 10, kick: 0.036, scale: 0.6 },   // слабый удар замирает короче сильного
    heavy: { wind: 9, rec: 20, kick: 0.085, scale: 1 },
  };
  const THIRD = 32; // через столько кадров после касания бьёт третий: реакция плюс замах

  // cfg: { stop: кадров паузы у сильного удара, third: есть ли третий боец }
  function create(cfg) {
    const s = { phase: 'idle', move: null, f: 0, freeze: 0, total: 0, bag: 0, vel: 0, third: -1, stun: 0, next: null, film: [], combo: 0 };
    s.press = kind => { if (s.phase === 'idle' && !s.stun) begin(kind); else s.next = kind; };
    const begin = kind => { s.move = kind; s.phase = 'wind'; s.f = 0; s.film = []; };
    s.step = () => {
      const ev = [], m = MOVES[s.move];
      if (s.third >= 0 && ++s.third === THIRD) {
        const busy = s.phase !== 'idle';
        ev.push({ type: busy ? 'punished' : 'dodged' });
        if (busy) { s.phase = 'idle'; s.freeze = 0; s.stun = 40; s.next = null; }
      }
      if (s.third > THIRD + 18) s.third = -1;
      if (s.stun > 0) s.stun--;
      if (s.freeze > 0) {
        s.film.push('stop');
        if (--s.freeze === 0) { s.vel += m.kick; ev.push({ type: 'release', move: s.move }); }
        return ev;                                            // мир стоит, живёт только дрожь
      }
      s.vel += -0.0045 * s.bag; s.vel *= 0.985; s.bag += s.vel;
      if (s.phase === 'wind') {
        s.film.push('wind');
        if (++s.f >= m.wind) {
          s.phase = 'rec'; s.f = 0; s.total = s.freeze = Math.round(cfg.stop * m.scale);
          if (cfg.third && s.third < 0) s.third = 0;
          ev.push({ type: 'hit', move: s.move, stop: s.freeze });
          if (!s.freeze) { s.vel += m.kick; ev.push({ type: 'release', move: s.move }); }
        }
      } else if (s.phase === 'rec') {
        s.film.push('rec');
        if (++s.f >= m.rec) s.phase = 'idle';
      }
      if (s.phase === 'idle' && s.next && !s.stun) { const n = s.next; s.next = null; begin(n); }
      return ev;
    };
    return s;
  }
  globalThis.HitSim = { MOVES, THIRD, create };
})();
