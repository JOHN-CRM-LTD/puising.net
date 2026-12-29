import { expect, test, type Page } from './site';
import AxeBuilder from '@axe-core/playwright';

const languages = [
  ['/', 'zh-Hant', '來港升學，從這裡開始。'],
  ['/en/', 'en', 'Study in Hong Kong.'],
  ['/zh-hans/', 'zh-Hans', '赴港升学，从这里开始。'],
] as const;

async function checkAccessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map(n => n.target)])).toEqual([]);
}

test('localised metadata, language alternates and preview safeguards', async ({ page, request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const [path, lang, headline] of languages) {
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('footer a[hreflang]')).toHaveCount(0);
    await expect(page).toHaveTitle(/Puising/);
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', /.+/);
    const hero = page.locator('h1:lang(' + lang + ')');
    await expect(hero).toHaveText(headline);
    await expect(hero).toHaveAccessibleName(headline);
    if (lang !== 'en') {
      const face = lang === 'zh-Hant' ? /Noto Serif TC/ : /Noto Serif SC/;
      const question = page.locator('#programme-heading');
      await expect(hero).toHaveCSS('font-family', face);
      await expect(question).toHaveCSS('font-family', face);
      await expect(question.locator('span')).toHaveCSS('font-weight',
        await question.evaluate(el => getComputedStyle(el).fontWeight));
    }
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://edu.puising.net' + path);
    expect(sitemap).toContain('<loc>https://edu.puising.net' + path + '</loc>');
    for (const [target, alternate] of [...languages, ['/', 'x-default']]) {
      await expect(page.locator('link[hreflang="' + alternate + '"]')).toHaveAttribute('href', 'https://edu.puising.net' + target);
    }
    await expect(page.locator('main')).not.toContainText('[');
    await expect(page.locator('.course')).toHaveCount(3);
    await expect(page.locator('.course img')).toHaveCount(3);
    await expect(page.locator('.subjects a')).toHaveCount(3);
    await expect(page.locator('.highlights li')).toHaveCount(3);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /campaign.*webp/);
    if (await page.locator('.planner').count()) {
      await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
      await expect(page.locator('.contact a')).toHaveCount(0);
    } else {
      await expect(page.locator('.contact .channel')).toHaveAttribute('href', /^(https:\/\/|tel:|mailto:)/);
    }
  }
});

test('header and footer keep the academy emblem left of 培升 in both themes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/en/#enquire');
  await page.evaluate(() => document.fonts.ready);
  const footer = page.locator('footer .brand');
  await expect(footer).toHaveText('培升 Puising');
  await expect(footer).toHaveCSS('font-family', /Manrope/);
  for (const brand of [page.locator('header .brand'), footer]) {
    const name = brand.locator('span');
    await expect(name).toHaveCSS('font-family', /Noto Sans HK/);
    const emblem = brand.locator('svg');
    await expect(emblem).toHaveCSS('fill', 'rgb(0, 0, 0)');
    expect(await emblem.evaluate(el => el.getBoundingClientRect().right))
      .toBeLessThan(await name.evaluate(el => el.getBoundingClientRect().left));
  }
  await page.getByRole('switch').click();
  await expect(page.locator('header .brand svg')).toHaveCSS('fill', 'rgb(255, 255, 255)');
  await expect(footer.locator('svg')).toHaveCSS('fill', 'rgb(255, 255, 255)');
  await footer.click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('each language loads Puising WebChat once and leaves its corner clear', async ({ page }) => {
  for (const [path] of languages) {
    await page.goto(path);
    const chat = page.locator('script[data-site-key]');
    await expect(chat).toHaveCount(1);
    await expect(chat).toHaveAttribute('src', 'https://app.johncrm.com/widget/chat.js');
    await expect(chat).toHaveAttribute('data-site-key', 'wc_2a2b769be66c3e863b6ffbc8');
    await expect(chat).toHaveAttribute('async');
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 820 });
      const top = page.locator('.bottom a').last();
      const right = await top.evaluate(el => el.getBoundingClientRect().right);
      // The fixed 56px button sits 16px from the mobile edge and 28px on desktop.
      expect(width - right).toBeGreaterThanOrEqual(width <= 640 ? 72 : 84);
    }
  }
});

test('desktop keyboard navigation, programme details, enquiries and back to top', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.locator('.subjects a').first()).toBeFocused();
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
  await expect(page.locator('.explore')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#programmes$/);
  const course = page.locator('.course').first();
  await course.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/admissions/');
  await page.locator('.routes button').nth(2).press('Space');
  await expect(page.locator('#route-2')).toBeVisible();
  await page.locator('#route-2 .pill').press('Enter');
  await expect(page.locator('textarea')).toHaveValue(/碩士/);
  await expect(page.locator('.contact')).toBeInViewport();
  await page.locator('.bottom a').last().click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('menus dismiss with Escape and preserve the reading section across languages', async ({ page }) => {
  await page.goto('/');
  await page.locator('.desktop-nav a[href="#about"]').click();
  await expect(page.locator('#about-heading')).toBeInViewport();
  const picker = page.locator('.language-picker summary');
  await picker.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  await expect(picker).toBeFocused();
  await expect(page.locator('.language-picker .languages')).toBeHidden();
  await picker.click();
  await page.locator('.language-picker a[hreflang="en"]').click();
  await expect(page).toHaveURL(/\/en\/#about$/);
  await expect(page.locator('#about-heading')).toBeInViewport();
  await page.setViewportSize({ width: 375, height: 800 });
  const hamburger = page.locator('.mobile-menu summary');
  await hamburger.click();
  await expect(page.locator('.drawer')).toBeVisible();
  await page.locator('.drawer a[href="#programmes"]').click();
  await expect(page.locator('.drawer')).toBeHidden();
  await expect(page.locator('#programme-heading')).toBeInViewport();
  await hamburger.click();
  await page.locator('.drawer a[hreflang="zh-Hans"]').click();
  await expect(page).toHaveURL(/\/zh-hans\/#programmes$/);
  await page.locator('.enquire').click();
  await expect(page.locator('#contact-name')).toBeInViewport();
  await hamburger.click();
  await page.locator('.drawer a[hreflang="zh-Hant"]').click();
  await expect(page).toHaveURL('/#enquire');
});

test('changing language lands directly on the current section with motion enabled', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // Checking only the final position would also pass after a long animated scroll.
  await page.addInitScript(() => {
    window.addEventListener('scroll', () => {
      const target = document.getElementById(location.hash.slice(1));
      document.documentElement.dataset.firstScrollOnTarget = String(
        !!target && target.getBoundingClientRect().top < innerHeight
      );
    }, { once: true });
  });
  for (const [width, menu, section, language, path] of [
    [1440, '.language-picker', 'faq', 'zh-Hans', '/zh-hans/'],
    [390, '.mobile-menu', 'enquire', 'zh-Hant', '/'],
  ] as const) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/en/#top');
    await page.evaluate(() => document.fonts.ready);
    await page.locator('#' + section).evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    await page.locator(menu + ' summary').click();
    await page.locator(menu + ' a[hreflang="' + language + '"]').click();
    await expect(page).toHaveURL(path + '#' + section);
    await expect(page.locator('#' + section)).toBeInViewport();
    await expect(page.locator('html')).toHaveAttribute('data-first-scroll-on-target', 'true');
    await page.locator('.masthead .brand').click();
    await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth');
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  }
});

test('no overflow or missing artwork across breakpoints and languages', async ({ page }) => {
  const failures: string[] = [];
  page.on('pageerror', e => failures.push(e.message));
  page.on('response', r => { if (r.status() >= 400) failures.push(r.url()); });
  for (const [path] of languages) {
    await page.goto(path);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images, image => {
        image.loading = 'eager';
        return image.decode();
      }));
    });
    for (const width of [320, 351, 390, 421, 760, 768, 901, 1024, 1051, 1440, 1920]) {
      await page.setViewportSize({ width, height: 820 });
      const layout = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        title: document.querySelector('h1')!.getBoundingClientRect().right,
        action: document.querySelector('.enquire')!.getBoundingClientRect().height,
        headerWidth: document.querySelector('.masthead-inner')!.scrollWidth,
        headerSpace: document.querySelector('.masthead-inner')!.clientWidth,
      }));
      expect(layout.width, path + ' @' + width).toBe(width);
      expect(layout.title).toBeLessThan(width);
      expect(layout.action).toBeGreaterThanOrEqual(44);
      expect(layout.headerWidth, path + ' header @' + width).toBeLessThanOrEqual(layout.headerSpace + 10);
    }
  }
  expect(failures).toEqual([]);
});

test('WCAG scan of programme cards, expanded FAQ and mobile navigation', async ({ page }) => {
  await page.goto('/');
  await page.locator('.question summary').nth(1).click();
  await checkAccessibility(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/en/');
  await page.locator('.mobile-menu summary').click();
  await checkAccessibility(page);
});

test.describe('touch navigation', () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 360, height: 740 } });

  test('tappable controls have no rectangular browser highlight', async ({ page }) => {
    await page.goto('/');
    const colours = await page.locator('a, button, summary, [role="option"]').evaluateAll(controls =>
      controls.map(control => getComputedStyle(control).getPropertyValue('-webkit-tap-highlight-color'))
    );
    expect([...new Set(colours)]).toEqual(['rgba(0, 0, 0, 0)']);
  });

  test('the menu, programme and enquiry links need no hover', async ({ page }) => {
    await page.goto('/zh-hans/');
    const trigger = page.locator('.mobile-menu summary');
    await trigger.tap();
    await page.locator('.drawer a[href="#programmes"]').tap();
    await expect(page.locator('.drawer')).toBeHidden();
    await page.locator('.course').nth(2).tap();
    await expect(page).toHaveURL('/zh-hans/ai-education/');
    await page.locator('#guide article .pill').first().tap();
    await expect(page.locator('#contact-name')).toBeInViewport();
    await page.getByRole('combobox').tap();
    await page.getByRole('option').last().tap();
    await expect(page.locator('textarea')).toHaveValue(/企业 AI/);
    await page.getByRole('switch').tap();
    await expect(page.getByRole('switch')).toBeChecked();
    await page.locator('.bottom a').last().tap();
    await expect(page.locator('.programme-hero h1')).toBeInViewport();
  });
});

test('homepage enquiries preserve independent, editable drafts for all three programmes', async ({ page }) => {
  await page.goto('/en/');
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async (text: string) => { document.body.dataset.copied = text; }
    } });
  });
  const subjects = ['Hong Kong', 'IB', 'AI'];
  await page.locator('.enquire').click();
  for (const [index, subject] of subjects.entries()) {
    await page.getByRole('combobox').click();
    await page.getByRole('option').nth(index).click();
    const message = page.locator('.draft textarea');
    await expect(message).toBeInViewport();
    await expect(message).toHaveValue(new RegExp(subject));
    await message.fill('Please tell me about ' + subject);
    await page.getByRole('button', { name: 'Copy message' }).click();
    await expect(page.locator('[role=status]')).toHaveText('Message copied');
    await expect(page.locator('body')).toHaveAttribute('data-copied', 'Please tell me about ' + subject);
  }
  await page.getByRole('combobox').click();
  await page.getByRole('option').nth(1).click();
  await expect(page.locator('.draft textarea')).toHaveValue('Please tell me about IB');
  await expect(page.locator('[role=status]')).toBeEmpty();
  await page.locator('.planner summary').click();
  await expect(page.locator('.draft')).toBeHidden();
  expect(errors).toEqual([]);
});

test('programme cards, hero shortcuts and photos agree across languages', async ({ page }) => {
  for (const [path] of languages) {
    await page.goto(path + '#programmes');
    for (const [index, slug, photo] of [
      [0, 'admissions', 'admissions'],
      [1, 'tutoring', 'tutorial'],
      [2, 'ai-education', 'ai-classroom'],
    ] as const) {
      const card = page.locator('.course').nth(index);
      await expect(card).toHaveAttribute('href', path + slug + '/');
      await expect(card.locator('img')).toHaveAttribute('src', new RegExp(photo));
      await expect(page.locator('.subjects a').nth(index)).toHaveAttribute('href', path + slug + '/');
    }
  }
});

test('FAQ, draft and clipboard fallback work without external requests', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1150 });
  await page.goto('/en/');
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.locator('.desktop-nav a[href="#faq"]').click();
  await expect(page.locator('.desktop-nav a[href="#faq"]')).toHaveAttribute('aria-current', 'location');
  const q = page.locator('.question').nth(1);
  await q.locator('summary').click();
  await expect(q.locator('p')).toContainText('mainland China');
  await page.locator('.enquire').click();
  await page.getByRole('button', { name: 'Copy message' }).click();
  await expect(page.locator('.draft textarea')).toBeFocused();
  await expect(page.locator('[role=status]')).toContainText('Select the text');
  await checkAccessibility(page);
});

test('programme choices support keyboard, cancellation and a growing borderless message', async ({ page }) => {
  await page.goto('/en/#enquire');
  const trigger = page.getByRole('combobox');
  const message = page.locator('textarea');
  await expect(trigger).toHaveCSS('border-top-width', '0px');
  await expect(message).toHaveCSS('resize', 'none');
  await expect(message).toHaveCSS('border-top-width', '0px');
  const initial = (await message.boundingBox())!.height;
  const text = 'My question about tuition.\n'.repeat(8);
  await message.fill(text);
  await expect.poll(async () => (await message.boundingBox())!.height).toBeGreaterThan(initial);
  await trigger.press('Enter');
  await trigger.press('ArrowDown');
  await expect(trigger).toHaveAttribute('aria-activedescendant', 'programme-option-1');
  await trigger.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(message).toHaveValue(text);
  await trigger.press('End');
  await trigger.press('Enter');
  await expect(message).toHaveValue(/AI/);
  await trigger.click();
  await expect(page.getByRole('option', { selected: true })).toContainText('AI education');
  await page.locator('.draft h3').click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await trigger.press('Home');
  await trigger.press('Space');
  await expect(message).toHaveValue(text);
});

test('night mode persists across languages, with accessible menus and no underlines', async ({ page }) => {
  await page.goto('/en/');
  const toggle = page.getByRole('switch');
  await expect(toggle).not.toBeChecked();
  await toggle.press('Space');
  await expect(toggle).toBeChecked();
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
  await page.locator('.enquire').click();
  await expect(page.locator('.bottom')).toHaveCSS('border-top-width', '0px');
  await page.getByRole('combobox').click();
  await checkAccessibility(page);
  await page.locator('.language-picker summary').click();
  await expect(page.locator('.language-picker [aria-current]')).toHaveCSS('text-decoration-line', 'none');
  await page.locator('.language-picker a[hreflang="zh-Hans"]').click();
  await expect(page).toHaveURL('/zh-hans/#enquire');
  await expect(toggle).toBeChecked();
  await toggle.click();
  await page.reload();
  await expect(toggle).not.toBeChecked();
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
});

test('animated switch works without storage and keeps the current draft', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked'); } });
  });
  await page.goto('/en/#enquire');
  const toggle = page.getByRole('switch');
  await page.locator('textarea').fill('Existing message');
  await toggle.click();
  await expect(toggle).toBeChecked();
  await expect(page.locator('textarea')).toHaveValue('Existing message');
  await expect.poll(() => page.locator('.thumb').evaluate(el => el.getBoundingClientRect().left >
    el.parentElement!.getBoundingClientRect().left + 15)).toBe(true);
  await toggle.click();
  await expect(toggle).not.toBeChecked();
});

test('university logos carry their own lettering and have localised accessible names', async ({ page }) => {
  const ticker = page.locator('.ticker');
  const entries = ticker.getByRole('listitem');
  const marks = ticker.getByRole('img');
  for (const [path, hkust, cityu] of [
    ['/en/', 'The Hong Kong University of Science and Technology', 'City University of Hong Kong'],
    ['/zh-hans/', '香港科技大学', '香港城市大学'],
    ['/', '香港科技大學', '香港城市大學'],
  ]) {
    await page.goto(path);
    await expect(entries).toHaveCount(8);
    await expect(marks).toHaveCount(8);
    await expect(ticker).toHaveText('');
    await expect(entries.locator('.hkust')).toHaveAccessibleName(hkust);
    await expect(entries.locator('.cityu')).toHaveAccessibleName(cityu);
    const names = await marks.evaluateAll(els => els.map(el => el.getAttribute('aria-label')?.trim()));
    expect(new Set(names.filter(Boolean)).size).toBe(8);
  }

  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const logos = await marks.evaluateAll(els => els.map(el => {
      const { width, height } = (el as SVGSVGElement).getBBox();
      return {
        symbol: el.querySelector('use')?.getAttribute('href'),
        colour: getComputedStyle(el).fill,
        ratio: width / height,
      };
    }));
    expect(new Set(logos.map(logo => logo.symbol)).size).toBe(8);
    expect(new Set(logos.map(logo => logo.colour)).size).toBe(1);
    for (const { symbol, ratio } of logos) {
      if (symbol?.endsWith('#cityu')) {
        expect(ratio).toBeCloseTo(1.67, 1);
      } else {
        expect(ratio).toBeGreaterThan(2.5);
      }
    }
    const hero = (await page.locator('.hero').boundingBox())!;
    const row = (await ticker.locator('.track').boundingBox())!;
    const label = (await page.locator('#programmes .index-rule').boundingBox())!;
    expect(row.y - (hero.y + hero.height)).toBeCloseTo(label.y - (row.y + row.height), 0);
  }

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(entries).toHaveCount(8);
  const start = (await entries.first().boundingBox())!.x;
  await expect.poll(async () => (await entries.first().boundingBox())!.x).toBeLessThan(start - 1);
});

test('reduced motion skips the opening, moving strip and scroll effects', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.sky img')).toBeVisible();
  await expect(page.locator('.opening')).toBeHidden();
  await expect(page.locator('.track')).toHaveCSS('animation-name', 'none');
  await page.locator('.enquire').click();
  await expect(page.locator('.contact')).toBeInViewport();
  await expect(page.locator('.principles li').first()).toHaveCSS('transform', 'none');
});

test('navigation and disclosures work without JavaScript', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.sky img')).toBeVisible();
  await page.locator('.explore').click();
  const course = page.locator('.course').nth(1);
  await course.click();
  await expect(page).toHaveURL('/tutoring/');
  await page.locator('.question summary').first().click();
  await expect(page.locator('.question p').first()).toBeVisible();
  await page.locator('.enquire').click();
  await expect(page.locator('.contact')).toBeInViewport();
  await page.locator('.planner summary').click();
  await expect(page.locator('textarea')).toBeVisible();
  await page.close();
});

test('the opening plays once and animated disclosures settle after rapid input', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/en/');
  await expect(page.locator('.opening')).toBeVisible();
  await expect(page.locator('.opening')).toBeHidden();
  await page.reload();
  await expect(page.locator('.opening')).toBeHidden();
  await page.locator('.explore').click();
  await expect(page.locator('#programme-heading')).toBeInViewport();
  const course = page.locator('.question').nth(2);
  const summary = course.locator('summary');
  await summary.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('Enter');
  await expect(course.locator('p')).toBeVisible();
  await expect(page.locator('.question[open]')).toHaveCount(1);
  await expect(course.locator('.course-body')).not.toHaveAttribute('inert');
  await summary.click();
  await expect(course.locator('p')).toBeHidden();
  await page.locator('.enquire').click();
  await expect(page.locator('#contact-name')).toBeInViewport();
});

test('opening is absent for deep links and blocked storage', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/en/#programmes');
  await expect(page.locator('.opening')).toBeHidden();
  await page.addInitScript(() => {
    Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('Blocked'); } });
  });
  await page.goto('/');
  await expect(page.locator('.opening')).toBeHidden();
  await expect(page.locator('.explore')).toBeInViewport();
});
