/* Water under the skyline: rows of characters that grow and spread from the middle as they come nearer,
   each lit by whatever the city shows straight above it.
   Water.mount({ canvas, city })      city: the element holding the skyline's canvases, standing on the waterline */
window.Water = (() => {
  const FRAME = 70;                               // ms between frames
  const FAR = 7, NEAR = 24;                       // row height in px at the shore and at the bottom edge
  const STRETCH = 1.25;                           // how much taller than the water the mirrored city is
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function mount({ canvas, city }) {
    const x = canvas.getContext('2d');
    const small = document.createElement('canvas'), s = small.getContext('2d', { willReadFrequently: true });
    let w, h, px, rows, sw, sh, raf, last = 0, read = -1e9, seen = false;

    function layout() {
      const dpr = Math.min(2, devicePixelRatio || 1);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      rows = [];
      for (let y = 1; y < h;) { const t = y / h, lh = FAR + (NEAR - FAR) * t; rows.push({ y, t, lh }); y += lh; }
      read = -1e9;
    }
    // the city as a coarse bitmap: its bottom `h * STRETCH` pixels, one sample per 6 x 8
    function look() {
      sw = small.width = Math.ceil(w / 6); sh = small.height = Math.ceil(h * STRETCH / 8);
      const at = city.getBoundingClientRect(), from = canvas.getBoundingClientRect();
      for (const c of city.querySelectorAll('canvas')) {
        const b = c.getBoundingClientRect();
        if (b.width) s.drawImage(c, (b.left - from.left) / 6, (b.top - (at.bottom - h * STRETCH)) / 8, b.width / 6, b.height / 8);
      }
      px = s.getImageData(0, 0, sw, sh).data;
    }
    function draw(ms) {
      const t = ms / 1000, mid = w / 2;
      x.clearRect(0, 0, w, h);
      x.textAlign = 'center'; x.textBaseline = 'top';
      for (const [i, row] of rows.entries()) {
        const { y, lh } = row, cw = lh * .62, scale = lh / FAR;
        const fade = Math.pow(1 - row.t, .8), n = Math.ceil(mid / cw);
        x.font = `${lh * 1.05}px "Geist Mono", monospace`;
        const sy = sh - 1 - Math.min(sh - 1, Math.floor((y + lh / 2) * STRETCH / 8));
        for (let j = -n; j <= n; j++) {
          // position on the water plane, so ripples shrink with distance
          const u = j * cw / scale, z = 60 / scale;
          const wave = Math.sin(u * .11 + z * 2.3 - t * 1.3) + Math.sin(u * .037 - z * 4.1 + t * .9) + Math.sin(u * .29 + i * 2.1 + t * 1.9) * .6;
          const X = mid + j * cw, sx = Math.floor((X + wave * scale * 2.6) / 6);
          let lum = 0, green = 0;
          if (sx >= 0 && sx < sw) {
            const o = (sy * sw + sx) * 4, a = px[o + 3] / 255;
            lum = px[o + 1] * a; green = (px[o + 1] - px[o]) * a;
          }
          const crest = Math.max(0, wave - .7);
          // glyph coverage is thin, so lift it: dim masses come up more than bright ones
          const v = (Math.sqrt(lum) * 17 * Math.max(0, .75 + .35 * wave) + crest * 34) * fade;
          if (v < 10) continue;
          const g = Math.min(175, Math.round(v));
          x.fillStyle = green > 3 ? `rgb(${g * .7 | 0} ${g} ${g * .82 | 0})` : `rgb(${g} ${g} ${g})`;
          x.fillText(wave > 1.5 ? '=' : wave > .2 ? '~' : wave > -.9 ? '-' : '_', X, y);
        }
      }
    }
    function tick(ms) {
      raf = requestAnimationFrame(tick);
      if (!seen || ms - last < FRAME) return;
      last = ms;
      if (ms - read > 250) { read = ms; look(); }  // follows the build and the windows
      draw(calm ? 0 : ms);
    }
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(canvas);
    addEventListener('resize', layout);
    layout();
    raf = requestAnimationFrame(tick);
    return { stop: () => cancelAnimationFrame(raf) };
  }
  return { mount };
})();
