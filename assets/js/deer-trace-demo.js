(() => {
  const host = document.getElementById('trace-demo');
  if (!host) return;

  const base = new URL('assets/images/deer-trace-demo/', document.baseURI);
  const cards = [...host.querySelectorAll('[data-case]')];
  const noiseButtons = [...host.querySelectorAll('[data-trace-noise]')];
  const curveButtons = [...host.querySelectorAll('[data-curve]')];
  const layers = new Map([...host.querySelectorAll('[data-layer]')].map(layer => [layer.dataset.layer, layer]));
  const trace = host.querySelector('#trace-image');
  const curves = host.querySelector('#trace-curves');
  const title = host.querySelector('#trace-title');
  const status = host.querySelector('#trace-status');
  const range = host.querySelector('#trace-range');
  const replay = host.querySelector('#trace-replay');
  const scores = [...host.querySelectorAll('.trace-scores td')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  let selected = 0;
  let noise = 'high';
  let fullRange = false;
  let animations = [];

  function updateCurveLabel() {
    const visible = curveButtons.filter(button => button.getAttribute('aria-pressed') === 'true');
    const names = visible.map(button => button.textContent.trim());
    const series = names.length ? 'Visible curves: ' + names.join(', ') + '.' : 'All curves hidden.';
    curves.setAttribute('aria-label', title.textContent + '. Distance distributions. ' + series);
  }

  function render(announce = true) {
    const card = cards[selected];
    const stem = card.dataset.case + '-' + noise;
    const noiseLabel = noise === 'low' ? 'Low noise' : 'High noise';
    const name = card.dataset.title;
    const distanceView = fullRange ? 'full' : 'peaks';
    trace.src = new URL(stem + '-trace.png', base).href;
    trace.alt = 'Real and imaginary components of the simulated DEER trace. ' + name + ', ' + noiseLabel.toLowerCase() + '.';
    curves.style.setProperty('--curve-image', 'url("' + new URL(stem + '-' + distanceView + '.png', base).href + '")');
    title.textContent = name + ' · ' + noiseLabel;
    const values = card.dataset[noise].split(' ');
    scores.forEach((cell, index) => { cell.textContent = values[index]; });
    cards.forEach((button, index) => {
      button.setAttribute('aria-pressed', String(index === selected));
      button.tabIndex = index === selected ? 0 : -1;
    });
    noiseButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.traceNoise === noise)));
    range.textContent = fullRange ? 'Peak detail' : 'Full distance range';
    range.setAttribute('aria-pressed', String(fullRange));
    updateCurveLabel();
    if (announce) status.textContent = title.textContent;
  }

  function stopAnimations() {
    animations.forEach(animation => animation.cancel());
    animations = [];
  }

  cards.forEach((button, index) => {
    button.addEventListener('click', () => {
      selected = index;
      stopAnimations();
      render();
    });
    button.addEventListener('keydown', event => {
      const columns = getComputedStyle(host.querySelector('#trace-cases')).gridTemplateColumns.split(' ').length;
      const moves = {ArrowRight:1, ArrowLeft:-1, ArrowDown:columns, ArrowUp:-columns};
      if (event.key === 'Home') selected = 0;
      else if (event.key === 'End') selected = cards.length - 1;
      else if (event.key in moves) selected = (index + moves[event.key] + cards.length) % cards.length;
      else return;
      event.preventDefault();
      stopAnimations();
      render();
      cards[selected].focus();
    });
  });
  noiseButtons.forEach(button => button.addEventListener('click', () => {
    noise = button.dataset.traceNoise;
    stopAnimations();
    render();
  }));
  curveButtons.forEach(button => {
    button.disabled = false;
    button.addEventListener('click', () => {
      const layer = layers.get(button.dataset.curve);
      layer.hidden = !layer.hidden;
      button.setAttribute('aria-pressed', String(!layer.hidden));
      updateCurveLabel();
    });
  });
  range.addEventListener('click', () => {
    fullRange = !fullRange;
    stopAnimations();
    render(false);
  });
  replay.addEventListener('click', () => {
    if (reducedMotion.matches) return;
    stopAnimations();
    const targets = [trace, ...[...layers.values()].filter(layer => !layer.hidden)];
    animations = targets.map(target => target.animate(
      [{clipPath:'inset(0 100% 0 0)'}, {clipPath:'inset(0)'}],
      {duration:650, easing:'ease-out'}
    ));
  });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) stopAnimations();
  });
  render(false);
  host.querySelector('#trace-toolbar').hidden = false;
  host.querySelector('#trace-cases').hidden = false;
  range.hidden = false;
  replay.hidden = false;
})();
