(() => {
  'use strict';

  const data = window.deerSimulationData;
  if (!data) return;
  const byId = (id) => document.getElementById(id);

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

  function mountBackbone() {
    const canvas = byId('backbone');
    const toggle = byId('motion-toggle');
    if (!canvas.getContext('2d')) return;

    const center = [1, 2, 3].map((axis) =>
      data.backbone.reduce((sum, residue) => sum + residue[axis], 0) / data.backbone.length
    );
    const residues = data.backbone.map(([id, ...point]) => ({
      id, point: point.map((value, axis) => value - center[axis])
    }));
    const radius = Math.max(...residues.map(({ point }) => Math.hypot(...point)));
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const [firstSite, secondSite] = data.backbonePair;
    const tilt = -0.23;
    let angle = 0.75;
    let playing = !motionPreference.matches;
    let visible = true;
    let frame = 0;
    let lastTime = 0;

    function draw() {
      const { context: ctx, width, height } = surface(canvas);
      if (!width || !height) return;
      ctx.clearRect(0, 0, width, height);
      const size = Math.min(width, height);
      const scale = size * 0.40 / radius;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const points = residues.map(({ id, point: [x, y, z] }) => {
        const depth = z * cos - x * sin;
        const localY = y * Math.cos(tilt) - depth * Math.sin(tilt);
        const localZ = y * Math.sin(tilt) + depth * Math.cos(tilt);
        return { id, x: width / 2 + (x * cos + z * sin) * scale, y: height / 2 - localY * scale, z: localZ };
      });
      const a = points.find(({ id }) => id === firstSite);
      const b = points.find(({ id }) => id === secondSite);
      const segments = points.slice(1)
        .map((end, i) => ({ start: points[i], end, depth: (points[i].z + end.z) / 2 }))
        .filter(({ start, end }) => end.id === start.id + 1)
        .sort((first, second) => first.depth - second.depth);

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const { start, end, depth } of segments) {
        const opacity = 0.22 + 0.62 * (depth / radius + 1) / 2;
        ctx.strokeStyle = `rgba(166, 214, 240, ${opacity})`;
        ctx.lineWidth = 1.25 + (depth / radius + 1) * 1.1;
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.setLineDash([3, 5]);
      ctx.strokeStyle = '#ffb58e';
      ctx.lineWidth = 1.6;
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);

      for (const [point, other] of [[a, b], [b, a]]) {
        const glow = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, 20);
        glow.addColorStop(0, '#ff9a6477');
        glow.addColorStop(1, '#ff9a6400');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(point.x, point.y, 20, 0, 2 * Math.PI);
        ctx.fill();
        ctx.fillStyle = '#ffc4a0';
        ctx.beginPath();
        ctx.arc(point.x, point.y, 4.5, 0, 2 * Math.PI);
        ctx.fill();
        ctx.font = '600 14px Arial, sans-serif';
        const left = point.x < other.x;
        ctx.textAlign = left ? 'right' : 'left';
        const labelX = left ? Math.max(29, point.x - 12) : Math.min(width - 29, point.x + 12);
        ctx.strokeStyle = '#132433';
        ctx.lineWidth = 4;
        ctx.strokeText(String(point.id), labelX, point.y - 6);
        ctx.fillText(String(point.id), labelX, point.y - 6);
      }
    }

    function animate(time) {
      frame = 0;
      if (!playing || !visible || document.hidden) return;
      if (lastTime) angle = (angle + Math.min(time - lastTime, 50) * 0.00024) % (2 * Math.PI);
      lastTime = time;
      draw();
      frame = requestAnimationFrame(animate);
    }

    function sync() {
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
      toggle.textContent = playing ? 'Pause rotation' : 'Play rotation';
      draw();
      if (playing && visible && !document.hidden) frame = requestAnimationFrame(animate);
    }

    toggle.hidden = false;
    toggle.addEventListener('click', () => { playing = !playing; sync(); });
    motionPreference.addEventListener('change', (event) => { playing = !event.matches; sync(); });
    document.addEventListener('visibilitychange', sync);
    new ResizeObserver(draw).observe(canvas);
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(canvas);
    sync();
  }

  function mountExplorer() {
    const plot = byId('distribution');
    if (!plot.getContext('2d')) return;

    const select = byId('pair-select');
    const min = 15, max = 80;
    const spacing = (max - min) / data.cases[0].histogram.length;
    const format = (value) => `${value.toFixed(2)} Å`;
    let selected = data.cases[0];
    const groups = new Map();
    for (const [index, { protein, pair }] of data.cases.entries()) {
      if (!groups.has(protein)) {
        const group = document.createElement('optgroup');
        group.label = protein;
        select.append(group);
        groups.set(protein, group);
      }
      groups.get(protein).append(new Option(`${protein} · ${pair}`, String(index)));
    }

    function draw() {
      const { context: ctx, width, height } = surface(plot);
      if (!width || !height) return;
      const left = 52, right = width - 16, top = 21, bottom = height - 46;
      const x = (r) => left + (r - min) / (max - min) * (right - left);
      const y = (intensity) => bottom - (bottom - top) * intensity;
      ctx.clearRect(0, 0, width, height);
      ctx.font = '14px Arial, sans-serif';
      ctx.textBaseline = 'middle';

      [0, 0.25, 0.5, 0.75, 1].forEach((value) => {
        ctx.strokeStyle = '#dddeda';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(left, y(value));
        ctx.lineTo(right, y(value));
        ctx.stroke();
        ctx.textAlign = 'right';
        ctx.fillStyle = '#555951';
        ctx.fillText(String(value), left - 8, y(value));
      });
      const ticks = width > 520 ? [15, 25, 35, 45, 55, 65, 75, 80] : [15, 30, 45, 60, 80];
      ctx.textAlign = 'center';
      for (const value of ticks) ctx.fillText(String(value), x(value), bottom + 14);
      ctx.fillText('Distance (Å)', (left + right) / 2, height - 10);
      ctx.save();
      ctx.translate(9, (top + bottom) / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText('Relative height', 0, 0);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top - 4, right - left, bottom - top + 5);
      ctx.clip();
      ctx.fillStyle = '#a4382927';
      ctx.strokeStyle = '#a43829';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x(min), bottom);
      for (const [distance, value] of selected.histogram) {
        ctx.lineTo(x(distance - spacing / 2), y(value));
        ctx.lineTo(x(distance + spacing / 2), y(value));
      }
      ctx.lineTo(x(max), bottom);
      ctx.fill();
      ctx.stroke();

      function curve(points, color, dashes) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.setLineDash(dashes);
        ctx.beginPath();
        ctx.moveTo(x(points[0][0]), y(points[0][1]));
        for (const [distance, value] of points.slice(1)) ctx.lineTo(x(distance), y(value));
        ctx.stroke();
      }

      curve(selected.reference, '#26394f', [6, 4]);
      curve(selected.chiLife, '#126d82', [2, 4]);
      ctx.restore();
    }

    function showPair() {
      selected = data.cases[Number(select.value)];
      byId('plot-source').textContent = `${selected.pdb} · chain A`;
      const formattedMeans = selected.means.map(format);
      ['mean-reference', 'mean-weighted', 'mean-chilife', 'mean-unweighted'].forEach((id, index) => {
        byId(id).textContent = formattedMeans[index];
      });
      plot.setAttribute('aria-label', `Distance distributions for ${selected.protein}, residues ${selected.pair}`);
      draw();
    }

    plot.closest('figure').hidden = false;
    select.addEventListener('change', showPair);
    new ResizeObserver(draw).observe(plot);
    showPair();
  }

  mountBackbone();
  mountExplorer();
})();
