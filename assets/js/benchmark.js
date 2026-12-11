(() => {
  'use strict';

  const data = window.benchmarkData;
  if (!data) return;
  const byId = (id) => document.getElementById(id);
  const fixed = (value, digits = 2) => value.toFixed(digits);

  function surface(canvas) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    const context = canvas.getContext('2d');
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    return { context, width, height };
  }

  /* Hero: PfMATE morphing between 3VVN (outward) and 6FHZ (inward), drawn as a ribbon through
     the C-alpha positions (helices as twisting bands, loops as lines); residues that shift more than 6 A are red. */
  function mountBackbone() {
    const canvas = byId('backbone');
    const control = document.querySelector('.state-control');
    const range = byId('state-range');
    const toggle = byId('motion-toggle');
    const endOut = byId('end-out');
    const endIn = byId('end-in');
    if (!canvas.getContext('2d')) return;

    const residues = data.backbone.map(([id, ox, oy, oz, ix, iy, iz]) => ({ id, out: [ox, oy, oz], inn: [ix, iy, iz] }));
    const shifts = residues.map(({ out, inn }) => Math.hypot(out[0] - inn[0], out[1] - inn[1], out[2] - inn[2]));
    const maxShift = Math.max(...shifts);
    const radius = Math.max(...residues.flatMap(({ out, inn }) => [Math.hypot(...out), Math.hypot(...inn)]));
    byId('shift-max').textContent = `${Math.round(maxShift)} Å`;
    const ink = [30, 30, 28], paper = [247, 247, 245];
    const frontFill = [253, 252, 249], backFill = [208, 204, 196];
    const frontRed = [198, 88, 67], backRed = [139, 55, 41];
    const SHIFT_CUT = 6; // Å: residues that move more than this between the superposed states are red
    const clamp01 = (x) => Math.min(1, Math.max(0, x));
    const smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
    const blend = (from, to, t) => from.map((value, k) => Math.round(value + (to[k] - value) * t));
    const sub = (a, b) => a.map((v, k) => v - b[k]);
    const add = (a, b) => a.map((v, k) => v + b[k]);
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const unit = (a) => { const n = Math.hypot(...a) || 1; return a.map((v) => v / n); };

    // Chain runs (split at numbering gaps).
    const runs = [];
    for (const [index, residue] of residues.entries()) {
      if (!index || residue.id !== residues[index - 1].id + 1) runs.push([]);
      runs[runs.length - 1].push(index);
    }
    const sameRun = (i, j) => j >= 0 && j < residues.length && residues[j].id - residues[i].id === j - i;
    const windowMean = (values, i, half) => {
      let sum = 0, count = 0;
      for (let j = i - half; j <= i + half; j += 1) if (sameRun(i, j)) { sum += values[j]; count += 1; }
      return sum / count;
    };

    // Helix flags from C-alpha geometry (alpha helix: i to i+3 about 5 A, i to i+4 about 6.2 A),
    // voted over 5 residues and both states, so both states share one ribbon topology.
    function helixFlags(key) {
      const flags = new Array(residues.length).fill(0);
      const gap = (i, j) => Math.hypot(...sub(residues[i][key], residues[j][key]));
      for (let i = 0; i + 4 < residues.length; i += 1) {
        if (!sameRun(i, i + 4)) continue;
        const d3 = gap(i, i + 3), d4 = gap(i, i + 4);
        if (d3 > 4.5 && d3 < 5.8 && d4 > 5.4 && d4 < 6.8) for (let k = 1; k <= 3; k += 1) flags[i + k] = 1;
      }
      return flags;
    }
    const helixOut = helixFlags('out'), helixIn = helixFlags('inn');
    const helixBoth = residues.map((r, i) => (helixOut[i] + helixIn[i]) / 2);
    const helix = residues.map((r, i) => smoothstep(0.45, 0.8, windowMean(helixBoth, i, 2)));
    const weight = shifts.map((shift) => (shift > SHIFT_CUT ? 1 : 0));

    // Ribbon geometry per state: a Catmull-Rom spline through the C-alpha positions (4 samples
    // per residue step). In helices the ribbon's face points away from the local curvature
    // centre, so it twists with the helix; loops have zero width and are drawn as lines.
    const STEPS = 4, HALF_WIDTH = 1.45; // Å
    function acrossVectors(key, reference) {
      return runs.map((run, r) => {
        const P = run.map((i) => residues[i][key]);
        const n = P.length;
        const across = P.map((p, j) => {
          if (j === 0 || j === n - 1) return null;
          const radial = unit(sub(sub(p, P[j - 1]), sub(P[j + 1], p)));
          return unit(cross(sub(P[j + 1], P[j - 1]), radial));
        });
        across[0] = across[1] || [1, 0, 0];
        across[n - 1] = across[n - 2] || [1, 0, 0];
        // keep the ribbon from flipping: along the chain in the first state, and residue by
        // residue against the first state in the second, so the morph never collapses the ribbon
        for (let j = 0; j < n; j += 1) {
          const guide = reference ? reference[r][j] : (j ? across[j - 1] : null);
          if (guide && dot(across[j], guide) < 0) across[j] = across[j].map((v) => -v);
        }
        return across;
      });
    }
    const acrossOut = acrossVectors('out', null);
    const acrossIn = acrossVectors('inn', acrossOut);
    function build(key, acrossAll) {
      return runs.map((run, r) => {
        const P = run.map((i) => residues[i][key]);
        const n = P.length;
        const across = acrossAll[r];
        const samples = [];
        for (let j = 0; j < n - 1; j += 1) {
          const p0 = P[Math.max(j - 1, 0)], p1 = P[j], p2 = P[j + 1], p3 = P[Math.min(j + 2, n - 1)];
          const last = j === n - 2;
          for (let s = 0; s <= (last ? STEPS : STEPS - 1); s += 1) {
            const t = s / STEPS, t2 = t * t, t3 = t2 * t;
            const centre = [0, 1, 2].map((k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t
              + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3));
            const a = run[j], b = run[j + 1];
            const h = helix[a] + (helix[b] - helix[a]) * t;
            const dir = unit(across[j].map((v, k) => v + (across[j + 1][k] - v) * t));
            const half = HALF_WIDTH * h;
            samples.push({
              left: add(centre, dir.map((v) => v * half)),
              right: sub(centre, dir.map((v) => v * half)),
              h,
              w: t < 0.5 ? weight[a] : weight[b],
            });
          }
        }
        return samples;
      });
    }
    const pathOut = build('out', acrossOut);
    const pathIn = build('inn', acrossIn);

    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let yaw = 0.9, pitch = -0.2;
    let phase = 0, mix = 0;
    let playing = !motionPreference.matches;
    let manual = false;
    let visible = true, frame = 0, lastTime = 0;
    let drag = null;

    function syncLabels() {
      range.value = String(Math.round(mix * 1000));
      endOut.style.color = mix < 0.5 ? 'var(--ink)' : '';
      endIn.style.color = mix >= 0.5 ? 'var(--ink)' : '';
    }

    function draw() {
      const { context: ctx, width, height } = surface(canvas);
      if (!width || !height) return;
      ctx.clearRect(0, 0, width, height);
      const scale = Math.min(width, height) * 0.53 / radius;
      const ease = mix * mix * (3 - 2 * mix);
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const project = (p) => {
        const x1 = p[0] * cy + p[2] * sy;
        const z1 = p[2] * cy - p[0] * sy;
        return { x: width / 2 + x1 * scale, y: height / 2 - (p[1] * cp - z1 * sp) * scale, z: p[1] * sp + z1 * cp };
      };
      const items = [];
      pathOut.forEach((run, r) => {
        const pts = run.map((sample, j) => {
          const other = pathIn[r][j];
          const left = project(sample.left.map((v, k) => v + (other.left[k] - v) * ease));
          const right = project(sample.right.map((v, k) => v + (other.right[k] - v) * ease));
          return { left, right, h: sample.h, w: sample.w };
        });
        for (let j = 0; j < pts.length - 1; j += 1) {
          const a = pts[j], b = pts[j + 1];
          const depth = (a.left.z + a.right.z + b.left.z + b.right.z) / 4;
          items.push({ a, b, depth, ribbon: Math.max(a.h, b.h) > 0.04, w: a.w });
        }
      });
      items.sort((first, second) => first.depth - second.depth);

      // Far to near. Ribbon quads: front faces light (red where the residue shifts > 6 A), back
      // faces a shade darker, ink lines along both long edges. Loops: thin ink line with a halo.
      ctx.lineJoin = 'round';
      for (const { a, b, depth, ribbon, w } of items) {
        const near = clamp01((depth / radius + 1) / 2);
        const fade = 0.6 * (1 - near);
        const line = `rgb(${blend(ink, paper, fade).join(', ')})`;
        if (!ribbon) {
          const ca = { x: (a.left.x + a.right.x) / 2, y: (a.left.y + a.right.y) / 2 };
          const cb = { x: (b.left.x + b.right.x) / 2, y: (b.left.y + b.right.y) / 2 };
          ctx.beginPath();
          ctx.moveTo(ca.x, ca.y);
          ctx.lineTo(cb.x, cb.y);
          ctx.lineCap = 'butt';
          ctx.strokeStyle = `rgb(${paper.join(', ')})`;
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.lineCap = 'round';
          ctx.strokeStyle = line;
          ctx.lineWidth = 1.5;
          ctx.stroke();
          continue;
        }
        const ux = a.right.x - a.left.x, uy = a.right.y - a.left.y;
        const vx = b.left.x - a.left.x + b.right.x - a.right.x, vy = b.left.y - a.left.y + b.right.y - a.right.y;
        const front = ux * vy - uy * vx > 0;
        const face = front ? blend(frontFill, frontRed, w) : blend(backFill, backRed, w);
        const fill = `rgb(${blend(face, paper, fade * 0.55).join(', ')})`;
        ctx.beginPath();
        ctx.moveTo(a.left.x, a.left.y);
        ctx.lineTo(b.left.x, b.left.y);
        ctx.lineTo(b.right.x, b.right.y);
        ctx.lineTo(a.right.x, a.right.y);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = fill; // closes hairline seams between neighbouring quads
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(a.left.x, a.left.y);
        ctx.lineTo(b.left.x, b.left.y);
        ctx.moveTo(a.right.x, a.right.y);
        ctx.lineTo(b.right.x, b.right.y);
        ctx.lineCap = 'round';
        ctx.strokeStyle = line;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    function animate(time) {
      frame = 0;
      if (!playing || !visible || document.hidden) return;
      if (lastTime) {
        const step = Math.min(time - lastTime, 50);
        if (!drag) yaw += step * 0.00016;
        if (!manual) {
          phase = (phase + step * 0.00045) % (2 * Math.PI);
          mix = (1 - Math.cos(phase)) / 2;
          syncLabels();
        }
      }
      lastTime = time;
      draw();
      frame = requestAnimationFrame(animate);
    }

    function sync() {
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
      toggle.textContent = playing ? 'Pause' : 'Play';
      draw();
      if (playing && visible && !document.hidden) frame = requestAnimationFrame(animate);
    }

    range.addEventListener('input', () => {
      manual = true;
      mix = Number(range.value) / 1000;
      syncLabels();
      if (!playing) draw();
    });
    toggle.addEventListener('click', () => {
      playing = !playing;
      if (playing && manual) {
        manual = false;
        phase = Math.acos(1 - 2 * mix);
      }
      sync();
    });
    canvas.addEventListener('pointerdown', (event) => {
      drag = { x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
      canvas.classList.add('dragging');
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!drag) return;
      yaw += (event.clientX - drag.x) * 0.008;
      pitch = Math.max(-1.2, Math.min(1.2, pitch + (event.clientY - drag.y) * 0.006));
      drag = { x: event.clientX, y: event.clientY };
      if (!playing) draw();
    });
    const release = () => { drag = null; canvas.classList.remove('dragging'); };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    motionPreference.addEventListener('change', (event) => { playing = !event.matches; sync(); });
    document.addEventListener('visibilitychange', sync);
    new ResizeObserver(draw).observe(canvas);
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(canvas);
    control.hidden = false;
    toggle.hidden = false;
    syncLabels();
    sync();
  }

  /* Explorer: TM-score to the inward reference (x) versus the outward reference (y). */
  function mountExplorer() {
    const plot = byId('scatter');
    if (!plot.getContext('2d')) return;
    const select = byId('method-select');
    const buttons = byId('protein-buttons');
    const min = 0.1, max = 1;
    let protein = data.proteins[0];
    let method = protein.methods[0];

    const proteinButtons = data.proteins.map((entry) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = entry.name;
      button.addEventListener('click', () => { protein = entry; fillMethods(method.id); });
      buttons.append(button);
      return button;
    });

    function fillMethods(keep) {
      select.replaceChildren();
      const groups = new Map();
      for (const entry of protein.methods) {
        if (!groups.has(entry.cls)) {
          const group = document.createElement('optgroup');
          group.label = entry.cls;
          select.append(group);
          groups.set(entry.cls, group);
        }
        groups.get(entry.cls).append(new Option(entry.label, entry.id));
      }
      method = protein.methods.find(({ id }) => id === keep) || protein.methods[0];
      select.value = method.id;
      proteinButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(data.proteins[index] === protein)));
      show();
    }

    function draw() {
      const { context: ctx, width, height } = surface(plot);
      if (!width || !height) return;
      const left = 56, right = width - 14, top = 14, bottom = height - 50;
      const x = (value) => left + (value - min) / (max - min) * (right - left);
      const y = (value) => bottom - (value - min) / (max - min) * (bottom - top);
      ctx.clearRect(0, 0, width, height);
      ctx.font = '14px Arial, sans-serif';
      ctx.textBaseline = 'middle';

      const ticks = [0.2, 0.4, 0.6, 0.8, 1];
      for (const value of ticks) {
        ctx.strokeStyle = '#dddeda';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(left, y(value));
        ctx.lineTo(right, y(value));
        ctx.moveTo(x(value), top);
        ctx.lineTo(x(value), bottom);
        ctx.stroke();
        ctx.fillStyle = '#555951';
        ctx.textAlign = 'right';
        ctx.fillText(value.toFixed(1), left - 8, y(value));
        ctx.textAlign = 'center';
        ctx.fillText(value.toFixed(1), x(value), bottom + 15);
      }
      ctx.fillText(`TM-score to inward-facing (${protein.inward})`, (left + right) / 2, height - 10);
      ctx.save();
      ctx.translate(12, (top + bottom) / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(`TM-score to outward-facing (${protein.outward})`, 0, 0);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top, right - left, bottom - top);
      ctx.clip();
      ctx.strokeStyle = '#8a8c86';
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(x(min), y(min));
      ctx.lineTo(x(max), y(max));
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(150, 152, 144, 0.16)';
      for (const other of protein.methods) {
        if (other === method) continue;
        for (const [inward, outward] of other.points) ctx.fillRect(x(inward) - 1.5, y(outward) - 1.5, 3, 3);
      }
      ctx.fillStyle = 'rgba(164, 56, 41, 0.42)';
      for (const [inward, outward] of method.points) {
        ctx.beginPath();
        ctx.arc(x(inward), y(outward), 2.6, 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.restore();
    }

    function show() {
      method = protein.methods.find(({ id }) => id === select.value) || protein.methods[0];
      byId('plot-source').textContent = `${protein.name} · ${method.cls}`;
      byId('legend-method').textContent = method.label;
      byId('v-n').textContent = method.n.toLocaleString('en-US');
      byId('v-best').textContent = fixed(method.bestIn);
      byId('v-medin').textContent = fixed(method.medIn);
      byId('v-medout').textContent = fixed(method.medOut);
      byId('v-closer').textContent = `${Math.round(100 * method.closerIn / method.n)}%`;
      byId('explorer-caption').textContent = protein.id === 'lmrp'
        ? 'LmrP pilot: 100 samples per run, scored with TM-align. The inward-facing reference is a CASP14 T1024 predicted model, not an experimental structure.'
        : 'PfMATE: inward-facing reference 6FHZ, outward-facing reference 3VVN. “Closer to inward” counts samples below the diagonal.';
      plot.setAttribute('aria-label', `TM-scores of ${method.n} ${method.label} samples of ${protein.name} against the inward-facing and outward-facing references`);
      draw();
    }

    plot.closest('figure').hidden = false;
    select.addEventListener('change', show);
    new ResizeObserver(draw).observe(plot);
    fillMethods('afcluster');
  }

  function fillTables() {
    for (const protein of data.proteins) {
      const body = byId(`table-${protein.id}`);
      if (!body) continue;
      for (const method of protein.methods) {
        const row = document.createElement('tr');
        if (method.in90 > 0) row.className = 'reached';
        const name = document.createElement('th');
        name.scope = 'row';
        name.textContent = method.label;
        row.append(name);
        const cells = [
          [method.cls, 'cls'],
          [method.n.toLocaleString('en-US')],
          [fixed(method.bestIn), method.in90 > 0 ? 'hit' : ''],
          [fixed(method.medIn)],
          [fixed(method.medOut)],
          [method.in90 > 0 ? `${method.in90} (${(100 * method.in90 / method.n).toFixed(1)}%)` : '0', method.in90 > 0 ? 'hit' : ''],
        ];
        for (const [text, className] of cells) {
          const cell = document.createElement('td');
          cell.textContent = text;
          if (className) cell.className = className;
          row.append(cell);
        }
        body.append(row);
      }
    }
  }

  fillTables();
  mountBackbone();
  mountExplorer();
})();
