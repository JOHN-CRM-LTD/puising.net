const masthead = document.querySelector<HTMLElement>('.masthead')!;
const menus = document.querySelectorAll<HTMLDetailsElement>('[data-menu]');
const sections = Array.from(document.querySelectorAll<HTMLElement>('main section[id], footer[id]'));
const languageLinks = document.querySelectorAll<HTMLAnchorElement>('a[hreflang]');
const navLinks = document.querySelectorAll<HTMLAnchorElement>('.desktop-nav a[href^="#"]');

function currentSection() {
  const threshold = Math.min(innerHeight * .4, 350);
  const atEnd = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  // A short FAQ and the footer can both be fully visible on a tall screen.
  if (atEnd && location.hash === '#faq') {
    const faq = document.getElementById('faq');
    if (faq && faq.getBoundingClientRect().top >= 0) return faq;
  }
  return atEnd ? sections.at(-1) :
    sections.filter(section => section.getBoundingClientRect().top <= threshold).at(-1);
}
function updateHeader() {
  masthead.classList.toggle('scrolled', window.scrollY > 32);
  const section = currentSection();
  for (const link of navLinks) {
    if (section && link.hash === '#' + section.id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
updateHeader();
window.addEventListener('scroll', updateHeader, { passive: true });
window.addEventListener('hashchange', updateHeader);
window.addEventListener('resize', updateHeader);

// Reading position takes precedence over an old hash after a visitor scrolls.
function updateLanguages() {
  const current = currentSection();
  for (const link of languageLinks) link.hash = current?.id ?? '';
}

for (const menu of menus) {
  menu.addEventListener('toggle', () => {
    if (menu.open) updateLanguages();
  });
  menu.addEventListener('keydown', event => {
    if (menu.open && event.key === 'Escape') {
      menu.open = false;
      menu.querySelector('summary')?.focus({ preventScroll: true });
    }
  });
}

function handleNavigation(event: Event) {
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest('a');
  if (link?.hreflang) updateLanguages();
  // Load translated pages at their section immediately. Animate only in-page links.
  if (event.type === 'click' && link) {
    document.documentElement.classList.toggle('smooth-scroll', link.matches('[href^="#"]'));
  }
  for (const menu of menus) {
    if (!menu.contains(event.target) || (event.type === 'click' && link)) menu.open = false;
  }
}
document.addEventListener('click', handleNavigation);
document.addEventListener('focusin', handleNavigation);
for (const breakpoint of [760, 960]) {
  window.matchMedia(`(max-width: ${breakpoint}px)`).addEventListener('change', () => {
    for (const menu of menus) menu.open = false;
  });
}
