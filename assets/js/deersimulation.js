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

  mountExplorer();
})();
