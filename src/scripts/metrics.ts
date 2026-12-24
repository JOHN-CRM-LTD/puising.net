// Animate the printed figure as a whole so the cited value never changes.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
if (!reduced.matches && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      if (reduced.matches) continue;
      const bar = entry.target.matches('.track span');
      entry.target.animate(
        bar ? [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }]
          : [{ opacity: 0, transform: 'translateY(.3em)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: bar ? 850 : 620, easing: 'cubic-bezier(.2,.72,.15,1)' },
      );
    }
  }, { threshold: .35 });
  document.querySelectorAll('.metric, #research .track span').forEach(el => observer.observe(el));
}
