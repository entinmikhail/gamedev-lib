// Уровень: каньон из уступов. Флаг стоит перед последней пропастью, а сама она (бонус со звездой)
// проходится только с Coyote Time.
(() => {
  const tops = [
    // [ширина уступа, высота верха, пропасть после него]
    [120, 110, 30], [70, 110, 42], [60, 100, 50], [70, 108, 50], [64, 96, 56], [110, 108, 76], [130, 108, 0],
  ];
  const solids = [];
  let x = 0;
  for (const [w, y, gap] of tops) { solids.push({ x, y, w, h: 200 }); x += w + gap; }
  const last = solids[solids.length - 2];
  globalThis.CoyoteLevel = { solids, width: x, start: { x: 24, y: 99 }, flag: last.x + 60, star: x - 60 };
})();
