import { initLink } from './link.js';
import { initMMC } from './mmc.js';
import { initGrid } from './grid.js';
import { charging, lcc, breaker, ladder, copper } from './figs.js';

// WebGL scenes are created only when they come near the viewport, so the page never holds
// four GL contexts it is not showing.
const near = (id, fn) => {
  const el = document.getElementById(id); if (!el) return;
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); fn(el); } }, { rootMargin: '700px' });
  io.observe(el);
};
near('fig-link', el => initLink(el, false));
near('fig-rev', el => initLink(el, true));
near('fig-mmc', initMMC);
near('fig-grid', initGrid);

for (const [id, fn] of [['fig-charge', charging], ['fig-lcc', lcc], ['fig-brk', breaker], ['fig-ladder', ladder], ['fig-cu', copper]]) {
  const el = document.getElementById(id); if (el) fn(el);
}
