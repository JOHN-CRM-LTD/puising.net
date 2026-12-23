import { gsap } from 'gsap';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// Move the portrait separately so the expanding page never stretches a face.
function reveal(card: HTMLButtonElement, dialog: HTMLDialogElement, reader: HTMLElement) {
  const cover = reader.querySelector<HTMLElement>('.cover')!;
  const start = card.getBoundingClientRect();
  const end = dialog.getBoundingClientRect();
  const photo = cover.getBoundingClientRect();
  const origin = { x: start.left - end.left, y: start.top - end.top };
  const crop = getComputedStyle(card.querySelector('img')!);
  const moving = cover.cloneNode(true) as HTMLElement;
  const image = moving.querySelector('img')!;
  image.loading = 'eager';
  if (crop.transform !== 'none') image.style.transformOrigin = crop.transformOrigin;
  dialog.append(moving);

  const motion = gsap.timeline({ paused: true, defaults: { duration: .56, ease: 'power2.inOut' } });
  motion.set(cover, { visibility: 'hidden' })
    .from(dialog, { opacity: 0, duration: .14, ease: 'power1.out' }, 0)
    .from(reader, {
      ...origin, transformOrigin: 'top left',
      scaleX: start.width / end.width, scaleY: start.height / end.height,
    }, 0)
    .fromTo(moving, {
      ...origin, width: start.width, height: start.height, borderRadius: getComputedStyle(card).borderRadius,
    }, {
      x: photo.left - end.left, y: photo.top - end.top,
      width: photo.width, height: photo.height, borderRadius: getComputedStyle(cover).borderRadius,
    }, 0)
    .from(image, { transform: crop.transform, objectPosition: crop.objectPosition }, 0)
    .from(reader.querySelectorAll('.byline, .body p'), {
      opacity: 0, y: 16, duration: .36, stagger: .06, ease: 'power2.out',
    }, .3)
    .from(dialog.querySelector('.close'), { opacity: 0, duration: .22 }, .43);

  function clear() {
    motion.revert();
    moving.remove();
  }
  return { motion, clear };
}

for (const card of document.querySelectorAll<HTMLButtonElement>('.story-card')) {
  const dialog = card.parentElement!.querySelector('dialog')!;
  const reader = dialog.querySelector<HTMLElement>('.reader')!;
  let active: ReturnType<typeof reveal> | undefined;

  function clear() {
    active?.clear();
    active = undefined;
  }

  function finish() {
    clear();
    delete dialog.dataset.closing;
    dialog.close();
  }

  function close(event: Event) {
    event.preventDefault();
    if (!dialog.open || dialog.dataset.closing) return;
    if (reduced.matches) return finish();
    dialog.dataset.closing = 'true';
    if (reader.scrollTop > 0) {
      // Don't jump back to a portrait that's scrolled out of view.
      clear();
      gsap.to(dialog, {
        opacity: 0, y: 16, duration: .32, ease: 'power2.in', clearProps: 'opacity,transform', onComplete: finish,
      });
      return;
    }
    if (!active) {
      // The window may have resized while the visitor was reading.
      active = reveal(card, dialog, reader);
      active.motion.progress(1, true);
    }
    if (!active.motion.time()) return finish();
    active.motion.eventCallback('onReverseComplete', finish).timeScale(1.7).reverse();
  }

  card.addEventListener('click', event => {
    // The HTML command still works without JavaScript.
    event.preventDefault();
    dialog.showModal();
    reader.scrollTop = 0;
    if (reduced.matches) return;
    active = reveal(card, dialog, reader);
    active.motion.eventCallback('onComplete', clear).play();
  });
  dialog.addEventListener('cancel', close);
  dialog.addEventListener('submit', close);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) close(event);
  });
}
