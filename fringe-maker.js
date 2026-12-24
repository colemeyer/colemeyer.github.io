/* Fringe maker: one wavelength slider drives three linked pictures.
   1. Schematic: rays traced through an all-reflective, common-path spatial heterodyne spectrometer.
   2. Detector: the stripes that wavelength makes, as bright as the spectrum is there.
   3. Spectrum: a marker that follows the slider.
   The model is simplified. Change the numbers in MODEL to match a real instrument. */
(() => {
  const MODEL = {
    min: 1560, max: 1620,     // wavelength range, angstroms
    start: 1608,
    tuned: 1588,              // wavelength that makes no stripes
    stripesPerAngstrom: 0.8,  // stripes across the detector per angstrom from the tuned wavelength
    tilt: 0.00076,            // beam turn in radians per angstrom, exaggerated so it can be seen
    floor: 0.04,              // light between the lines
    // Example hydrogen spectrum: [center, width, height]. Bright features near 1578 and 1608 A. Not measured data.
    lines: [[1565, 1, .16], [1570.5, 1.1, .26], [1574.5, .9, .34], [1578, 1.3, .8], [1582, .9, .3], [1588, 1.2, .36],
      [1592.5, 1, .16], [1596, 1, .15], [1600.5, 1, .3], [1604.5, 1, .5], [1608, 1.4, .95], [1612.5, 1, .42], [1616.5, .9, .14]],
  };

  const root = document.querySelector('[data-fringe-maker]');
  if (!root) return;
  const $ = (s) => root.querySelector(s);
  const svg = $('.fm-optics'), canvas = $('.fm-detector'), plot = $('.fm-spectrum'), slider = $('input'), note = $('.fm-readout');
  const narrow = matchMedia('(max-width: 760px)');
  const css = getComputedStyle(document.documentElement);
  const hex = (n) => css.getPropertyValue(n).trim();
  const rgb = (n) => [1, 3, 5].map((i) => parseInt(hex(n).slice(i, i + 2), 16));

  const raw = (w) => MODEL.floor + MODEL.lines.reduce((s, [c, d, h]) => s + h * Math.exp(-(((w - c) / d) ** 2) / 2), 0);
  let peak = 0;
  for (let w = MODEL.min; w <= MODEL.max; w += .1) peak = Math.max(peak, raw(w));
  const spectrum = (w) => raw(w) / peak;

  /* ---------- Schematic ---------- */
  const G = { x: 300, y: 500 }, R = { x: 488, y: 237 };       // centers of the grating and the flat mirror
  const beta = Math.atan2(R.x - G.x, G.y - R.y);              // diffraction angle at the tuned wavelength
  const unit = (x, y) => { const l = Math.hypot(x, y); return { x: x / l, y: y / l }; };
  const dirAt = (a) => ({ x: Math.sin(a), y: -Math.cos(a) }); // angle from straight up
  const nR = unit(-1 - Math.sin(beta), Math.cos(beta));       // mirror normals send the tuned beam straight across
  const flat = { p: R, n: nR }, roof = { p: { x: 2 * G.x - R.x, y: R.y }, n: { x: -nR.x, y: nR.y } };
  const meet = (p, d, m) => {
    const t = ((m.p.x - p.x) * m.n.x + (m.p.y - p.y) * m.n.y) / (d.x * m.n.x + d.y * m.n.y);
    return { x: p.x + d.x * t, y: p.y + d.y * t };
  };
  const bounce = (d, m) => { const k = 2 * (d.x * m.n.x + d.y * m.n.y); return { x: d.x - k * m.n.x, y: d.y - k * m.n.y }; };
  // Light comes in along the center line, so the two orders are mirror images of each other about it.
  // In the real layout the roof mirror returns the light at a different height, so it can come back
  // along the same line in this top view and still clear the incoming beam.
  const half = 6;                                             // half beam width
  const fold = { p: { x: G.x, y: 105 }, n: unit(1, 1) };

  // Focusing mirror: images the fringe localization plane, which lies behind the grating,
  // so the beams come together this far behind the detector. They are cut off at the detector.
  const behind = 110;
  // The mirror is a parabola: rays the same distance above and below its center
  // reach the detector at equal and opposite angles to the detector's normal.
  const curveAt = (view, y) => {
    const h = y - fold.p.y, depth = view.dy + behind - fold.p.y;
    return { x: view.cx + h - h * h / depth, y };
  };

  // Follow one ray. order +1 meets the flat mirror first, order -1 the roof mirror first.
  // slope is the beam's lean from the detector's normal; leave it out to get it from the mirror.
  function trace(order, edge, turn, view, slope) {
    const start = { x: G.x + edge, y: G.y }, a = order * (beta + turn);
    const [m1, m2] = order > 0 ? [flat, roof] : [roof, flat];
    let d = dirAt(a);
    const p1 = meet(start, d, m1); d = bounce(d, m1);
    const p2 = meet(p1, d, m2); d = bounce(d, m2);
    const back = { x: p2.x + d.x * (G.y - p2.y) / d.y, y: G.y };
    const s = d.x - order * Math.sin(beta + turn);            // second pass off the grating
    const up = { x: s, y: -Math.sqrt(1 - s * s) };
    const f = meet(back, up, fold), across = bounce(up, fold);
    const aim = { x: view.cx + edge, y: view.dy + behind }, k = across.y / across.x;
    let c = { x: view.cx, y: f.y };
    if (slope === undefined) for (let i = 0; i < 6; i++) c = curveAt(view, f.y + (c.x - f.x) * k);
    else { // where the ray from the fold mirror meets the ray leaving for the detector
      c.x = (aim.x + slope * (aim.y - f.y + f.x * k)) / (1 + slope * k);
      c.y = f.y + (c.x - f.x) * k;
    }
    const lean = (c.x - aim.x) / (aim.y - c.y);
    return { lean, path: [start, p1, p2, back, f, c, { x: aim.x + lean * behind, y: view.dy }] };
  }

  const n1 = (v) => v.toFixed(1);
  const pts = (list) => list.map((p) => `${n1(p.x)},${n1(p.y)}`).join(' ');
  const arrow = (p, q, t, c, o) => {
    const x = p.x + (q.x - p.x) * t, y = p.y + (q.y - p.y) * t, an = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI;
    return `<path d="M9 0 L-6 -7 L-6 7 Z" transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(an)})" fill="var(--${c})" opacity="${o}"/>`;
  };
  const deg = (m) => Math.atan2(m.n.x, -m.n.y) * 180 / Math.PI;

  function drawOptics(w, bright) {
    const small = narrow.matches;
    const view = small ? { w: 720, h: 562, cx: 640, dy: 330 } : { w: 1000, h: 562, cx: 790, dy: 290 };
    svg.setAttribute('viewBox', `0 0 ${view.w} ${view.h}`);
    const turn = (w - MODEL.tuned) * MODEL.tilt;
    const fill = (.12 + .5 * bright).toFixed(2), line = (.45 + .55 * bright).toFixed(2);
    let beams = '';
    // Incoming light
    const top = { x: G.x, y: 0 }, end = { x: G.x, y: G.y };
    beams += `<rect x="${G.x - half}" y="0" width="${2 * half}" height="${G.y}" fill="var(--orange)" opacity="${fill}"/>
      <path d="M${G.x} 0 V${G.y}" stroke="var(--orange)" stroke-width="2" opacity="${line}"/>`;
    const arrows = [arrow(top, end, .37, 'orange', 1)];
    // Both beams lean by the same amount, on opposite sides of the detector's normal
    const lean = (trace(1, 0, turn, view).lean - trace(-1, 0, turn, view).lean) / 2;
    for (const [order, color] of [[1, 'red'], [-1, 'burgundy']]) {
      const [l, r, m] = [-half, half, 0].map((edge) => trace(order, edge, turn, view, order * lean).path);
      for (let i = 0; i < 6; i++) beams += `<polygon points="${pts([l[i], l[i + 1], r[i + 1], r[i]])}" fill="var(--${color})" opacity="${fill}"/>`;
      beams += `<polyline points="${pts(m)}" fill="none" stroke="var(--${color})" stroke-width="2" opacity="${line}"/>`;
      arrows.push(arrow(m[0], m[1], .6, color, 1), arrow(m[1], m[2], .3, color, 1), arrow(m[2], m[3], .72, color, 1),
        arrow(m[3], m[4], .55, color, 1), arrow(m[4], m[5], .5, color, 1), arrow(m[5], m[6], .5, color, 1));
    }
    const glass = 'fill="var(--sand)" stroke="var(--ink)" stroke-width="2.25" stroke-linejoin="round"';
    const teeth = 'l7.5 -9 l7.5 9 '.repeat(18); // groove bottoms sit at G.y, where the beams meet the grating
    const arc = [], rim = [];
    for (let h = -75; h <= 75; h += 7.5) { const c = curveAt(view, fold.p.y + h); arc.push(c); rim.unshift({ x: c.x + 13, y: c.y - 13 }); }
    const T = (x, y, s, anchor = 'start') => `<text x="${x}" y="${y}" text-anchor="${anchor}">${s}</text>`;
    const box = { l: 630, r: 970, t: 362 };
    svg.innerHTML = `${beams}${arrows.join('')}
      <path d="M${G.x - 135} ${G.y} ${teeth}V${G.y + 24} H${G.x - 135} Z" ${glass}/>
      <g transform="translate(${R.x} ${R.y}) rotate(${n1(deg(flat))})"><rect x="-92" y="0" width="184" height="17" ${glass}/></g>
      <g transform="translate(${roof.p.x} ${roof.p.y}) rotate(${n1(deg(roof))})"><rect x="-92" y="0" width="184" height="32" ${glass}/><path d="M-92 16 H92" stroke="var(--ink)" stroke-width="2.25"/></g>
      <g transform="translate(${fold.p.x} ${fold.p.y}) rotate(-45)"><rect x="-88" y="-12" width="176" height="12" ${glass}/></g>
      <polygon points="${pts([...arc, ...rim])}" ${glass}/>
      <rect x="${view.cx - 62}" y="${view.dy}" width="124" height="16" fill="var(--ink)"/>
      ${small ? '' : `<path d="M${view.cx - 62} ${view.dy + 16} L${box.l} ${box.t} M${view.cx + 62} ${view.dy + 16} L${box.r} ${box.t}" stroke="var(--ink)" stroke-width="2" stroke-dasharray="3 7"/>`}
      <g fill="var(--ink)" font-weight="500">
        ${small ? T(G.x - 22, 34, 'Light in', 'end') : T(G.x - 22, 30, 'Light in', 'end')}
        ${T(G.x + (small ? 72 : 92), small ? 32 : 30, 'Fold mirror')}
        ${small ? T(view.cx, view.dy + 46, 'Detector', 'middle') : T(view.cx + 80, view.dy + 14, 'Detector')}
        ${small ? '' : T(view.cx + 92, 112, 'Focusing') + T(view.cx + 92, 140, 'mirror')}
        ${T(small ? 2 : 20, small ? 374 : 350, 'Roof mirror')}${T(small ? 480 : 548, small ? 428 : 272, 'Flat mirror')}
        ${T(G.x + 150, G.y + 19, 'Grating')}
      </g>`;
  }

  /* ---------- Detector ---------- */
  const ramp = ['--ink', '--burgundy', '--red', '--orange', '--yellow', '--cream'].map(rgb);
  const shade = (v) => {
    const p = Math.max(0, Math.min(.9999, v)) * (ramp.length - 1), i = Math.floor(p), f = p - i;
    return ramp[i].map((c, k) => c + (ramp[i + 1][k] - c) * f);
  };
  const COLS = 190, ROWS = 105, image = document.createElement('canvas');
  image.width = COLS; image.height = ROWS;
  const pen = image.getContext('2d'), pixels = pen.createImageData(COLS, ROWS);
  // Fixed grain, so faint light looks noisy but does not flicker while the slider moves
  const grain = Float32Array.from({ length: COLS * ROWS }, () => (Math.random() + Math.random() + Math.random() - 1.5) * .16);
  function drawDetector(w, bright) {
    const count = (w - MODEL.tuned) * MODEL.stripesPerAngstrom;
    for (let x = 0; x < COLS; x++) {
      const v = bright * (.5 + .5 * Math.cos(2 * Math.PI * count * ((x + .5) / COLS - .5)));
      for (let y = 0; y < ROWS; y++) {
        const i = y * COLS + x, c = shade(v + grain[i] * Math.sqrt(v + .01));
        pixels.data.set([c[0], c[1], c[2], 255], i * 4);
      }
    }
    pen.putImageData(pixels, 0, 0);
    const d = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * d); canvas.height = Math.round(canvas.clientHeight * d);
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(image, 0, 0, canvas.width, canvas.height);
  }

  /* ---------- Spectrum ---------- */
  const pad = 14, H = 150, base = H - 34;
  let width = 0, high = 28;
  const xOf = (w) => pad + (w - MODEL.min) / (MODEL.max - MODEL.min) * (width - 2 * pad);
  const yOf = (w) => base - spectrum(w) * (base - high);
  function drawPlot() {
    width = plot.clientWidth;
    if (!width) return;
    high = width < 520 ? 50 : 28; // room for the labels, on two rows when narrow
    plot.setAttribute('viewBox', `0 0 ${width} ${H}`);
    let d = '';
    for (let w = MODEL.min; w <= MODEL.max + .001; w += .15) d += `${d ? 'L' : 'M'}${n1(xOf(w))} ${n1(yOf(w))}`;
    let ticks = '';
    for (let w = MODEL.min; w <= MODEL.max; w += width < 520 ? 20 : 10) {
      const anchor = w === MODEL.min ? 'start' : w === MODEL.max ? 'end' : 'middle';
      ticks += `<path d="M${xOf(w)} ${base} v8"/><text x="${xOf(w) + (anchor === 'start' ? -pad : anchor === 'end' ? pad : 0)}" y="${H - 6}" text-anchor="${anchor}">${w} Å</text>`;
    }
    const t = xOf(MODEL.tuned);
    plot.innerHTML = `<path d="${d} L${xOf(MODEL.max)} ${base} L${xOf(MODEL.min)} ${base} Z" fill="var(--orange)"/>
      <path d="${d}" fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M${pad} ${base} H${width - pad}" stroke="var(--ink)" stroke-width="3"/>
      <path d="M${t} ${high} V${base}" stroke="var(--ink)" stroke-width="2" stroke-dasharray="3 6"/>
      <g class="fm-ticks" stroke="var(--ink)" stroke-width="2">${ticks}<text x="${t}" y="${high - 10}" text-anchor="middle">No stripes here</text><text class="fm-title" x="0" y="16">Example spectrum</text></g>
      <g class="fm-marker"><path d="M0 ${high - 6} V${H - 22}" stroke="var(--burgundy)" stroke-width="4"/><circle r="8" fill="var(--burgundy)" stroke="var(--cream)" stroke-width="3"/></g>`;
  }
  function moveMarker(w) {
    const g = plot.querySelector('.fm-marker');
    if (!g) return;
    g.setAttribute('transform', `translate(${n1(xOf(w))} 0)`);
    g.querySelector('circle').setAttribute('cy', n1(yOf(w)));
  }

  /* ---------- Controls ---------- */
  function update() {
    const w = +slider.value, bright = spectrum(w);
    const stripes = Math.round(Math.abs(w - MODEL.tuned) * MODEL.stripesPerAngstrom);
    drawOptics(w, bright); drawDetector(w, bright); moveMarker(w);
    const seen = stripes ? 'stripes are' : 'even glow is';
    const light = bright > .6 ? `The example spectrum is bright here, so the ${seen} bright.`
      : bright > .15 ? `The example spectrum is faint here, so the ${seen} faint.` : 'There is almost no light here, so the detector is nearly dark.';
    const pattern = stripes ? `The two beams arrive at different angles and make about ${stripes} ${stripes === 1 ? 'stripe' : 'stripes'}.` : 'The two beams line up exactly, so there are no stripes.';
    note.innerHTML = `<strong>${w.toFixed(1)} Å</strong> ${pattern} ${light}`;
    slider.setAttribute('aria-valuetext', `${w.toFixed(1)} angstroms. ${pattern} ${light}`);
    canvas.setAttribute('aria-label', `Detector image. ${pattern} ${light}`);
  }
  Object.assign(slider, { min: MODEL.min, max: MODEL.max, step: .2 });
  slider.value = MODEL.start;
  slider.addEventListener('input', update);
  // The spectrum itself can be dragged too
  const drag = (e) => {
    const r = plot.getBoundingClientRect();
    slider.value = MODEL.min + (e.clientX - r.left - pad) / (r.width - 2 * pad) * (MODEL.max - MODEL.min);
    update();
  };
  plot.addEventListener('pointerdown', (e) => { plot.setPointerCapture(e.pointerId); drag(e); });
  plot.addEventListener('pointermove', (e) => { if (plot.hasPointerCapture(e.pointerId)) drag(e); });
  root.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { slider.value = b.dataset.go; update(); }));

  root.hidden = false;
  new ResizeObserver(() => { drawPlot(); update(); }).observe(root);
})();
