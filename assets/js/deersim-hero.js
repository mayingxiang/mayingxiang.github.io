/* Spin-label header intro (plays once, then idles).
   1. Two backbone segments of 2LZM (around residues 61 and 128) draw in at
      the left and right edges as a cartoon ribbon.
   2. At each site an ensemble of R1 spin-label conformers unfolds (shaded
      sticks); each nitroxide electron is a small dot in the page accent (#a43829).
   3. Dotted lines connect the electron dots across the page; the title is revealed
      as the lines are drawn.
   4. Idle: the two sites turn slowly.
   Data: deersim-hero-data.js. Conformer 0 per site is the Rosetta R1 model;
   the others are illustrative chi re-samplings of it. */
(() => {
  'use strict';

  const data = window.deerSimHero;
  const hero = document.querySelector('.hero');
  const canvas = document.getElementById('backbone');
  const toggle = document.getElementById('motion-toggle');
  const copy = hero && hero.querySelector('.hero-copy');
  if (!data || !hero || !canvas || !canvas.getContext || !copy) return;
  const ctx = canvas.getContext('2d');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ---- Timeline (ms)
  const BACKBONE = [150, 1650];
  const CONF_START = 1500;
  const CONF_SPREAD = 2415;          // conformers start across this window
  const CONF_GROW = 650;
  const N_LINES = 18;
  const LINE_DRAW = 900;
  const N = data.meta.nConformers;   // electrons (orange dots) per site
  const NS = Math.min(20, N);        // conformers drawn as sticks
  const LAST_CONF = CONF_START + CONF_SPREAD + CONF_GROW;
  const SUB_IN = 700;                // subtitle fade after the title is revealed
  const INTRO_END = LAST_CONF + LINE_DRAW + 1400;
  // Start order: a fixed stride through the ensemble (gcd(37, N) = 1 for
  // N = 90), so sticks and dots appear interleaved; the real model first.
  const STRIDE = 37;
  const startOf = (i) => CONF_START + (((i * STRIDE) % N) / Math.max(1, N - 1)) * CONF_SPREAD;

  // ---- Geometry of the cartoon (Å)
  const HELIX_HW = 1.0;              // helix ribbon half-width
  const RIBBON_T = 0.2;              // ribbon edge thickness
  const TUBE_R = 0.24;               // loop tube radius
  const SUB = 10;                    // spline samples per residue

  // ---- Palette (white header, matching the DEERTransformer page): slate
  // ink for structure, the page accent (--accent #a43829 in
  // deersimulation.css, the Rosetta colour) only for electrons and lines.
  const INK = '21, 32, 51';                      // labels (#152033, title ink)
  const RED = '#a43829';
  const RED_RGB = '164, 56, 41';
  const LINE_RGB = '164, 56, 41';
  const LIGHT = (() => { const v = [-0.35, -0.55, 0.76], l = Math.hypot(...v); return v.map((x) => x / l); })();
  const BG = [255, 255, 255];
  const BLACK = [0, 0, 0];
  const RIBBON = [104, 122, 146];                // slate blue-grey
  const STICK_REAL = [44, 56, 74];               // Rosetta model
  const STICK_ENS = [108, 122, 141];             // illustrative conformers
  // Opaque colours (overlapping shapes occlude cleanly instead of beading);
  // depth and fade-in are fog toward the white background.
  const mixRGB = (c, d, u) => c.map((v, q) => v + (d[q] - v) * u);
  const fogged = (c, fog) => `rgb(${mixRGB(c, BG, Math.max(0, Math.min(1, fog))).map((v) => Math.round(v)).join(',')})`;

  const clamp01 = (u) => (u < 0 ? 0 : u > 1 ? 1 : u);
  const ease = (u) => { u = clamp01(u); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  const easeOut = (u) => 1 - Math.pow(1 - clamp01(u), 3);
  const span = (t, a, b) => ease((t - a) / (b - a));
  const smooth = (u) => u * u * (3 - 2 * u);

  // ---- Vector helpers
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const norm = (a) => scl(a, 1 / (len(a) || 1));
  function axisAngle(kv, ang) {
    const [x, y, z] = norm(kv), c = Math.cos(ang), s = Math.sin(ang), C = 1 - c;
    return [
      [c + x * x * C, x * y * C - z * s, x * z * C + y * s],
      [y * x * C + z * s, c + y * y * C, y * z * C - x * s],
      [z * x * C - y * s, z * y * C + x * s, c + z * z * C],
    ];
  }
  const mul = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  const apply = (M, v) => [dot(M[0], v), dot(M[1], v), dot(M[2], v)];
  function alignTo(u, t) {
    const a = norm(u), b = norm(t), axis = cross(a, b);
    const s = len(axis), c = dot(a, b);
    if (s < 1e-6) return c > 0 ? axisAngle([1, 0, 0], 0) : axisAngle([0, 0, 1], Math.PI);
    return axisAngle(axis, Math.atan2(s, c));
  }

  // Cartoon frame along the CA trace: Catmull-Rom positions; the ribbon
  // face normal follows the CA bisector (points at the helix axis), so
  // the ribbon's width runs along the helix.
  function ribbon(backbone, ss) {
    const P = backbone.map((b) => b.slice(1));
    const n = P.length;
    const bis = P.map((p, i) => (i === 0 || i === n - 1 ? null : norm(add(sub(P[i - 1], p), sub(P[i + 1], p)))));
    bis[0] = bis[1]; bis[n - 1] = bis[n - 2];
    const hw = P.map((_, i) => (ss[i] === 'H' ? HELIX_HW : 0));
    const Q = (i) => P[Math.max(0, Math.min(n - 1, i))];
    const out = [];
    let prevN = bis[0];
    for (let i = 0; i < n - 1; i++) {
      const p0 = Q(i - 1), p1 = Q(i), p2 = Q(i + 1), p3 = Q(i + 2);
      for (let s = 0; s < SUB; s++) {
        const t = s / SUB, t2 = t * t, t3 = t2 * t;
        const p = [0, 1, 2].map((q) => 0.5 * (2 * p1[q] + (-p0[q] + p2[q]) * t + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * t2 + (-p0[q] + 3 * p1[q] - 3 * p2[q] + p3[q]) * t3));
        let nv = add(scl(bis[i], 1 - t), scl(bis[i + 1], t));
        nv = len(nv) < 0.25 ? prevN : norm(nv);
        prevN = nv;
        out.push({ p, n: nv, hw: hw[i] + (hw[i + 1] - hw[i]) * smooth(t), r: backbone[i][0] + t });
      }
    }
    out.push({ p: P[n - 1], n: bis[n - 1], hw: hw[n - 1], r: backbone[n - 1][0] });
    for (let j = 0; j < out.length; j++) {
      const a = out[Math.max(0, j - 1)].p, b = out[Math.min(out.length - 1, j + 1)].p;
      const T = norm(sub(b, a));
      const w = norm(cross(T, out[j].n));
      out[j].w = w;
      out[j].f = cross(w, T);                       // face normal, orthogonal to T
    }
    return out;
  }

  // ---- Static per-site geometry (Å, relative to the site CA)
  const sites = data.sites.map((s) => {
    const cbI = s.names.indexOf('CB');
    const cb = s.conformers[0][cbI];
    const E = s.electrons;
    const mean = E.reduce((a, e) => add(a, e), [0, 0, 0]).map((x) => x / E.length);
    const bonds = s.bonds.filter(([a, b]) => !['C', 'O'].includes(s.names[a]) && !['C', 'O'].includes(s.names[b]));
    const rib = ribbon(s.backbone, s.ss || '');
    return { ...s, cb, bonds, rib, labelAxis: norm(mean) };   // CA -> mean electron
  });

  let W = 0, H = 0, ratio = 1, k = 12;
  let sides = [];
  let pairs = [];

  function textBox(el) {
    const r = document.createRange();
    r.selectNodeContents(el);
    return r.getBoundingClientRect();
  }

  // ---- Keep the ensembles off the text
  const TEXT_PAD = 20;          // px clearance around every line of text
  const EDGE = 6;               // ensembles stay this far inside the hero
  const introTwist = (t) => (1 - easeOut(t / INTRO_END)) * 0.5;
  const IDLE_AMP = 0.22;
  // (time, idle angle) poses covering the whole intro and the idle sway.
  const POSES = [];
  for (let t = CONF_START; t < INTRO_END; t += 200) POSES.push([t, 0]);
  for (let i = 0; i <= 10; i++) POSES.push([INTRO_END, -IDLE_AMP + (2 * IDLE_AMP * i) / 10]);

  // One padded rect per rendered line of the title, subtitle and caption.
  function textRects(box) {
    const out = [];
    for (const el of [copy.querySelector('h1'), copy.querySelector('p'), hero.querySelector('.structure-caption')]) {
      if (!el) continue;
      const r = document.createRange();
      r.selectNodeContents(el);
      for (const q of r.getClientRects()) {
        if (q.width < 1 || q.height < 1) continue;
        out.push([q.left - box.left - TEXT_PAD, q.top - box.top - TEXT_PAD, q.right - box.left + TEXT_PAD, q.bottom - box.top + TEXT_PAD]);
      }
    }
    return out;
  }

  // Screen footprint (relative to the site anchor) for every pose the site
  // takes during the intro and idle: convex hulls of the stick
  // conformers and all electrons, and the backbone trace as points.
  function footprints(side, kk) {
    const s = side.site, polys = [], trace = [];
    for (const [t, idle] of POSES) {
      const R = mul(axisAngle(side.target, (introTwist(t) + idle) * side.dir), side.R0);
      const P = (v) => { const p = apply(R, v); const f = 1 / (1 - p[2] / 160); return [p[0] * kk * f, p[1] * kk * f]; };
      const pts = [];
      for (let i = 0; i < N; i++) {
        const gi = easeOut((t - startOf(i)) / CONF_GROW);
        if (gi <= 0) continue;
        const sc = 0.35 + 0.65 * gi;
        if (i < NS) for (const v of s.conformers[i]) pts.push(P(add(s.cb, scl(sub(v, s.cb), sc))));
        pts.push(P(add(s.cb, scl(sub(s.electrons[i], s.cb), sc))));
      }
      if (pts.length >= 3) polys.push(hull(pts));
      for (let j = 0; j < s.rib.length; j += 2) trace.push(P(s.rib[j].p));
    }
    return { polys, trace, rad: (HELIX_HW + 0.3) * kk };
  }

  // Separating-axis test: convex polygon (offset by at) vs axis-aligned rect.
  function overlaps(poly, at, rc) {
    const corners = [[rc[0], rc[1]], [rc[2], rc[1]], [rc[2], rc[3]], [rc[0], rc[3]]];
    const axes = [[1, 0], [0, 1]];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      axes.push([b[1] - a[1], a[0] - b[0]]);
    }
    for (const [nx, ny] of axes) {
      let p0 = Infinity, p1 = -Infinity, q0 = Infinity, q1 = -Infinity;
      for (const p of poly) { const v = (p[0] + at[0]) * nx + (p[1] + at[1]) * ny; if (v < p0) p0 = v; if (v > p1) p1 = v; }
      for (const c of corners) { const v = c[0] * nx + c[1] * ny; if (v < q0) q0 = v; if (v > q1) q1 = v; }
      if (p1 < q0 || q1 < p0) return false;
    }
    return true;
  }
  // The backbone (ribbon edge) may come within 8 px of text.
  function clearOf(fp, at, rects) {
    const inset = TEXT_PAD - 8 - fp.rad;
    for (const rc of rects) {
      for (const poly of fp.polys) if (overlaps(poly, at, rc)) return false;
      const x0 = rc[0] + inset, y0 = rc[1] + inset, x1 = rc[2] - inset, y1 = rc[3] - inset;
      for (const [x, y] of fp.trace) {
        const X = x + at[0], Y = y + at[1];
        if (X > x0 && X < x1 && Y > y0 && Y < y1) return false;
      }
    }
    return true;
  }
  const onScreen = (fp, at) => fp.polys.every((poly) => poly.every(([x, y]) =>
    x + at[0] >= EDGE && x + at[0] <= W - EDGE && y + at[1] >= EDGE && y + at[1] <= H - EDGE));

  // Move each site along its push direction until every pose is clear of the
  // text. Desktop: outward only, and both sides move the same distance so
  // the layout stays mirrored. Narrow: either way, each side on its own.
  // If an ensemble would leave the hero first, shrink the scale and retry.
  // Last resort: smallest scale, any distance.
  function fitClear(rects, kMin, twoWay) {
    const at = (sd, d) => [sd.base[0] + sd.push[0] * d, sd.base[1] + sd.push[1] * d];
    const steps = [];
    for (let d = 0; d <= Math.max(W, H); d += 2) { steps.push(d); if (twoWay && d) steps.push(-d); }
    const firstClear = (sd, fp, bounded) => {
      for (const d of steps) {
        const p = at(sd, d);
        if (bounded && !onScreen(fp, p)) continue;
        if (clearOf(fp, p, rects)) return d;
      }
      return null;
    };
    let kk = k;
    for (;;) {
      const last = kk <= kMin;
      const fps = sides.map((sd) => footprints(sd, kk));
      let ds = sides.map((sd, j) => firstClear(sd, fps[j], !last));
      if (ds.every((d) => d !== null) && !twoWay) {
        const d = Math.max(...ds);
        if (sides.every((sd, j) => clearOf(fps[j], at(sd, d), rects) && (last || onScreen(fps[j], at(sd, d))))) ds = ds.map(() => d);
      }
      if (ds.every((d) => d !== null)) {
        k = kk;
        sides.forEach((sd, j) => { sd.at = at(sd, ds[j]); });
        return;
      }
      if (last) { sides.forEach((sd) => { sd.at = sd.base; }); return; }
      kk = Math.max(kMin, kk * 0.94);
    }
  }

  // Mean electron direction -> target screen direction, then spin about it so the
  // backbone trails off-screen.
  function orient(site, target, outward) {
    const R0 = alignTo(site.labelAxis, target);
    let best = null;
    for (let i = 0; i < 90; i++) {
      const R = mul(axisAngle(target, (i / 90) * 2 * Math.PI), R0);
      let cx = 0, cy = 0, cz = 0;
      for (const b of site.backbone) { const p = apply(R, b.slice(1)); cx += p[0]; cy += p[1]; cz += p[2]; }
      const score = cx * outward[0] + cy * outward[1] - Math.abs(cz) * 0.5;
      if (!best || score > best.score) best = { R, score };
    }
    return best.R;
  }

  function layout() {
    const box = hero.getBoundingClientRect();
    W = box.width; H = box.height;
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);

    const h1 = textBox(copy.querySelector('h1'));
    const subBox = textBox(copy.querySelector('p'));
    const top = h1.top - box.top, bottom = subBox.bottom - box.top;
    const cy = (top + bottom) / 2;

    const [sA, sB] = sites;
    let kMin;
    if (W >= 760) {
      k = Math.max(12, Math.min(20.5, W / 63));
      kMin = 8;
      sides = [
        { site: sA, base: [W * 0.11, cy + H * 0.2], push: [-1, 0], target: norm([0.93, -0.27, 0.25]), outward: [-1, 0.3], dir: 1 },
        { site: sB, base: [W * 0.89, cy - H * 0.2], push: [1, 0], target: norm([-0.93, 0.27, 0.25]), outward: [1, -0.3], dir: -1 },
      ];
    } else {
      k = Math.max(7.5, Math.min(11, W / 38));
      kMin = 5;
      sides = [
        { site: sA, base: [W * 0.3, Math.min(H - 175, cy + (bottom - top) / 2 + 110)], push: [0, 1], target: norm([0.3, -0.88, 0.36]), outward: [-0.5, 1], dir: 1 },
        { site: sB, base: [W * 0.7, Math.max(80, cy - (bottom - top) / 2 - 110)], push: [0, -1], target: norm([-0.3, 0.88, 0.36]), outward: [0.5, -1], dir: -1 },
      ];
    }
    for (const side of sides) { side.R0 = orient(side.site, side.target, side.outward); side.at = side.base; }
    fitClear(textRects(box), kMin, W < 760);

    // Pairs spread over the ensemble, partners shuffled (fixed seed).
    let seed = data.meta.seed;
    const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const right = [...Array(N).keys()];
    for (let i = N - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [right[i], right[j]] = [right[j], right[i]]; }
    pairs = [];
    for (let i = 0; i < N_LINES; i++) {
      const a = Math.round((i * (N - 1)) / (N_LINES - 1));
      const b = right[a];
      const ready = Math.max(startOf(a), startOf(b)) + CONF_GROW * 0.8;
      pairs.push({ a, b, at: ready + 120 });
    }
  }

  function rotation(side, t, idleT) {
    const intro = introTwist(t) * side.dir;
    const idle = idleT > 0 ? Math.sin(idleT / 7000) * IDLE_AMP * side.dir * Math.min(1, idleT / 3000) : 0;
    return mul(axisAngle(side.target, intro + idle), side.R0);
  }

  // Returns [x, y, z, perspective factor].
  function projector(side, R) {
    return (v) => {
      const p = apply(R, v);
      const f = 1 / (1 - p[2] / 160);
      return [side.at[0] + p[0] * k * f, side.at[1] + p[1] * k * f, p[2], f];
    };
  }

  function hull(points) {
    const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (p.length < 3) return p;
    const cz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const q of p) { while (lo.length >= 2 && cz(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cz(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }

  // Cartoon: helix ribbons (lit, two-sided) and thin loop tubes, depth
  // sorted, opaque so the coils occlude themselves correctly.
  function drawBackbone(site, proj, R, t) {
    const grow = span(t, BACKBONE[0], BACKBONE[1]);
    if (grow <= 0) return;
    const rib = site.rib;
    const first = rib[0].r, lastR = rib[rib.length - 1].r;
    const items = [];
    for (let j = 1; j < rib.length; j++) {
      const A = rib[j - 1], B = rib[j];
      const r = (A.r + B.r) / 2;
      const shown = clamp01((grow * 1.15 - Math.abs(r - site.site) / 12) / 0.12);
      if (shown <= 0) continue;
      const fade = clamp01(Math.min(r - first, lastR - r) / 3.5) * shown;   // fade the cut ends
      const hw = (A.hw + B.hw) / 2;
      const a = proj(A.p), b = proj(B.p);
      const z = (a[2] + b[2]) / 2;
      const depth = clamp01((z / 14 + 1) / 2);
      if (hw > TUBE_R * 1.4) {
        const a1 = proj(add(A.p, scl(A.w, A.hw))), a2 = proj(sub(A.p, scl(A.w, A.hw)));
        const b1 = proj(add(B.p, scl(B.w, B.hw))), b2 = proj(sub(B.p, scl(B.w, B.hw)));
        const fv = apply(R, norm(add(A.f, B.f)));
        const lit = Math.abs(dot(fv, LIGHT));
        let c = mixRGB(mixRGB(RIBBON, BLACK, 0.3), mixRGB(RIBBON, BG, 0.5), lit);
        if (fv[2] < 0) c = mixRGB(c, BLACK, 0.12);                         // inner face a touch darker
        const fog = 1 - (1 - 0.55 * (1 - depth)) * fade;
        items.push({ z, quad: [a1, b1, b2, a2], col: fogged(c, fog), edge: RIBBON_T * k * a[3] });
      } else {
        const fog = 1 - (1 - 0.55 * (1 - depth)) * fade;
        items.push({ z, a, b, col: fogged(mixRGB(RIBBON, BLACK, 0.1), fog), w: Math.max(1.1, 2 * TUBE_R * k * a[3]) });
      }
    }
    items.sort((p, q) => p.z - q.z);                                        // back to front
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const it of items) {
      const col = it.col;
      ctx.strokeStyle = col;
      if (it.quad) {
        ctx.fillStyle = col;
        ctx.lineWidth = Math.max(1, it.edge);                               // edge thickness; hides seams
        ctx.beginPath();
        it.quad.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.lineWidth = it.w;
        ctx.beginPath(); ctx.moveTo(it.a[0], it.a[1]); ctx.lineTo(it.b[0], it.b[1]); ctx.stroke();
      }
    }
  }

  // Shaded sticks for the first NS conformers (depth sorted, outlined,
  // with a highlight); every conformer contributes an electron. Returns
  // electron screen positions of those formed.
  function drawConformers(site, proj, t) {
    const electrons = new Map();
    const cb = site.cb;
    const sticks = [];
    for (let i = 0; i < N; i++) {
      const g = easeOut((t - startOf(i)) / CONF_GROW);
      if (g <= 0) continue;
      const s = 0.35 + 0.65 * g;                       // unfold from CB outward
      const at = (v) => proj(add(cb, scl(sub(v, cb), s)));
      electrons.set(i, { p: at(site.electrons[i]), g });
      if (i >= NS) continue;
      const P = site.conformers[i].map(at);
      const real = i === 0;
      for (const [a, b] of site.bonds) {
        const A = P[a], B = P[b];
        const z = (A[2] + B[2]) / 2;
        const depth = clamp01((z / 10 + 1) / 2);
        sticks.push({
          A, B, z, real,
          fog: 1 - (1 - (real ? 0.35 : 0.6) * (1 - depth)) * g,
          w: Math.max(real ? 0 : 1, (real ? 0.26 : 0.12) * k * (A[3] + B[3]) / 2),
        });
      }
    }
    sticks.sort((p, q) => p.z - q.z || p.real - q.real);
    ctx.lineCap = 'round';
    for (const s of sticks) {
      const { A, B, w, fog, real } = s;
      const body = real ? STICK_REAL : STICK_ENS;
      if (real) {                                                           // darker outline (Rosetta model only)
        ctx.strokeStyle = fogged(mixRGB(body, BLACK, 0.35), fog);
        ctx.lineWidth = w + 1.3;
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
      }
      ctx.strokeStyle = fogged(body, fog);                                  // body
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
      if (w > 1.6) {                                                        // highlight toward the light
        const o = w * 0.18;
        ctx.strokeStyle = fogged(mixRGB(body, BG, 0.55), fog);
        ctx.lineWidth = w * 0.32;
        ctx.beginPath(); ctx.moveTo(A[0] - o, A[1] - o); ctx.lineTo(B[0] - o, B[1] - o); ctx.stroke();
      }
    }
    return electrons;
  }

  function drawElectrons(electrons, pings, t) {
    const list = [...electrons].sort((p, q) => p[1].p[2] - q[1].p[2]);
    const r0 = Math.max(W < 760 ? 1.5 : 1.9, k * 0.13);
    for (const [i, { p, g }] of list) {
      const a = clamp01((g - 0.45) / 0.4);
      if (a <= 0) continue;
      const depth = clamp01((p[2] / 10 + 1) / 2);
      const r = r0 * (0.8 + 0.4 * depth) * (i === 0 ? 1.25 : 1);
      const alpha = a * (0.6 + 0.4 * depth);
      ctx.fillStyle = `rgba(${RED_RGB}, ${0.09 * alpha})`;
      ctx.beginPath(); ctx.arc(p[0], p[1], r * 2.1, 0, 6.2832); ctx.fill();
      ctx.fillStyle = RED;
      ctx.globalAlpha = alpha;
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.2832); ctx.fill();
      ctx.globalAlpha = 1;
      const ping = pings.get(i);
      if (ping !== undefined) {
        const u = (t - ping) / 900;
        if (u > 0 && u < 1) {
          ctx.strokeStyle = `rgba(${RED_RGB}, ${0.45 * (1 - u)})`;
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(p[0], p[1], r + 10 * easeOut(u), 0, 6.2832); ctx.stroke();
        }
      }
    }
  }

  function drawLabel(site, proj, t) {
    const a = span(t, BACKBONE[0] + 500, BACKBONE[1] + 300);
    if (a <= 0) return;
    const ca = proj([0, 0, 0]);
    const tip = proj(site.labelAxis);
    const d = [ca[0] - tip[0], ca[1] - tip[1]];
    const l = Math.hypot(d[0], d[1]) || 1;
    const off = 2.6 * k;
    ctx.fillStyle = `rgba(${INK}, ${0.9 * a})`;
    ctx.beginPath(); ctx.arc(ca[0], ca[1], 2.4, 0, 6.2832); ctx.fill();
    ctx.font = `500 ${W < 760 ? 10 : 11}px Arial, Helvetica, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = `rgba(${INK}, ${0.7 * a})`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
    ctx.fillText(`R${site.site}`, ca[0] + (d[0] / l) * off, ca[1] + (d[1] / l) * off);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }

  // Round-dot lines: brighter near the electrons, fading under the title.
  function drawLines(eA, eB, t) {
    let done = 0;
    const pingsA = new Map(), pingsB = new Map();
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([0, 5.5]);
    for (const pr of pairs) {
      const A = eA.get(pr.a), B = eB.get(pr.b);
      const u = ease((t - pr.at) / LINE_DRAW);
      done += u;
      if (!A || !B || u <= 0) continue;
      pingsA.set(pr.a, pr.at);
      pingsB.set(pr.b, pr.at + LINE_DRAW);
      const a = A.p, b = B.p;
      const grad = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
      grad.addColorStop(0, `rgba(${LINE_RGB}, 0.75)`);
      grad.addColorStop(0.22, `rgba(${LINE_RGB}, 0.34)`);
      grad.addColorStop(0.5, `rgba(${LINE_RGB}, 0.12)`);
      grad.addColorStop(0.78, `rgba(${LINE_RGB}, 0.34)`);
      grad.addColorStop(1, `rgba(${LINE_RGB}, 0.75)`);
      ctx.strokeStyle = grad;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    return { progress: done / pairs.length, pingsA, pingsB };
  }

  function setText(reveal, subA, capA) {
    copy.style.setProperty('--reveal', reveal.toFixed(3));
    copy.style.setProperty('--sub', subA.toFixed(3));
    hero.style.setProperty('--cap', capA.toFixed(3));
  }

  // Time at which the title finished revealing, for the subtitle fade.
  function revealFinish() {
    for (let t = 0; t <= INTRO_END; t += 20) {
      let done = 0;
      for (const pr of pairs) done += ease((t - pr.at) / LINE_DRAW);
      if (done / pairs.length * 1.05 >= 1) return t;
    }
    return INTRO_END;
  }

  let revealEnd = INTRO_END;
  let textDone = false;
  function render(clock) {
    if (!sides.length) return;
    const t = Math.min(clock, INTRO_END);
    const idleT = Math.max(0, clock - INTRO_END);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const views = sides.map((side) => {
      const R = rotation(side, t, idleT);
      return { site: side.site, R, proj: projector(side, R) };
    });
    for (const v of views) drawBackbone(v.site, v.proj, v.R, t);
    const electrons = views.map((v) => drawConformers(v.site, v.proj, t));
    const { progress, pingsA, pingsB } = drawLines(electrons[0], electrons[1], t);
    drawElectrons(electrons[0], pingsA, t);
    drawElectrons(electrons[1], pingsB, t);
    for (const v of views) drawLabel(v.site, v.proj, t);

    if (textDone) return;
    if (idleT > 0) { setText(1, 1, 1); textDone = true; return; }
    setText(ease(clamp01(progress * 1.05)), span(t, revealEnd, revealEnd + SUB_IN), span(t, INTRO_END - 900, INTRO_END));
  }

  // ---- Loop
  let playing = !motion.matches;
  let visible = true;
  let frame = 0;
  let clock = 0;
  let last = 0;

  function tick(now) {
    frame = 0;
    if (last) clock += Math.min(now - last, 120);
    last = now;
    render(clock);
    if (playing && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    if (toggle) toggle.textContent = playing ? 'Pause animation' : 'Play animation';
    if (motion.matches && clock <= INTRO_END) clock = INTRO_END + 1;   // reduced motion: final frame
    render(clock);
    if (playing && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function relayout() { layout(); revealEnd = revealFinish(); render(clock); }

  copy.classList.add('is-revealing');
  if (motion.matches) clock = INTRO_END + 1;
  setText(0, 0, 0);
  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener('click', () => { playing = !playing; sync(); });
  }
  motion.addEventListener('change', (e) => { playing = !e.matches; sync(); });
  document.addEventListener('visibilitychange', sync);
  new ResizeObserver(relayout).observe(hero);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(hero);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  relayout();
  sync();
})();
