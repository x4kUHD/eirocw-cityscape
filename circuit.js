/* Circuit traces on the blueprint's major grid lines, with signals running along them.
   const circuit = Circuit.mount(canvas);
   circuit.layout({ x0, y0, step })    one grid crossing (CSS px in the canvas) and the major line spacing */
window.Circuit = (() => {
  const INK = ['255 255 255', '165 225 190'];   // the same white and green as the lit windows
  const TRACE = .13, SPEED = 110, TAIL = .9;     // trace opacity, px per second, tail length in grid steps
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

  function mount(canvas) {
    const x = canvas.getContext('2d'), base = document.createElement('canvas'), b = base.getContext('2d');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let traces = [], w, h, dpr, step, raf = 0, seen = true;
    let seed;
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;

    function layout(g) {
      dpr = devicePixelRatio || 1; step = g.step; seed = 11;
      const at = canvas.getBoundingClientRect(); w = at.width; h = at.height;
      canvas.width = base.width = Math.round(w * dpr); canvas.height = base.height = Math.round(h * dpr);
      const i0 = Math.ceil(-g.x0 / step), i1 = Math.floor((w - g.x0) / step);
      const j0 = Math.ceil(-g.y0 / step), j1 = Math.floor((h - g.y0) / step);
      const at2 = (i, j) => [Math.round((g.x0 + i * step) * dpr) / dpr + .5 / dpr, Math.round((g.y0 + j * step) * dpr) / dpr + .5 / dpr];
      const used = new Set(), count = Math.round((i1 - i0) * (j1 - j0) / 4);
      traces = [];
      // walk the grid: mostly straight, sometimes a corner, never back, never along a line already wired
      for (let tries = 0; traces.length < count && tries < count * 8; tries++) {
        let i = i0 + Math.floor(rand() * (i1 - i0 + 1)), j = j0 + Math.floor(rand() * (j1 - j0 + 1)), d = Math.floor(rand() * 4);
        const nodes = [at2(i, j)], length = 2 + Math.floor(rand() * 4);
        while (nodes.length <= length) {
          if (rand() < .4) d = (d + (rand() < .5 ? 1 : 3)) % 4;
          const ni = i + DIRS[d][0], nj = j + DIRS[d][1], edge = [i + ni, j + nj] + '';
          if (ni < i0 || ni > i1 || nj < j0 || nj > j1 || used.has(edge)) break;
          used.add(edge); i = ni; j = nj; nodes.push(at2(i, j));
        }
        if (nodes.length < 3) continue;
        traces.push({ nodes, len: (nodes.length - 1) * step, ink: INK[+(rand() < .35)],
          gap: 1.5 + rand() * 5, phase: rand() * 20, back: rand() < .5 });
      }
      wire(); frame(0);
    }

    // the still part: copper and pads
    function wire() {
      b.setTransform(dpr, 0, 0, dpr, 0, 0); b.clearRect(0, 0, w, h);
      b.lineWidth = 1; b.strokeStyle = `rgb(255 255 255 / ${TRACE})`;
      for (const t of traces) {
        b.beginPath(); for (const [px, py] of t.nodes) b.lineTo(px, py); b.stroke();
        for (const [px, py] of [t.nodes[0], t.nodes.at(-1)]) {
          b.fillStyle = '#0a0909'; b.fillRect(px - 3.5, py - 3.5, 7, 7);
          b.strokeStyle = `rgb(255 255 255 / ${TRACE * 2.6})`; b.strokeRect(px - 3, py - 3, 6, 6);
          b.strokeStyle = `rgb(255 255 255 / ${TRACE})`;
        }
      }
    }

    const point = (t, s) => {
      const n = Math.min(t.nodes.length - 2, Math.floor(s / step)), k = s / step - n, [ax, ay] = t.nodes[n], [bx, by] = t.nodes[n + 1];
      return [ax + (bx - ax) * k, ay + (by - ay) * k];
    };

    function frame(ms) {
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, canvas.width, canvas.height); x.drawImage(base, 0, 0);
      if (calm) return;
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.lineWidth = 1.5;
      const tail = step * TAIL;
      for (const t of traces) {
        const run = (t.len + tail) / SPEED, at = (ms / 1000 + t.phase) % (run + t.gap);
        if (at > run) continue;
        const head = at * SPEED, place = s => point(t, t.back ? t.len - s : s);
        for (let s = Math.max(0, head - tail); s < Math.min(t.len, head); s += 6) {
          x.strokeStyle = `rgb(${t.ink} / ${.75 * (1 - (head - s) / tail)})`;
          x.beginPath(); x.moveTo(...place(s)); x.lineTo(...place(Math.min(s + 6, head, t.len))); x.stroke();
        }
        if (head <= t.len) { const [px, py] = place(head); x.fillStyle = `rgb(${t.ink})`; x.fillRect(px - 1.5, py - 1.5, 3, 3); }
        // the far pad lights as the signal lands
        else {
          const [px, py] = place(t.len); x.strokeStyle = `rgb(${t.ink} / ${.9 * (1 - (head - t.len) / tail)})`;
          x.strokeRect(px - 3, py - 3, 6, 6);
        }
      }
    }

    const tick = ms => { raf = requestAnimationFrame(tick); if (seen) frame(ms); };
    if (!calm) raf = requestAnimationFrame(tick);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(canvas);
    return { layout, stop: () => cancelAnimationFrame(raf) };
  }
  return { mount };
})();
