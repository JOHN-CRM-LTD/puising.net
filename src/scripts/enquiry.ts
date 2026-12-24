const planner = document.querySelector<HTMLDetailsElement>('.planner');
const liveTopic = document.querySelector<HTMLSelectElement>('.live-topic');
const enquiryLinks = document.querySelectorAll<HTMLAnchorElement>('a[href="#enquire"]');
const initialTopic = Number(document.querySelector<HTMLElement>('.masthead .enquire')?.dataset.enquiry ?? 0);

// Leave the configured contact URL untouched. The visitor decides what to share.
if (liveTopic) {
  const suggestion = document.querySelector<HTMLElement>('.live-contact p')!;
  const refresh = () => { suggestion.textContent = liveTopic.value; };
  liveTopic.selectedIndex = initialTopic;
  liveTopic.addEventListener('change', refresh);
  refresh();
  for (const link of enquiryLinks) {
    link.addEventListener('click', () => {
      if (link.dataset.enquiry !== undefined) liveTopic.selectedIndex = Number(link.dataset.enquiry);
      refresh();
    });
  }
}

if (planner) {
  const picker = planner.querySelector<HTMLElement>('.picker')!;
  const trigger = picker.querySelector('button')!;
  const name = trigger.querySelector('span')!;
  const list = picker.querySelector('ul')!;
  const options = Array.from(list.querySelectorAll('li'));
  const message = planner.querySelector('textarea')!;
  const status = planner.querySelector<HTMLElement>('[role="status"]')!;
  const drafts = options.map(option => option.dataset.message!);
  let selected = 0;
  let active = 0;

  // Older engines need a fallback for CSS field-sizing: content.
  const autoSize = CSS.supports('field-sizing', 'content');
  function fitMessage() {
    if (autoSize || !planner!.open) return;
    message.style.height = 'auto';
    message.style.height = message.scrollHeight + 'px';
  }
  if (!autoSize) {
    planner.addEventListener('toggle', fitMessage);
    window.addEventListener('resize', fitMessage);
  }

  // Keep keyboard exploration separate from the committed draft until selection.
  function highlight(index: number) {
    active = Math.max(0, Math.min(index, options.length - 1));
    options.forEach((option, i) => option.classList.toggle('active', i === active));
    trigger.setAttribute('aria-activedescendant', options[active].id);
    options[active].scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }

  function openList(keyboard: boolean) {
    const rect = trigger.getBoundingClientRect();
    const above = rect.top - document.querySelector('header')!.offsetHeight - 16;
    const below = innerHeight - rect.bottom - 16;
    list.hidden = false;
    list.style.maxHeight = '';
    const upwards = below < list.scrollHeight && above > below;
    list.classList.toggle('above', upwards);
    list.style.maxHeight = Math.max(100, upwards ? above : below) + 'px';
    trigger.setAttribute('aria-expanded', 'true');
    active = selected;
    if (keyboard) highlight(active);
  }

  function closeList() {
    list.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.removeAttribute('aria-activedescendant');
    options.forEach(option => option.classList.remove('active'));
  }

  function choose(index: number) {
    selected = index;
    options.forEach((option, i) => option.setAttribute('aria-selected', String(i === selected)));
    name.textContent = options[selected].querySelector('span')!.textContent;
    message.value = drafts[selected];
    fitMessage();
    status.textContent = '';
    closeList();
  }

  trigger.addEventListener('click', event => {
    trigger.focus({ preventScroll: true });
    if (list.hidden) openList(event.detail === 0);
    else closeList();
  });
  trigger.addEventListener('keydown', event => {
    if (event.key === 'Tab') {
      closeList();
      return;
    }
    if (event.key === 'Escape' && !list.hidden) {
      event.preventDefault();
      closeList();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (list.hidden) openList(true);
      else choose(active);
      return;
    }
    const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    if (list.hidden) openList(true);
    if (event.key === 'Home') highlight(0);
    else if (event.key === 'End') highlight(options.length - 1);
    else highlight(active + (event.key === 'ArrowDown' ? 1 : -1));
  });
  options.forEach((option, index) => {
    option.addEventListener('click', () => {
      choose(index);
      trigger.focus({ preventScroll: true });
    });
  });
  function dismiss(event: Event) {
    if (!list.hidden && !picker.contains(event.target as Node)) closeList();
  }
  document.addEventListener('pointerdown', dismiss);
  document.addEventListener('focusin', dismiss);
  planner.addEventListener('toggle', closeList);

  message.addEventListener('input', () => {
    drafts[selected] = message.value;
    fitMessage();
    status.textContent = '';
  });
  planner.querySelector('.actions button')!.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(message.value);
      status.textContent = status.dataset.success!;
    } catch {
      message.focus();
      message.select();
      status.textContent = status.dataset.manual!;
    }
  });
  if (initialTopic) choose(initialTopic);
  if (location.hash === '#enquire') planner.open = true;
  for (const link of enquiryLinks) {
    link.addEventListener('click', () => {
      planner.open = true;
      if (link.dataset.enquiry) choose(Number(link.dataset.enquiry));
    });
  }
}
