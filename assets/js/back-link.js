/* "Back" pill: return to the home page where the reader left it, like the browser's
   own back button. Section links on this page add history entries, so each entry
   records how many steps it is past the home page. If the reader did not come from
   the home page in this tab, the link's plain href is used. */
(() => {
  'use strict';
  const link = document.querySelector('a[data-back]');
  if (!link) return;

  const cameFromHome = () => {
    if (!document.referrer || history.length < 2) return false;
    const from = new URL(document.referrer);
    const home = new URL(link.href);
    const path = (u) => u.pathname.replace(/index\.html$/, '');
    return from.origin === home.origin && path(from) === path(home);
  };
  const saved = () => (history.state && history.state.stepsFromHome) || 0;
  const save = (n) => history.replaceState({ stepsFromHome: n }, '');

  let steps = saved();
  let url = location.href;
  if (!steps && cameFromHome()) save(steps = 1);

  const track = () => {
    if (!steps) return;
    if (saved()) steps = saved();
    else save(steps += location.href === url ? 0 : 1); // same URL replaces the entry
    url = location.href;
  };
  addEventListener('popstate', track);
  addEventListener('hashchange', track);

  link.addEventListener('click', (e) => {
    if (!steps || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    history.go(-steps);
  });
})();
