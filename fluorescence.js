/* Hydrogen fluorescence: one far-ultraviolet photon in, one far-ultraviolet and six infrared photons out.
   The molecule, its energy levels, and the two spectra all follow the same clock.

   The path is a real, allowed one for H2 (v = vibration, J = rotation):
     absorb  X(0, 0) -> B(6, 1)    1024.4 A
     emit    B(6, 1) -> X(13, 2)   1608.3 A   the bright line in the fringe maker
     emit    X(13, 2) -> X(9, 4) -> X(6, 2) -> X(4, 2) -> X(2, 2) -> X(1, 2) -> X(0, 0)
             1.762, 1.249, 1.607, 1.403, 2.559, 2.223 um   infrared
   Each infrared step is the likeliest one from its level, except the last, which is a close third.

   Level energies: Komasa et al. 2011. Infrared rates: Wolniewicz et al. 1998. Far-ultraviolet rates:
   Abgrall et al. 2000. All read from the copies in the Cloudy code's data files.
   Line heights are photon rates for this one excited level. Times and distances are schematic. */
(() => {
  const root = document.querySelector('[data-fluorescence]');
  if (!root) return;
  const $ = (s) => root.querySelector(s);
  const scene = $('.fl-scene'), ladder = $('.fl-levels'), caption = $('.fl-caption');
  const playButton = $('[data-play]');
  const narrow = matchMedia('(max-width: 760px)'), still = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Timeline, in seconds ---------- */
  const T = { arrive: 2.5, absorb: 5.7, fuv: 11.7, ir: [19, 24.5, 26.7, 28.9, 31.1, 35.5], end: 41.5 };
  const FLY = 2.6; // time an emitted photon takes to reach its spectrum
  const STEPS = [
    { from: 0, show: .5, text: 'A cold hydrogen molecule sits in its lowest energy level.' },
    { from: T.arrive, show: T.arrive + 2.1, text: 'A far-ultraviolet photon arrives from a nearby star.' },
    { from: T.absorb, show: T.absorb + 2, text: 'The molecule absorbs it. An electron jumps to an excited state and the two atoms spread apart. This lasts about a nanosecond.' },
    { from: T.fuv, show: T.fuv + FLY * .65, text: 'The electron drops back and gives off a far-ultraviolet photon near 1608 Å, a bright line in the next interactive. The molecule is left vibrating strongly.' },
    { from: T.ir[0], show: T.ir[0] + FLY * .65, text: 'Days later, the molecule gives off an infrared photon and vibrates less.' },
    { from: T.ir[1], show: T.ir[4] + FLY * .65, text: 'Four more infrared photons follow over the next few weeks. They are sped up here.' },
    { from: T.ir[5], show: T.ir[5] + FLY * .65, text: 'One last infrared photon, and the molecule is back in its lowest energy level.' },
  ];
  const JUMPS = [
    { at: T.absorb, from: ['X', 0, 0], to: ['B', 6, 1], x: 92, color: 'plum' },
    { at: T.fuv, from: ['B', 6, 1], to: ['X', 13, 2], x: 120, color: 'burgundy' },
    { at: T.ir[0], from: ['X', 13, 2], to: ['X', 9, 4], x: 145, color: 'red', um: 1.7616 },
    { at: T.ir[1], from: ['X', 9, 4], to: ['X', 6, 2], x: 164, color: 'red', um: 1.2485 },
    { at: T.ir[2], from: ['X', 6, 2], to: ['X', 4, 2], x: 182, color: 'red', um: 1.6074 },
    { at: T.ir[3], from: ['X', 4, 2], to: ['X', 2, 2], x: 200, color: 'red', um: 1.4026 },
    { at: T.ir[4], from: ['X', 2, 2], to: ['X', 1, 2], x: 219, color: 'red', um: 2.5585 },
    { at: T.ir[5], from: ['X', 1, 2], to: ['X', 0, 0], x: 239, color: 'red', um: 2.2233 },
  ];

  const clamp = (v) => Math.max(0, Math.min(1, v));
  const ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const mix = (a, b, k) => a + (b - a) * k;
  const n1 = (v) => v.toFixed(1);
  const text = (x, y, s, anchor = 'start', extra = '') => `<text x="${n1(x)}" y="${n1(y)}" text-anchor="${anchor}" ${extra}>${s}</text>`;

  /* ---------- Spectra ---------- */
  // [wavelength, relative strength]. Far ultraviolet in angstroms, infrared in microns.
  const fuvLines = [
    [1024.4, 0.291], [1028.1, 0.536], [1070.0, 0.122], [1073.8, 0.195], [1116.9, 0.059], [1120.9, 0.14],
    [1165.0, 0.167], [1169.1, 0.309], [1218.2, 0.021], [1263.8, 0.177], [1268.1, 0.344], [1363.6, 0.162],
    [1368.0, 0.331], [1459.9, 0.157], [1464.1, 0.327], [1544.8, 0.168], [1548.4, 0.323], [1579.3, 0.092],
    [1582.4, 0.287], [1605.9, 0.569], [1608.3, 1.0], [1622.1, 0.056], [1623.4, 0.139],
  ];
  const irLines = [
    [1.1129, 0.128], [1.1138, 0.051], [1.1279, 0.049], [1.1382, 0.203], [1.1392, 0.108], [1.1426, 0.089],
    [1.1612, 0.553], [1.1672, 0.088], [1.169, 0.1], [1.1896, 0.181], [1.1909, 0.584], [1.2004, 0.073],
    [1.2069, 0.107], [1.2076, 0.287], [1.2251, 0.056], [1.239, 0.168], [1.2419, 0.196], [1.2422, 0.081],
    [1.2485, 0.215], [1.2545, 0.106], [1.2621, 0.27], [1.2651, 0.352], [1.2798, 0.123], [1.2846, 0.315],
    [1.2932, 0.154], [1.3037, 0.072], [1.3181, 0.3], [1.3223, 0.138], [1.327, 0.068], [1.332, 0.159],
    [1.3425, 0.301], [1.3452, 0.124], [1.3541, 0.038], [1.3574, 0.287], [1.3715, 0.284], [1.3728, 0.256],
    [1.3817, 0.146], [1.3888, 0.176], [1.4026, 0.343], [1.4183, 0.185], [1.4211, 0.076], [1.4247, 0.056],
    [1.4313, 0.107], [1.4331, 0.315], [1.4432, 0.038], [1.4611, 0.324], [1.4677, 0.242], [1.4698, 0.089],
    [1.4712, 0.219], [1.487, 0.04], [1.498, 0.369], [1.5002, 0.114], [1.5085, 0.169], [1.5158, 0.177],
    [1.5252, 0.05], [1.5369, 0.326], [1.54, 0.055], [1.5442, 0.035], [1.5607, 0.318], [1.5635, 0.296],
    [1.5812, 0.069], [1.5825, 0.8], [1.5883, 0.173], [1.5953, 0.08], [1.6074, 0.392], [1.6281, 0.145],
    [1.6331, 0.988], [1.6585, 0.267], [1.6613, 0.032], [1.6718, 0.341], [1.675, 0.278], [1.6865, 0.091],
    [1.7086, 0.059], [1.7297, 0.127], [1.7358, 0.329], [1.7604, 0.122], [1.7616, 1.0], [1.7965, 0.387],
    [1.8003, 0.035], [1.8049, 0.151], [1.8061, 0.097], [1.8091, 0.293], [1.8906, 0.192], [1.8919, 0.225],
    [1.9066, 0.169], [1.921, 0.097], [1.9435, 0.347], [1.9446, 0.089], [1.9708, 0.375], [1.9873, 0.127],
    [2.0041, 0.124], [2.0338, 0.795], [2.0841, 0.167], [2.109, 0.084], [2.1216, 0.217], [2.1231, 0.142],
    [2.128, 0.064], [2.1386, 0.085], [2.1542, 0.476], [2.1727, 0.422], [2.2233, 0.798], [2.2253, 0.05],
    [2.287, 0.282], [2.3102, 0.074], [2.3296, 0.389], [2.3372, 0.069], [2.3456, 0.202], [2.3556, 0.522],
    [2.3902, 0.081], [2.4134, 0.963], [2.4283, 0.566], [2.4355, 0.165], [2.4366, 0.157], [2.4375, 0.544],
    [2.4756, 0.14], [2.5014, 0.329], [2.5585, 0.637], [2.5661, 0.122], [2.585, 0.333], [2.604, 0.085],
    [2.6269, 0.924], [2.641, 0.09], [2.6643, 0.2], [2.6876, 0.816], [2.7186, 0.409], [2.7481, 0.209],
  ];
  const FUV = { x: 20, w: 260, min: 1000, max: 1720, lines: fuvLines, width: 3.5, title: 'Far ultraviolet', ends: ['1000 Å', '1700 Å'] };
  const IR = { x: 320, w: 260, min: 1.1, max: 2.7, lines: irLines, width: .007, title: 'Infrared', ends: ['1.1 µm', '2.7 µm'] };
  const BASE = 535, TALL = 88;
  const at = (s, value) => s.x + (value - s.min) / (s.max - s.min) * s.w;
  const lineAt = (s, value) => s.lines.reduce((b, l, i) => (Math.abs(l[0] - value) < Math.abs(s.lines[b][0] - value) ? i : b), 0);
  const peak = (s, i) => ({ x: at(s, s.lines[i][0]), y: BASE - s.lines[i][1] * TALL });
  const outline = (s) => {
    let d = `M${s.x} ${BASE}`;
    for (let i = 0; i <= s.w * 2; i++) {
      const v = s.min + i / (s.w * 2) * (s.max - s.min);
      const h = s.lines.reduce((m, [c, a]) => Math.max(m, a * Math.exp(-(((v - c) / s.width) ** 2) / 2)), .015);
      d += ` L${n1(s.x + i / 2)} ${n1(BASE - h * TALL)}`;
    }
    return `${d} L${s.x + s.w} ${BASE} Z`;
  };
  const shapes = [FUV, IR].map(outline);
  const spectra = () => [FUV, IR].map((s, i) => `
    <path d="${shapes[i]}" fill="var(--orange)" stroke="var(--orange)" stroke-width="1"/>
    <path d="M${s.x} ${BASE} H${s.x + s.w}" stroke="var(--ink)" stroke-width="2.5"/>
    ${text(s.x + s.w / 2, narrow.matches ? 604 : 594, s.title, 'middle', 'font-weight="800"')}
    ${text(s.x, 566, s.ends[0])}${text(s.x + s.w, 566, s.ends[1], 'end')}`).join('');
  const fuvLine = lineAt(FUV, 1608.3);
  const irPhotons = JUMPS.filter((j) => j.um).map((j) => ({ at: j.at, line: lineAt(IR, j.um) }));
  const landed = (s, i, color, k) => {
    if (k <= 0) return '';
    const p = peak(s, i), flash = k < 1 ? `<circle cx="${n1(p.x)}" cy="${n1(p.y)}" r="${n1(8 + 22 * k)}" fill="none" stroke="var(--${color})" stroke-width="3" opacity="${(1 - k).toFixed(2)}"/>` : '';
    return `<path d="M${n1(p.x)} ${BASE} V${n1(p.y)}" stroke="var(--${color})" stroke-width="5"/><circle cx="${n1(p.x)}" cy="${n1(p.y)}" r="7" fill="var(--${color})"/>${flash}`;
  };

  /* ---------- Photons ---------- */
  // A wavy arrow from p to q, drawn between two fractions of the way along
  function photon(p, q, tail, head, wave, color) {
    if (head - tail < .015) return '';
    const L = Math.hypot(q.x - p.x, q.y - p.y), u = { x: (q.x - p.x) / L, y: (q.y - p.y) / L };
    const a = tail * L, b = head * L, tip = 14, stop = Math.max(a, b - tip);
    let d = '';
    for (let s = a; s <= stop; s += 1.5) {
      const fade = Math.min(1, (s - a) / 14, (stop - s) / 14), o = 8 * fade * Math.sin((b - s) / wave * 2 * Math.PI);
      d += `${d ? 'L' : 'M'}${n1(p.x + u.x * s - u.y * o)} ${n1(p.y + u.y * s + u.x * o)}`;
    }
    const e = { x: p.x + u.x * b, y: p.y + u.y * b }, an = Math.atan2(u.y, u.x) * 180 / Math.PI;
    return `<path d="${d}" fill="none" stroke="var(--${color})" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M0 0 L-17 -9 L-17 9 Z" transform="translate(${n1(e.x)} ${n1(e.y)}) rotate(${n1(an)})" fill="var(--${color})"/>`;
  }
  const M = { x: 300, y: 180 }, STAR = { x: 34, y: 58 };
  const outward = (q, r) => { const l = Math.hypot(q.x - M.x, q.y - M.y); return { x: M.x + (q.x - M.x) / l * r, y: M.y + (q.y - M.y) / l * r }; };
  const emitted = (t, start, s, i, wave, color) => {
    const k = (t - start) / FLY;
    if (k <= 0) return '';
    const q = peak(s, i);
    return photon(outward(q, 46), { x: q.x, y: q.y - 4 }, ease((k - .5) * 2), ease(k * 1.5), wave, color) + landed(s, i, color, (k - .67) * 2.4);
  };

  /* ---------- Molecule ---------- */
  let turn = -.5;                                    // rotation angle
  function state(t) {
    const up = ease((t - T.absorb) / .8) - ease((t - T.fuv) / .8);      // 1 while the electron is excited
    const v = 13 * ease((t - T.fuv) / .8) - [4, 3, 2, 2, 1, 1].reduce((sum, drop, i) => sum + drop * ease((t - T.ir[i]) / .3), 0);
    return { up, v, spin: .45 + .5 * up + 1.1 * (ease((t - T.fuv) / .8) - ease((t - T.ir[5]) / .3)) };
  }
  function molecule(t) {
    const { up, v } = state(t);
    const shake = 10 * (Math.max(0, v) / 13) ** .6;
    const reach = 25 + 33 * up + shake * (1 + Math.sin(t * 17)) + 1.5 * up * Math.sin(t * 24);
    const c = Math.cos(turn) * reach, s = Math.sin(turn) * reach, deg = turn * 180 / Math.PI;
    const jolt = clamp((t - T.absorb) / 1.4), ring = jolt > 0 && jolt < 1
      ? `<circle cx="${M.x}" cy="${M.y}" r="${n1(70 + 75 * jolt)}" fill="none" stroke="var(--plum)" stroke-width="4" opacity="${(1 - jolt).toFixed(2)}"/>` : '';
    const atom = (x, y) => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(19 + 6 * up)}" fill="var(--burgundy)" stroke="var(--ink)" stroke-width="2.5"/><text x="${n1(x)}" y="${n1(y + 7)}" text-anchor="middle" class="fl-atom">H</text>`;
    return `${ring}
      <ellipse cx="${M.x}" cy="${M.y}" rx="${n1(reach + 34 + 24 * up)}" ry="${n1(37 + 41 * up)}" transform="rotate(${n1(deg)} ${M.x} ${M.y})" fill="var(--sand)"/>
      <ellipse cx="${M.x}" cy="${M.y}" rx="${n1(reach + 34 + 24 * up)}" ry="${n1(37 + 41 * up)}" transform="rotate(${n1(deg)} ${M.x} ${M.y})" fill="var(--yellow)" stroke="var(--orange)" stroke-width="4" opacity="${up.toFixed(2)}"/>
      <path d="M${n1(M.x - c)} ${n1(M.y - s)} L${n1(M.x + c)} ${n1(M.y + s)}" stroke="var(--ink)" stroke-width="6"/>
      ${atom(M.x - c, M.y - s)}${atom(M.x + c, M.y + s)}`;
  }

  function drawScene(t) {
    const small = narrow.matches, on = (a, b) => t >= a && t < b;
    const k = (t - T.arrive) / (T.absorb - T.arrive);
    const start = { x: 68, y: 74 }, l = Math.hypot(M.x - start.x, M.y - start.y);
    const target = { x: M.x - (M.x - start.x) / l * 50, y: M.y - (M.y - start.y) / l * 50 };
    let labels = '';
    if (on(T.arrive, T.absorb + .3)) labels = text(112, 56, small ? 'FUV photon' : 'Far-ultraviolet photon');
    if (on(T.fuv, T.fuv + FLY + .6)) labels = small ? text(215, 300, 'FUV', 'end') + text(215, 332, 'photon', 'end') : text(225, 312, 'Far-ultraviolet photon', 'end');
    if (irPhotons.some((p) => on(p.at, p.at + FLY + .6))) labels = small ? text(446, 270, 'IR') + text(446, 302, 'photon') : text(440, 286, 'Infrared photon');
    scene.innerHTML = `
      <circle cx="${STAR.x}" cy="${STAR.y}" r="34" fill="var(--orange)"/><circle cx="${STAR.x}" cy="${STAR.y}" r="24" fill="var(--yellow)"/><circle cx="${STAR.x}" cy="${STAR.y}" r="13" fill="var(--cream)"/>
      <g fill="var(--ink)">${spectra()}</g>
      ${emitted(t, T.fuv, FUV, fuvLine, 17, 'burgundy')}${irPhotons.map((p) => emitted(t, p.at, IR, p.line, 40, 'red')).join('')}
      ${k > 0 && k < 1.2 ? photon(start, target, ease((k - .6) * 1.7), ease(k * 1.25), 17, 'plum') : ''}
      ${molecule(t)}
      <g fill="var(--ink)">${text(0, small ? 150 : 120, 'Illuminating')}${text(0, small ? 182 : 144, 'source')}${labels}</g>`;
  }

  /* ---------- Energy levels ---------- */
  // Ground state: v = 0, 1, 2, 13 are drawn with their J levels. v = 3 to 12 are squeezed into one line each.
  function drawLevels(t) {
    const q = narrow.matches ? .7 : 1;
    const y = ([band, v, j]) => q * (band === 'B' ? 118 - 32 * (v - 5) - [0, 4, 12][j]
      : v < 3 ? 560 - 66 * v - [0, 6, 17, 34][j] : v < 13 ? 380 - 12 * (v - 3) : 252 - [0, 6, 17, 34][j]);
    ladder.setAttribute('viewBox', `-8 0 348 ${q < 1 ? 430 : 612}`);
    let level = ['X', 0, 0], out = '', arrows = '', dot = null;
    for (const jump of JUMPS) {
      if (t < jump.at) break;
      const k = ease((t - jump.at) / 1.1), a = y(jump.from), b = mix(a, y(jump.to), k), up = b < a ? -1 : 1;
      if (Math.abs(b - a) > 14) arrows += `<path d="M${jump.x} ${n1(a)} V${n1(b - 10 * up)}" stroke="var(--${jump.color})" stroke-width="4"/><path d="M${jump.x} ${n1(b)} l-7 ${-12 * up} h14 Z" fill="var(--${jump.color})"/>`;
      level = k < 1 ? null : jump.to;
      dot = { x: jump.x, y: b };
    }
    const rung = (l) => {
      const here = level && level.join() === l.join();
      return `<path d="M72 ${n1(y(l))} H250" stroke="var(--ink)" stroke-width="${here ? 6 : 1.5}" opacity="${here ? 1 : .55}"/>`
        + (here ? text(260, y(l) + 7, `J = ${l[2]}`, 'start', 'font-weight="800"') : '');
    };
    for (const v of [5, 6, 7]) {
      for (const j of [0, 1, 2]) out += rung(['B', v, j]);
      out += text(62, y(['B', v, 0]) + 5, `v = ${v}`, 'end', level && level[0] === 'B' && level[1] === v ? 'font-weight="800"' : '');
    }
    const inX = level && level[0] === 'X' ? level[1] : -1;
    for (const v of [0, 1, 2, 13]) {
      for (const j of [0, 1, 2, 3]) out += rung(['X', v, j]);
      out += text(62, y(['X', v, 0]) + 3, `v = ${v}`, 'end', inX === v ? 'font-weight="800"' : '');
    }
    for (let v = 3; v < 13; v++) out += rung(['X', v, inX === v ? level[2] : 0]);
    out += inX > 2 && inX < 13 ? text(62, y(level) + 7, `v = ${inX}`, 'end', 'font-weight="800"')
      : text(62, y(['X', 8, 0]) + 7, '3 to 12', 'end');
    const tags = [[JUMPS[0], 'FUV', 168, -9, 'end'], [JUMPS[1], 'FUV', 168, 10, 'start']]
      .map(([j, s, h, dx, anchor]) => t > j.at + .3 ? text(j.x + dx, h * q + 7, s, anchor, `font-weight="800" style="fill:var(--${j.color})"`) : '').join('');
    const irTags = [[JUMPS[2], 10, 'start'], [JUMPS[7], -11, 'end']].map(([j, dx, anchor]) => t > j.at + .3
      ? text(j.x + dx, (y(j.from) + y(j.to)) / 2 + 6, 'IR', anchor, 'font-weight="800" style="fill:var(--red-deep)"') : '').join('');
    // Each band takes the color of the molecule's cloud in that state
    const band = (top, bottom, color) => `<rect x="-8" y="${n1(top * q)}" width="348" height="${n1((bottom - top) * q)}" fill="var(--${color})"/>`;
    ladder.innerHTML = `${band(34, 127, 'yellow')}${band(209, 572, 'sand')}<g fill="var(--ink)">
        ${text(72, 24 * q + (q < 1 ? 1 : 0), 'Excited electronic state', 'start', 'font-weight="800"')}
        ${text(72, q < 1 ? 422 : 594, 'Ground electronic state', 'start', 'font-weight="800"')}
        ${out}</g>${arrows}${tags}${irTags}
      ${dot && level === null ? `<circle cx="${dot.x}" cy="${n1(dot.y)}" r="9" fill="var(--ink)"/>` : ''}`;
  }

  /* ---------- Clock and controls ---------- */
  let t = 0, playing = !still.matches, seen = false, last = 0, step = -1;
  function draw() {
    drawScene(t); drawLevels(t);
    const now = STEPS.reduce((m, s, i) => (t >= s.from ? i : m), 0);
    if (now !== step) { step = now; caption.innerHTML = `<strong>${step + 1} of ${STEPS.length}</strong> ${STEPS[step].text}`; }
  }
  function setPlaying(on) {
    playing = on;
    playButton.textContent = on ? 'Pause' : 'Play';
    caption.setAttribute('aria-live', on ? 'off' : 'polite');
  }
  const go = (by) => {
    setPlaying(false);
    const next = (step + by + STEPS.length) % STEPS.length;
    t = STEPS[next].show; draw();
  };
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (playing && seen && !document.hidden) {
      t += dt; turn += dt * state(t).spin;
      if (t >= T.end) t = 0;
      draw();
    }
    requestAnimationFrame(frame);
  }
  playButton.addEventListener('click', () => setPlaying(!playing));
  $('[data-back]').addEventListener('click', () => go(-1));
  $('[data-next]').addEventListener('click', () => go(1));
  still.addEventListener('change', () => setPlaying(!still.matches));
  narrow.addEventListener('change', draw);
  new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; }, { threshold: .15 }).observe(root);
  root.hidden = false;
  setPlaying(playing); draw();
  requestAnimationFrame(frame);
})();
