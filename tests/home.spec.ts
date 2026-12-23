import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const languages = [
  ['/', 'zh-Hant'],
  ['/en/', 'en'],
  ['/zh-hans/', 'zh-Hans'],
] as const;

async function checkAccessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map(n => n.target)])).toEqual([]);
}

test('localised metadata, language alternates and preview safeguards', async ({ page, request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const [path, lang] of languages) {
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page).toHaveTitle(/Puising/);
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', /.+/);
    await expect(page.locator('h1')).toHaveText('Go further, one lesson at a time.');
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://edu.puising.net' + path);
    expect(sitemap).toContain('<loc>https://edu.puising.net' + path + '</loc>');
    for (const [target, alternate] of [...languages, ['/', 'x-default']]) {
      await expect(page.locator('link[hreflang="' + alternate + '"]')).toHaveAttribute('href', 'https://edu.puising.net' + target);
    }
    await expect(page.locator('main')).not.toContainText('[');
    await expect(page.locator('.course')).toHaveCount(3);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /campaign.*webp/);
    if (await page.locator('.planner').count()) {
      await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
      await expect(page.locator('.contact a')).toHaveCount(0);
    } else {
      await expect(page.locator('.contact .channel')).toHaveAttribute('href', /^(https:\/\/|tel:|mailto:)/);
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
  const summary = course.locator('summary');
  await summary.focus();
  await page.keyboard.press('Space');
  await expect(course.locator('.course-info')).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(course.locator('.course-info')).toBeVisible();
  await course.locator('a').click();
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
  await page.locator('footer a[hreflang="zh-Hant"]').click();
  await expect(page).toHaveURL('/#enquire');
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

test('WCAG scan of desktop, expanded programme and mobile navigation', async ({ page }) => {
  await page.goto('/');
  await page.locator('.course summary').nth(1).click();
  await checkAccessibility(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/en/');
  await page.locator('.mobile-menu summary').click();
  await checkAccessibility(page);
});

test.describe('touch navigation', () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 360, height: 740 } });

  test('the menu, programme and enquiry links need no hover', async ({ page }) => {
    await page.goto('/zh-hans/');
    const trigger = page.locator('.mobile-menu summary');
    await trigger.tap();
    await page.locator('.drawer a[href="#programmes"]').tap();
    await expect(page.locator('.drawer')).toBeHidden();
    const row = page.locator('.course').nth(1);
    await row.locator('summary').tap();
    await expect(row.locator('.course-info')).toBeVisible();
    await row.locator('a').tap();
    await expect(page.locator('#contact-name')).toBeInViewport();
    await page.getByRole('combobox').tap();
    await page.getByRole('option').last().tap();
    await expect(page.locator('textarea')).toHaveValue(/商科/);
    await page.getByRole('switch').tap();
    await expect(page.getByRole('switch')).toBeChecked();
    await page.locator('.bottom a').last().tap();
    await expect(page.locator('.explore')).toBeInViewport();
  });
});

test('course shortcuts select matching photos, descriptions and editable enquiry drafts', async ({ page }) => {
  await page.goto('/en/');
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async (text: string) => { document.body.dataset.copied = text; }
    } });
  });
  const subjects = ['IB', 'mainland China', 'business'];
  for (const [index, subject] of subjects.entries()) {
    await page.locator('.subjects a').nth(index).click();
    await expect(page.locator('#programme-heading')).toBeInViewport();
    await expect(page.locator('.course[open]')).toHaveCount(1);
    await expect(page.locator('.gallery img').nth(index)).toHaveClass('active');
    const course = page.locator('.course').nth(index);
    await expect(course.locator('.course-info')).toBeVisible();
    await expect(course).toContainText(subject);
    await course.locator('a').click();
    const message = page.locator('.draft textarea');
    await expect(message).toBeInViewport();
    await expect(message).toHaveValue(new RegExp(subject));
    await message.fill('Please tell me about ' + subject);
    await page.getByRole('button', { name: 'Copy message' }).click();
    await expect(page.locator('[role=status]')).toHaveText('Message copied');
    await expect(page.locator('body')).toHaveAttribute('data-copied', 'Please tell me about ' + subject);
    await page.locator('.bottom a').last().click();
  }
  await page.locator('.enquire').click();
  await page.getByRole('combobox').click();
  await page.getByRole('option').nth(1).click();
  await expect(page.locator('.draft textarea')).toHaveValue('Please tell me about mainland China');
  await expect(page.locator('[role=status]')).toBeEmpty();
  await page.locator('.planner summary').click();
  await expect(page.locator('.draft')).toBeHidden();
  expect(errors).toEqual([]);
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
  await expect(message).toHaveValue(/business/);
  await trigger.click();
  await expect(page.getByRole('option', { selected: true })).toContainText('Business');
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
  await expect(page.locator('.bottom [aria-current]')).toHaveCSS('text-decoration-line', 'none');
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
  await course.locator('summary').click();
  await course.locator('a').click();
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
  const course = page.locator('.course').nth(2);
  const summary = course.locator('summary');
  await summary.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('Enter');
  await expect(course.locator('.course-info')).toBeVisible();
  await expect(page.locator('.course[open]')).toHaveCount(1);
  await expect(course.locator('.course-body')).not.toHaveAttribute('inert');
  await summary.click();
  await expect(course.locator('.course-info')).toBeHidden();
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
