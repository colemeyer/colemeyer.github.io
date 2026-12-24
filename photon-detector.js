/* Photon detector: simulated photons build up a spatial heterodyne interferogram,
   then the detector reads out: bottom rows slide off to the right, the rest drop down,
   and a new exposure begins. No dependencies.

   <header class="photon-host" id="hero">
     <h1><span data-quiet="title">Cole</span><br><span data-quiet="title">Meyer</span></h1>
     <p data-quiet>Body text</p>
     <button id="pause">Pause photons</button>
   </header>
   <script src="photon-detector.js"></script>
   <script>PhotonDetector.mount('#hero', { button: '#pause' });</script>

   data-quiet          photons are hidden behind this block
   data-quiet="title"  same, trimmed to the real letter shapes (one span per line)
   Each photon is drawn from a simulated three-line interferogram. It is illustrative, not measured data. */
(function (root) {
const DEFAULTS = {
  look: {
    pitch: 6,        // px between detector pixels
    dot: 5,          // dot size in px
    round: true,     // round dots, or square pixels
    rows: 12,        // pixel rows that leave per readout step
    colors: ['--burgundy', '--plum', '--red'], // CSS variables or any CSS color
    fill: 0.0062,    // photons per square px in a full exposure
  },
  time: { expose: 16, hold: 1.1, slide: 0.36, drop: 0.2, rest: 0.6 }, // seconds
};
const FALLBACK = { '--burgundy': '#8c2450', '--plum': '#3b2358', '--red': '#d9432f' };

class PhotonDetector {
  static mount(host, options) { return new PhotonDetector(host, options); }
  constructor(host, options = {}) {
    this.host = typeof host === 'string' ? document.querySelector(host) : host;
    if (!this.host) throw new Error('PhotonDetector: host element not found');
    const css = getComputedStyle(this.host);
    this.look = { ...DEFAULTS.look, ...options.look };
    this.time = { ...DEFAULTS.time, ...options.time };
    this.look.colors = this.look.colors.map((c) => c.startsWith('--') ? (css.getPropertyValue(c).trim() || FALLBACK[c] || '#000') : c);
    if (css.position === 'static') this.host.style.position = 'relative';
    this.cv = document.createElement('canvas');
    this.cv.setAttribute('aria-hidden', 'true');
    this.cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
    this.host.prepend(this.cv);
    this.mq = matchMedia('(prefers-reduced-motion: reduce)');
    this.on = !this.mq.matches; this.last = 0; this.seen = true;
    this.onMq = () => this.set(!this.mq.matches);
    this.mq.addEventListener('change', this.onMq);
    this.button = typeof options.button === 'string' ? document.querySelector(options.button) : options.button;
    this.onClick = () => this.toggle();
    if (this.button) this.button.addEventListener('click', this.onClick);
    this.set(this.on);
    this.ro = new ResizeObserver(() => { this.setup(); this.draw(); });
    this.ro.observe(this.cv);
    this.io = new IntersectionObserver((e) => { this.seen = e[e.length - 1].isIntersecting; });
    this.io.observe(this.cv);
    if (document.fonts) document.fonts.ready.then(() => { if (this.w) { this.findQuiet(); this.draw(); } });
    const loop = (now) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
      if (this.w && this.on && this.seen && !document.hidden) { this.step(dt); this.draw(); }
    };
    this.raf = requestAnimationFrame(loop);
  }
  set(on) { this.on = on; if (this.button) this.button.textContent = on ? 'Pause photons' : 'Play photons'; }
  play() { this.set(true); }
  pause() { this.set(false); }
  toggle() { this.set(!this.on); }
  destroy() {
    cancelAnimationFrame(this.raf); this.ro.disconnect(); this.io.disconnect();
    this.mq.removeEventListener('change', this.onMq);
    if (this.button) this.button.removeEventListener('click', this.onClick);
    this.cv.remove();
  }
  // Interferogram: three emission lines, each a cosine of its own spatial frequency, sharing one cross tilt
  fringe(x, y) {
    const lines = [[9, 1], [11.5, 0.75], [15, 0.5]];
    let s = 0;
    for (const [f, b] of lines) s += b * (1 + Math.cos(6.28318 * (f * (x - 0.5) * this.span + 3 * y)));
    return Math.pow(s / 4.5, 2.6);
  }
  // Text blocks sit in front of the detector, so photons are hidden behind them
  findQuiet() {
    const c = this.cv, r = c.getBoundingClientRect(), k = this.w / (r.width || this.w);
    this.quiet = [...c.parentElement.querySelectorAll('[data-quiet]')].map((e) => {
      const q = e.getBoundingClientRect(), p = this.look.pitch;
      let top = (q.top - r.top) * k - 6, end = (q.bottom - r.top) * k + 4;
      if (e.dataset.quiet === 'title') {
        const s = getComputedStyle(e), g = document.createElement('canvas').getContext('2d');
        g.font = s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily;
        const m = g.measureText(e.textContent), base = (q.top - r.top) * k + m.fontBoundingBoxAscent;
        top = base - m.actualBoundingBoxAscent - 8; end = base + m.actualBoundingBoxDescent + 8;
      }
      const x = Math.floor(((q.left - r.left) * k - 12) / p) * p, y = Math.floor(top / p) * p;
      return [x, y, Math.ceil(((q.right - r.left) * k + 12 - x) / p) * p, Math.ceil((end - y) / p) * p];
    });
  }
  setup() {
    const c = this.cv, w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    if (w === this.w && h === this.h) { this.findQuiet(); return; }
    const d = Math.min(2, window.devicePixelRatio || 1);
    c.width = w * d; c.height = h * d; this.w = w; this.h = h; this.d = d;
    this.span = Math.max(0.35, w / 1440);
    this.chip = document.createElement('canvas'); // the detector: holds every photon collected so far
    this.H = Math.ceil(h / this.look.pitch) * this.look.pitch; // whole pixel rows only
    this.chip.width = c.width; this.chip.height = this.H * d;
    this.n = Math.round(w * h * this.look.fill);
    this.findQuiet();
    this.startExposure();
    // The first exposure opens partly done, so the page never loads blank
    const head = this.on ? 0.3 : 1;
    while (this.count < this.n * head) this.land(false);
    this.t = this.time.expose * head;
  }
  startExposure() {
    const g = this.chip.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.chip.width, this.chip.height);
    g.setTransform(this.d, 0, 0, this.d, 0, 0);
    this.phase = 'expose'; this.t = 0; this.count = 0; this.rings = []; this.gone = 0;
  }
  land(ring) {
    const w = this.w, h = this.h, L = this.look, narrow = w < 760;
    this.count++;
    for (let k = 0; k < 600; k++) {
      const x = Math.random() * w, y = Math.random() * h, u = narrow ? 1 - y / h : x / w;
      if (Math.random() > (0.02 + 0.98 * Math.pow(u, 1.5)) * this.fringe(x / w, y / h)) continue;
      const px = Math.floor(x / L.pitch) * L.pitch, py = Math.floor(y / L.pitch) * L.pitch;
      const col = L.colors[this.count % L.colors.length], g = this.chip.getContext('2d');
      g.fillStyle = col;
      if (L.round) { g.beginPath(); g.arc(px + L.dot / 2, py + L.dot / 2, L.dot / 2, 0, 6.2832); g.fill(); }
      else g.fillRect(px, py, L.dot, L.dot);
      if (ring) this.rings.push([px + L.dot / 2, py + L.dot / 2, 0, col]);
      return;
    }
  }
  step(dt) {
    const T = this.time;
    this.t += dt;
    for (const r of this.rings) r[2] += dt / 0.7;
    this.rings = this.rings.filter((r) => r[2] < 1);
    if (this.phase === 'expose') {
      const want = Math.min(this.n, this.n * this.t / T.expose);
      while (this.count < want) this.land(true);
      if (this.t >= T.expose) { this.phase = 'hold'; this.t = 0; }
    } else if (this.phase === 'hold') {
      if (this.t >= T.hold) { this.phase = 'slide'; this.t = 0; this.rings = []; }
    } else if (this.phase === 'slide') { // bottom rows leave to the right
      if (this.t >= T.slide) { this.phase = 'drop'; this.t -= T.slide; }
    } else if (this.phase === 'drop') { // everything above moves down
      if (this.t >= T.drop) {
        this.gone += this.look.rows * this.look.pitch;
        if (this.gone >= this.H) { this.phase = 'rest'; this.t = 0; } else { this.phase = 'slide'; this.t -= T.drop; }
      }
    } else if (this.t >= T.rest) this.startExposure();
  }
  // Copy a band of the detector (y0 to y1) to the screen, moved by dx, dy
  band(g, y0, y1, dx, dy) {
    y0 = Math.max(0, y0); if (y1 <= y0) return;
    const d = this.d, W = this.chip.width, a = Math.round(y0 * d), b = Math.round(y1 * d);
    g.drawImage(this.chip, 0, a, W, b - a, Math.round(dx * d), a + Math.round(dy * d), W, b - a);
  }
  draw() {
    if (!this.w || this.phase === undefined) return;
    const g = this.cv.getContext('2d'), h = this.H, S = this.look.rows * this.look.pitch, T = this.time;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height);
    const cut = h - this.gone - S; // rows from here down are the ones leaving now
    if (this.phase === 'expose' || this.phase === 'hold') this.band(g, 0, h, 0, 0);
    else if (this.phase === 'slide') {
      const e = Math.min(1, this.t / T.slide);
      this.band(g, 0, cut, 0, this.gone);
      this.band(g, cut, h - this.gone, e * e * (this.w + 4), this.gone);
    } else if (this.phase === 'drop') {
      const e = Math.min(1, this.t / T.drop);
      this.band(g, 0, cut, 0, this.gone + S * (e * e * (3 - 2 * e)));
    }
    g.setTransform(this.d, 0, 0, this.d, 0, 0);
    g.lineWidth = 1.25;
    for (const [x, y, a, col] of this.rings) {
      g.strokeStyle = col; g.globalAlpha = 0.8 * (1 - a) * (1 - a);
      g.beginPath(); g.arc(x, y, 2 + 2.6 * this.look.dot * (1 - (1 - a) * (1 - a)), 0, 6.2832); g.stroke();
    }
    g.globalAlpha = 1;
    for (const q of this.quiet) g.clearRect(q[0], q[1], q[2], q[3]);
  }
}
root.PhotonDetector = PhotonDetector;
if (typeof module === 'object' && module.exports) module.exports = PhotonDetector;
})(typeof window !== 'undefined' ? window : globalThis);
