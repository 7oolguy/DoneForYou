// Site-only: the hero dock. Pip starts in the hero (Mascot.astro with `dock`), flies to the
// bottom-right corner once the hero scrolls away (where the brain lets him roam), and flies
// back when the visitor returns to the top. Click in the corner = back to top.
import { fly, reduced, undockGuards, setHomeCall } from '@dfy/pip-core/mascot';

// ---- Dock: fly to the corner when the hero scrolls away, fly back on return ----
document.querySelectorAll<SVGSVGElement>('svg.mascot[data-dock]').forEach((svg) => {
  const slot = svg.parentElement!;
  let first = true;
  // Dock once less than 40% of the hero slot is visible and it left through the top.
  let heroInView = false;
  new IntersectionObserver(([e]) => {
    const dock = e.intersectionRatio < 0.4 && e.boundingClientRect.top < 0;
    heroInView = !dock;
    if (dock) slot.classList.remove('away');
    if (dock !== svg.classList.contains('docked')) {
      // Back at the top but he's busy out there: leave the sign up, he'll come back.
      if (!dock && undockGuards.some((g) => !g())) { slot.classList.add('away'); first = false; return; }
      // Coming home through this path (not wantHome): take the sign down too, or it stays over him.
      if (!dock) slot.classList.remove('away');
      fly(svg, dock, !first); // no flight on initial load
    }
    first = false;
  }, { threshold: [0, 0.4, 1] }).observe(slot);
  setHomeCall(() => {
    if (!heroInView || !svg.classList.contains('docked') || undockGuards.some((g) => !g())) return;
    slot.classList.remove('away');
    fly(svg, false, true);
  });

  const toTop = () => scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  // Single click = back to top; rapid clicks = tickling (mascot-more.ts listens to the
  // count), so wait a beat before deciding it was just one click.
  let clicks = 0, clickTimer = 0;
  svg.addEventListener('click', () => {
    clicks++;
    document.dispatchEvent(new CustomEvent('dfy:pip-click', { detail: { count: clicks } }));
    clearTimeout(clickTimer);
    clickTimer = window.setTimeout(() => {
      if (clicks === 1 && svg.classList.contains('docked')) toTop();
      clicks = 0;
    }, 320);
  });
  svg.addEventListener('keydown', (e) => {
    if (svg.classList.contains('docked') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toTop(); }
  });
});
