/* DEERTransformer header: two cartoon nitroxide spin labels "dancing" around the title on a
   white header filled with an offset grid of orange "~" marks that stand for the magnetic field
   B0. Each ~ wiggles gently in place. The field strength rises and falls slowly; the marks grow
   livelier and more saturated as it grows, and the labels respond: faster precession (Larmor
   frequency grows with B0), tighter spin cones, livelier dancing. Every 4 s a pump pulse (the
   first enters 1 s after the animation starts and lands at 2 s) flips the spin of label B (top right), and label A (bottom left), coupled to it across the
   distance r, reacts. Decorative cartoon, no data. */
(() => {
  const svg = document.getElementById('spin-dance');
  if (!svg) return;
  const hero = svg.parentElement;
  const title = hero.querySelector('h1');
  const subtitle = hero.querySelector('.hero-subtitle');
  const NS = 'http://www.w3.org/2000/svg';
  const el = (name, attrs = {}, parent = svg) => {
    const node = document.createElementNS(NS, name);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    parent.appendChild(node);
    return node;
  };

  const INK = '#152033', CREAM = '#fbefe1', BLUSH = '#f3a3a0', OXYGEN = '#e8705f';
  const PUMP = '#b0284f', OBS = '#1d5f96';   // spin arrows: berry (B), blue (A)
  const WAVE = '#152033';                     // pump pulse, sparks, active coupling
  const TILDE = '#f07c34';                    // field marks
  const PUMP_TILDE = '#c2410c';               // marks carrying the pump wave
  const MUTED = 'rgba(21, 32, 51, 0.6)';
  const FONT = "'Varela Round', 'Arial Rounded MT Bold', Arial, sans-serif";

  // ---- Scene ----
  // Field: an offset grid of orange "~" marks, each a <use> of one path so it can wiggle on
  // its own, and a soft white veil behind the text so the title stays easy to read.
  const defs = el('defs');
  el('path', { id: 'deer-tilde', d: 'M -10 3.2 C -7 -3.6 -3 -3.6 0 0 C 3 3.6 7 3.6 10 -3.2' }, defs);
  const tildeLayer = el('g', { fill: 'none', stroke: TILDE, 'stroke-width': 2.4, 'stroke-linecap': 'round' });
  const veilFill = el('radialGradient', { id: 'deer-hero-veil' }, defs);
  for (const [offset, opacity] of [[0, 0.94], [0.6, 0.82], [1, 0]]) el('stop', { offset, 'stop-color': '#ffffff', 'stop-opacity': opacity }, veilFill);
  const veil = el('ellipse', { fill: 'url(#deer-hero-veil)' });
  const fieldLabel = el('text', { fill: MUTED, 'font-family': FONT, 'font-size': 16 });
  fieldLabel.textContent = 'B₀';
  const fieldMeter = el('path', { fill: 'none', stroke: MUTED, 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });

  const couple = el('line', { 'stroke-width': 1.5, 'stroke-dasharray': '3 7', 'stroke-linecap': 'round' });
  const coupleLabel = el('text', { fill: MUTED, 'font-family': FONT, 'font-size': 17, 'text-anchor': 'middle' });
  coupleLabel.textContent = 'r';

  function makeLabel(spinColor) {
    const body = el('g');
    // ink outline: the same silhouette drawn slightly larger underneath
    const LINE = 'rgba(21, 32, 51, 0.85)', o = 2.4;
    for (const [x, y] of [[-36, -26], [-43, -9], [36, -26], [43, -9]]) el('circle', { cx: x, cy: y, r: 7 + o, fill: LINE }, body);
    for (const x of [-11, 11]) el('ellipse', { cx: x, cy: 34, rx: 8 + o, ry: 4.5 + o, fill: LINE }, body);
    el('polygon', { points: '0,-32 30.4,-9.9 18.8,25.9 -18.8,25.9 -30.4,-9.9', fill: LINE, stroke: LINE, 'stroke-width': 14 + 2 * o, 'stroke-linejoin': 'round' }, body);
    el('line', { x1: 0, y1: -36, x2: 0, y2: -45, stroke: LINE, 'stroke-width': 4 + 2 * o, 'stroke-linecap': 'round' }, body);
    el('circle', { cx: 0, cy: -50, r: 7 + o, fill: LINE }, body);
    // methyl "ears" on the two carbons next to N, feet, then the five-membered ring
    for (const [x, y] of [[-36, -26], [-43, -9], [36, -26], [43, -9]]) el('circle', { cx: x, cy: y, r: 7, fill: CREAM }, body);
    el('ellipse', { cx: -11, cy: 34, rx: 8, ry: 4.5, fill: CREAM }, body);
    el('ellipse', { cx: 11, cy: 34, rx: 8, ry: 4.5, fill: CREAM }, body);
    el('polygon', { points: '0,-32 30.4,-9.9 18.8,25.9 -18.8,25.9 -30.4,-9.9', fill: CREAM, stroke: CREAM, 'stroke-width': 14, 'stroke-linejoin': 'round' }, body);
    el('line', { x1: 0, y1: -36, x2: 0, y2: -45, stroke: CREAM, 'stroke-width': 4, 'stroke-linecap': 'round' }, body);
    el('circle', { cx: 0, cy: -50, r: 7, fill: OXYGEN }, body);
    el('circle', { cx: -2.2, cy: -52.4, r: 2, fill: 'rgba(255, 255, 255, 0.7)' }, body);
    el('ellipse', { cx: -19, cy: 9, rx: 5.5, ry: 3.2, fill: BLUSH, opacity: 0.8 }, body);
    el('ellipse', { cx: 19, cy: 9, rx: 5.5, ry: 3.2, fill: BLUSH, opacity: 0.8 }, body);
    const eyes = el('g', {}, body);
    for (const x of [-10, 10]) {
      el('ellipse', { cx: x, cy: 0, rx: 3.8, ry: 5, fill: INK }, eyes);
      el('circle', { cx: x + 1.3, cy: -1.8, r: 1.4, fill: '#fff' }, eyes);
    }
    const smile = el('path', { d: 'M -5 10 Q 0 15 5 10', fill: 'none', stroke: INK, 'stroke-width': 2, 'stroke-linecap': 'round' }, body);
    const gasp = el('ellipse', { cx: 0, cy: 12, rx: 3, ry: 3.8, fill: INK, display: 'none' }, body);
    const spin = el('g');
    const cone = el('ellipse', { fill: 'none', stroke: spinColor, 'stroke-opacity': 0.35, 'stroke-width': 1, 'stroke-dasharray': '2 3' }, spin);
    const shaft = el('line', { stroke: spinColor, 'stroke-width': 3, 'stroke-linecap': 'round' }, spin);
    const head = el('polygon', { fill: spinColor }, spin);
    return { body, spin, eyes, smile, gasp, cone, shaft, head, phi: 0, home: [0, 0] };
  }
  const A = makeLabel(OBS);
  const B = makeLabel(PUMP);

  const waveLabel = el('text', { fill: PUMP_TILDE, 'font-family': FONT, 'font-size': 15, 'text-anchor': 'middle' });
  waveLabel.textContent = 'pump';
  const sparks = el('g', { stroke: WAVE, 'stroke-width': 2.2, 'stroke-linecap': 'round' });
  const sparkLines = Array.from({ length: 6 }, () => el('line', {}, sparks));

  // ---- Layout: labels sit at the title's bottom-left and top-right ----
  let W = 0, H = 0, S = 1, tildes = [], titleBox = null, fieldX = 0;
  function layout() {
    const box = hero.getBoundingClientRect();
    W = box.width; H = box.height;
    if (!W || !H) return;
    svg.setAttribute('viewBox', `0 0 ${W.toFixed(1)} ${H.toFixed(1)}`);
    S = W < 560 ? 0.7 : W < 1000 ? 0.92 : 1.12;

    // Text lines (hero coordinates) and baselines, so the labels can stand on the title.
    const toHero = (r) => ({ left: r.left - box.left, right: r.right - box.left, top: r.top - box.top, bottom: r.bottom - box.top });
    const lineBoxes = (node) => {
      // text runs only (the title's spans are full-width blocks), merged per visual line
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      const rects = [];
      for (let text = walker.nextNode(); text; text = walker.nextNode()) {
        const r = document.createRange();
        r.selectNodeContents(text);
        rects.push(...[...r.getClientRects()].filter((q) => q.width > 1 && q.height > 1).map(toHero));
      }
      const merged = [];
      for (const q of rects.sort((a, b) => a.top - b.top)) {
        const same = merged.find((m) => Math.abs(m.top - q.top) < 2);
        if (same) { same.left = Math.min(same.left, q.left); same.right = Math.max(same.right, q.right); same.bottom = Math.max(same.bottom, q.bottom); }
        else merged.push({ ...q });
      }
      return merged;
    };
    const titleLines = lineBoxes(title);
    const left = Math.min(...titleLines.map((q) => q.left)), right = Math.max(...titleLines.map((q) => q.right));
    const top = titleLines[0].top, bottom = titleLines[titleLines.length - 1].bottom;
    const below = subtitle ? subtitle.getBoundingClientRect().bottom - box.top : bottom;
    titleBox = { left: left - 10, right: right + 10, top: top - 10, bottom: bottom + 10 };
    const textLines = [...titleLines, ...(subtitle ? lineBoxes(subtitle) : [])];
    const baselineOf = (span, atStart) => {
      const probe = document.createElement('i');
      probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
      if (atStart) span.insertBefore(probe, span.firstChild); else span.appendChild(probe);
      const y = probe.getBoundingClientRect().top - box.top;
      probe.remove();
      return y;
    };
    const spans = title.querySelectorAll('span');
    const fontSize = parseFloat(getComputedStyle(title).fontSize);
    const FEET = 38.5 * S, REACH = 112 * S, HALF = 50 * S;   // feet below centre; arrow tip above; half width
    // free of text: the body box (ears to feet) and the narrow spin-arrow box above the head
    const misses = (q, x0, x1, y0, y1) => x1 < q.left - 3 || x0 > q.right + 3 || y1 < q.top || y0 > q.bottom;
    const clear = ([x, y], skip = null) => x - HALF > 4 && x + HALF < W - 4 && y - REACH > 4 &&
      textLines.every((q) => q === skip || (misses(q, x - HALF, x + HALF, y - 58 * S, y + FEET) && misses(q, x - 18 * S, x + 18 * S, y - REACH, y - 58 * S)));

    // Clock positions: B at 2 o'clock, A at 8 o'clock, point-symmetric about the centre of the
    // title box, with the same gap between each label and the box. On a box mapped to a square,
    // 2 o'clock lies on the right side at tan(30 deg) = 0.577 of the half-height above centre.
    // If the labels cannot fit beside the box (narrow screens), they go to its upper-right and
    // lower-left corners instead; if they still hit text, the subtitle joins the box.
    const BODY_UP = 58 * S;                        // centre to top of the ears
    const fits = ([x, y], isB) => clear([x, y]) && (isB ? y - REACH - 30 * S > 2 : y + FEET + 8 * S < H);
    const subLines = textLines.slice(titleLines.length);
    const boxes = [
      { left, right, top, bottom },
      { left: Math.min(left, ...subLines.map((q) => q.left)), right: Math.max(right, ...subLines.map((q) => q.right)), top, bottom: below },
    ];
    const place = () => {
      for (const R of boxes) {
        const cx = (R.left + R.right) / 2, cy = (R.top + R.bottom) / 2;
        const halfW = (R.right - R.left) / 2, halfH = (R.bottom - R.top) / 2;
        for (const mode of ['side', 'corner']) {
          for (let g = 34 * S; g <= 80 * S; g += 4 * S) {
            const b = mode === 'side'
              ? [cx + halfW + g + HALF, cy - 0.577 * (halfH + g + (BODY_UP + FEET) / 2)]
              : [Math.min(R.right, W - HALF - 8), R.top - g - FEET];
            const a = [2 * cx - b[0], 2 * cy - b[1]];
            if (fits(b, true) && fits(a, false)) return [a, b];
          }
        }
      }
      return null;
    };
    const pair = place();
    if (pair) [A.home, B.home] = pair;
    else {
      A.home = [Math.max(HALF + 8, left + 40 * S), below + REACH + 10];
      B.home = [Math.min(W - HALF - 6, right - 40 * S), Math.max(top - 62 * S, REACH + 8)];
    }
    // Bottom-left label sits a little lower (user request).
    A.home[1] = Math.min(A.home[1] + 30 * S, H - FEET - 8 * S);
    // Offset grid of ~ marks (every other row shifted by half a step), a little beyond the edges.
    const SX = 50, SY = 44;
    tildeLayer.replaceChildren();
    tildes = [];
    let seed = 20261210;
    const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let row = 0, y = SY / 2; y < H + SY; row++, y += SY) {
      for (let x = (row % 2 ? SX / 2 : 0); x < W + SX; x += SX) {
        const node = el('use', { href: '#deer-tilde' }, tildeLayer);
        tildes.push({ node, x, y, p1: rand() * 6.283, p2: rand() * 6.283, p3: rand() * 6.283, f: 0.8 + 0.4 * rand() });
      }
    }
    veil.setAttribute('cx', ((left + right) / 2).toFixed(1));
    veil.setAttribute('cy', ((top + below) / 2).toFixed(1));
    veil.setAttribute('rx', ((right - left) / 2 + 80 * S).toFixed(1));
    veil.setAttribute('ry', ((below - top) / 2 + 60 * S).toFixed(1));
    fieldLabel.setAttribute('x', 18);
    fieldLabel.setAttribute('y', 34);
    fieldX = 52;
  }

  // ---- Motion ----
  const BEAT = 1400;                  // ms per dance step
  // One pump cycle: the pulse enters at PULSE_AT and lands on B at HIT_AT; B stays flipped until
  // RELAX_AT and has relaxed 500 ms later. The clock starts at the first frame, so the first pulse
  // enters 1 s after the page opens. (Was CYCLE 7000, PULSE_AT 3000, HIT_AT 4000, RELAX_AT 6100.)
  const CYCLE = 4000, PULSE_AT = 1000, HIT_AT = 2000, RELAX_AT = 3300;
  const TILT = 22 * Math.PI / 180;    // precession cone half-angle at mid field
  const FIELD_PERIOD = 16000;         // ms for one slow rise and fall of B0
  const STILL_FIELD = 0.6;            // field strength shown with reduced motion
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };

  function place(label, pose) {
    const { x, y, rot, squash } = pose;
    label.body.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${rot.toFixed(2)}) scale(${(S * (1 + squash)).toFixed(3)} ${(S * (1 - squash)).toFixed(3)})`);
    const r = rot * Math.PI / 180;
    // O position (follows the twirl) and the spot above the head where the spin arrow floats (does not)
    return { ox: x + Math.sin(r) * 50 * S, oy: y - Math.cos(r) * 50 * S * (1 - squash), hx: x + 0.4 * Math.sin(r) * 50 * S, hy: y - 50 * S };
  }

  function drawSpin(label, ox, oy, theta, axis = 0) {
    const L = 34 * S, cx = ox, cy = oy - 40 * S;
    label.spin.setAttribute('transform', `rotate(${(axis * 180 / Math.PI).toFixed(2)} ${cx.toFixed(1)} ${cy.toFixed(1)})`);
    const dx = Math.sin(theta) * Math.cos(label.phi), dy = -Math.cos(theta) + 0.3 * Math.sin(theta) * Math.sin(label.phi);
    const n = Math.hypot(dx, dy) || 1;
    const ux = dx / n, uy = dy / n;
    const tipX = cx + ux * L / 2, tipY = cy + uy * L / 2;
    const k = S;
    label.shaft.setAttribute('x1', (cx - ux * L / 2).toFixed(1));
    label.shaft.setAttribute('y1', (cy - uy * L / 2).toFixed(1));
    label.shaft.setAttribute('x2', (tipX - ux * 5 * k).toFixed(1));
    label.shaft.setAttribute('y2', (tipY - uy * 5 * k).toFixed(1));
    label.shaft.setAttribute('stroke-width', (3 * k).toFixed(2));
    const px = -uy, py = ux;
    label.head.setAttribute('points', [
      [tipX + ux * 3 * k, tipY + uy * 3 * k],
      [tipX - ux * 7 * k + px * 5.5 * k, tipY - uy * 7 * k + py * 5.5 * k],
      [tipX - ux * 7 * k - px * 5.5 * k, tipY - uy * 7 * k - py * 5.5 * k],
    ].map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' '));
    const rx = Math.abs(Math.sin(theta)) * L / 2;
    label.cone.setAttribute('cx', cx.toFixed(1));
    label.cone.setAttribute('cy', (cy - Math.cos(theta) * L / 2).toFixed(1));
    label.cone.setAttribute('rx', rx.toFixed(1));
    label.cone.setAttribute('ry', (rx * 0.3).toFixed(1));
  }

  function face(label, blink, excited) {
    label.eyes.setAttribute('transform', blink ? 'translate(0 1) scale(1 0.15)' : excited ? 'scale(1.18)' : '');
    label.smile.setAttribute('display', excited ? 'none' : 'inline');
    label.gasp.setAttribute('display', excited ? 'inline' : 'none');
  }

  let last = 0, beat = 0, wiggle = 0;
  function render(time, still = false) {
    if (!W || !H) return;
    const dt = last ? Math.min(time - last, 50) : 0;
    last = time;
    const c = still ? 0 : time % CYCLE;
    const flipped = c >= HIT_AT && c < RELAX_AT + 500;
    const coupled = c >= HIT_AT && c < RELAX_AT;

    // Field strength b in [0, 1]: slow rise and fall with short plateaus at both ends.
    const b = still ? STILL_FIELD : smooth(0.5 - 0.5 * Math.cos((2 * Math.PI * time) / FIELD_PERIOD));
    hero.style.setProperty('--field', b.toFixed(3));

    // The labels dance faster in a stronger field and sway more loosely in a weak one.
    if (still) beat = 0; else beat += (dt / BEAT) * Math.PI * 2 * (0.6 + 0.8 * b);
    const sway = 9 * S * (1.25 - 0.5 * b), hop = 9 * S * (0.7 + 0.5 * b);
    const tilt = TILT * (1.45 - 0.8 * b);   // cone tightens as the field grows

    // ~ marks: each sways, bobs and rocks around its spot, out of step with its neighbours;
    // bigger, quicker and more saturated in a stronger field. The B0 meter arrow grows too.
    if (still) wiggle = 0; else wiggle += dt * 0.0016 * (0.6 + 0.8 * b);
    const amp = 2.2 * (0.6 + 0.8 * b), turn = 9 * (0.6 + 0.8 * b);
    // Pump pulse: a wave packet that travels through the ~ marks from the right edge to label B;
    // marks in the packet swell, darken and ride the wave. When it lands, a ring spreads from B.
    const bx = B.home[0], by = B.home[1] - 50 * S;          // label B's oxygen at rest
    const pumping = c >= PULSE_AT && c < HIT_AT;
    const packetX = pumping ? W + 60 + (bx + 22 * S - W - 60) * smooth((c - PULSE_AT) / (HIT_AT - PULSE_AT)) : 0;
    const ringing = c >= HIT_AT && c < HIT_AT + 900;
    const ringU = ringing ? (c - HIT_AT) / 900 : 0, ringR = 260 * S * smooth(ringU);
    for (const t of tildes) {
      const w = wiggle * t.f;
      let x = t.x + amp * Math.sin(w + t.p1), y = t.y + 0.7 * amp * Math.cos(1.3 * w + t.p2);
      let grow = 0;
      if (pumping) {
        const along = t.x - packetX, across = t.y - by;
        const env = Math.exp(-((along / (85 * S)) ** 2) - ((across / (62 * S)) ** 2));
        y += 13 * S * env * Math.sin(along * 0.075 / S - time / 70);
        grow = env;
      }
      if (ringing) {
        const dx = t.x - bx, dy = t.y - by, dist = Math.hypot(dx, dy) || 1;
        const env = Math.exp(-(((dist - ringR) / (28 * S)) ** 2)) * (1 - ringU);
        x += (dx / dist) * 9 * S * env; y += (dy / dist) * 9 * S * env;
        grow = Math.max(grow, env);
      }
      const scale = 1 + 0.85 * grow;
      t.node.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(turn * Math.sin(0.8 * w + t.p3) * (1 - grow)).toFixed(1)}) scale(${scale.toFixed(3)})`);
      const hot = grow > 0.2;
      if (hot !== t.hot) { t.hot = hot; if (hot) t.node.setAttribute('stroke', PUMP_TILDE); else t.node.removeAttribute('stroke'); }
    }
    tildeLayer.setAttribute('opacity', (0.55 + 0.35 * b).toFixed(3));
    const len = 8 + 20 * b;
    fieldMeter.setAttribute('d', `M ${fieldX} 38 V ${(38 - len).toFixed(1)} M ${fieldX - 4} ${(42 - len).toFixed(1)} L ${fieldX} ${(38 - len).toFixed(1)} L ${fieldX + 4} ${(42 - len).toFixed(1)}`);

    // A dances throughout; B dances until the pump hits it, then jumps and twirls.
    const hopA = Math.abs(Math.sin(beat));
    const axA = 0, axB = 0, lean = 0;   // uniform field: spins precess about vertical B0
    const poseA = { x: A.home[0] + sway * Math.sin(beat), y: A.home[1] - hop * hopA, rot: 8 * Math.sin(beat) + lean * axA, squash: 0.05 * (1 - hopA) - 0.02 };
    const hopB = Math.abs(Math.sin(beat + Math.PI / 2));
    const poseB = { x: B.home[0] + sway * Math.sin(beat + Math.PI), y: B.home[1] - hop * hopB, rot: 8 * Math.sin(beat + Math.PI) + lean * axB, squash: 0.05 * (1 - hopB) - 0.02 };
    if (c >= HIT_AT && c < HIT_AT + 800) {
      const u = (c - HIT_AT) / 800;
      const calm = smooth(u * 4) * (1 - smooth((u - 0.8) * 5));
      poseB.y = B.home[1] - 30 * S * Math.sin(Math.PI * u) - hop * hopB * (1 - calm);
      poseB.rot = poseB.rot * (1 - calm) + 360 * smooth(u);
      poseB.squash *= 1 - calm;
    }

    const oA = place(A, poseA), oB = place(B, poseB);
    let thetaB = tilt;
    if (c >= HIT_AT) thetaB = tilt + (Math.PI - 2 * tilt) * smooth((c - HIT_AT) / 450);
    if (c >= RELAX_AT) thetaB = Math.PI - tilt - (Math.PI - 2 * tilt) * smooth((c - RELAX_AT) / 500);
    const larmor = 0.0055 * (0.3 + 1.2 * b);   // precession speeds up with the field
    A.phi += dt * larmor * (coupled ? 1.8 : 1);
    B.phi += dt * larmor;
    drawSpin(A, oA.hx, oA.hy, tilt + (coupled ? 0.12 * Math.sin(time / 60) : 0), axA);
    drawSpin(B, oB.hx, oB.hy, thetaB, axB);
    face(A, (time % 3700) < 130, coupled);
    face(B, ((time + 1700) % 4300) < 130 && !flipped, c >= HIT_AT && c < HIT_AT + 900);

    // Dipolar coupling across r, behind the title; "r" sits on the line where it is clear of the title.
    couple.setAttribute('x1', oA.ox.toFixed(1)); couple.setAttribute('y1', oA.oy.toFixed(1));
    couple.setAttribute('x2', oB.ox.toFixed(1)); couple.setAttribute('y2', oB.oy.toFixed(1));
    couple.setAttribute('stroke', coupled ? 'rgba(21, 32, 51, 0.85)' : 'rgba(21, 32, 51, 0.3)');
    couple.setAttribute('stroke-dashoffset', coupled ? (-(time / 40) % 10).toFixed(1) : '0');
    const inTitle = (u) => {
      const x = oA.ox + (oB.ox - oA.ox) * u, y = oA.oy + (oB.oy - oA.oy) * u;
      return x > titleBox.left && x < titleBox.right && y > titleBox.top - 14 && y < titleBox.bottom;
    };
    let rAt = 0.5;
    for (const u of [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.2, 0.8]) if (!inTitle(u)) { rAt = u; break; }
    coupleLabel.setAttribute('x', (oA.ox + (oB.ox - oA.ox) * rAt + 10).toFixed(1));
    coupleLabel.setAttribute('y', (oA.oy + (oB.oy - oA.oy) * rAt + 12).toFixed(1));

    // "pump" rides above the wave packet in the ~ marks (drawn in the field loop above).
    if (pumping) {
      waveLabel.setAttribute('x', packetX.toFixed(1));
      waveLabel.setAttribute('y', (by - 70 * S).toFixed(1));
      waveLabel.setAttribute('display', 'inline');
    } else {
      waveLabel.setAttribute('display', 'none');
    }
    if (c >= HIT_AT && c < HIT_AT + 380) {
      const u = (c - HIT_AT) / 380;
      sparks.setAttribute('display', 'inline');
      sparks.setAttribute('opacity', (1 - u).toFixed(2));
      sparkLines.forEach((line, k) => {
        const a = (k / 6) * Math.PI * 2 + 0.3;
        line.setAttribute('x1', (oB.ox + Math.cos(a) * (12 + 14 * u) * S).toFixed(1));
        line.setAttribute('y1', (oB.oy + Math.sin(a) * (12 + 14 * u) * S).toFixed(1));
        line.setAttribute('x2', (oB.ox + Math.cos(a) * (20 + 18 * u) * S).toFixed(1));
        line.setAttribute('y2', (oB.oy + Math.sin(a) * (20 + 18 * u) * S).toFixed(1));
      });
    } else {
      sparks.setAttribute('display', 'none');
    }
  }

  // ---- Loop ----
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0, visible = true, start = 0;
  function tick(now) {
    frame = 0;
    if (!start) start = now;
    render(now - start);
    schedule();
  }
  function schedule() {
    if (!frame && visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(tick);
  }
  function relayout() {
    layout();
    if (reduced.matches || !frame) { last = 0; render(0, true); }
  }
  relayout();
  schedule();
  if (document.fonts) document.fonts.ready.then(relayout);
  new ResizeObserver(relayout).observe(hero);
  reduced.addEventListener('change', () => { last = 0; if (reduced.matches) render(0, true); else schedule(); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; last = 0; schedule(); }).observe(hero);
  document.addEventListener('visibilitychange', () => { last = 0; schedule(); });
})();
