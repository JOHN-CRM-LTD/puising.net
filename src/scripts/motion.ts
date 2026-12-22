import { gsap } from 'gsap';

const motion = gsap.matchMedia();
motion.add('(prefers-reduced-motion: no-preference)', context => {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      const el = entry.target;
      context.add(() => {
        if (el.matches('.principles ol')) {
          gsap.from(el.children, { opacity: 0, y: 22, duration: .62, stagger: .1, ease: 'power3.out' });
        } else if (el.matches('.about img')) {
          gsap.from(el, { scale: 1.08, duration: 1.5, ease: 'power2.out' });
        } else {
          gsap.from(el, { opacity: 0, y: 32, duration: .8, ease: 'power3.out' });
        }
      });
    }
  });
  const targets = '.index-rule, section h2, .explorer, .about img, .principles ol, .answers > div';
  document.querySelectorAll(targets).forEach(el => observer.observe(el));
  return () => observer.disconnect();
});

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const courses = Array.from(document.querySelectorAll<HTMLDetailsElement>('.course'));
const photos = document.querySelectorAll('.gallery img');

// Keep the native disclosure and keyboard behaviour when motion or JS is disabled.
function change(detail: HTMLDetailsElement, open: boolean, animate = true) {
  const body = detail.querySelector<HTMLElement>('.course-body')!;
  const height = detail.open ? body.getBoundingClientRect().height : 0;
  gsap.killTweensOf(body);
  function finish() {
    detail.open = open;
    body.inert = false;
    body.style.removeProperty('height');
  }
  if (!animate || reduced.matches) return finish();
  detail.open = true;
  body.inert = !open;
  gsap.fromTo(body, { height }, {
    height: open ? body.scrollHeight : 0,
    duration: .34, ease: 'power2.inOut', onComplete: finish,
  });
}

function showCourse(index: number, animate: boolean) {
  courses.forEach((course,i) => {
    if (index === i || course.open) change(course, i === index, animate);
    photos[i].classList.toggle('active', i === index);
  });
}

for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-course]')) {
  link.addEventListener('click', () => showCourse(Number(link.dataset.course), false));
}
for (const detail of document.querySelectorAll<HTMLDetailsElement>('.course, .question')) {
  detail.querySelector('summary')!.addEventListener('click', event => {
    event.preventDefault();
    const index = courses.indexOf(detail);
    const opening = !detail.open || detail.querySelector<HTMLElement>('.course-body')!.inert;
    if (opening && index >= 0) showCourse(index, true);
    else change(detail, opening);
  });
}
