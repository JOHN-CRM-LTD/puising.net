import { expect, test } from './site';
import AxeBuilder from '@axe-core/playwright';

test('Success Stories follows the selected language and opens each matching story by keyboard', async ({ page }) => {
  await page.goto('/en/');
  const link = page.locator('.desktop-nav a[href="#stories"]');
  await expect(link).toContainText('Success Stories');
  await link.click();
  await expect(link).toHaveAttribute('aria-current', 'location');

  for (const [lang, path, example] of [
    ['en', '/en/', 'fictional'],
    ['zh-Hant', '/', '虛構'],
    ['zh-Hans', '/zh-hans/', '虚构'],
  ]) {
    if (lang !== 'en') {
      await page.locator('.language-picker summary').click();
      await page.locator('.language-picker a[hreflang="' + lang + '"]').click();
    }
    await expect(page).toHaveURL(path + '#stories');
    await expect(page.locator('#stories-heading')).toBeInViewport();
    await expect(page.locator('.stories-header p')).toContainText(example);
    const cards = page.locator('.story-card');
    await expect(cards).toHaveCount(4);
    for (const card of await cards.all()) {
      const student = await card.locator('.student').innerText();
      await card.press('Enter');
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('heading')).toHaveText(student);
      await expect(dialog.locator('.body p')).toHaveCount(2);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(card).toBeFocused();
    }
  }
});

test('story motion blurs the page, keeps hover still and cleans up on dismissal', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/en/#stories');
  const card = page.locator('.story-card').last();
  await card.hover();
  await expect(card).toHaveCSS('translate', 'none');
  await expect(card.locator('.arrow')).toHaveCSS('animation-name', 'none');
  await card.click();
  const dialog = page.getByRole('dialog');
  const reader = dialog.locator('.reader');
  await expect(reader).not.toHaveCSS('transform', 'none');
  await expect(reader).toHaveCSS('transform', 'none');
  await expect(dialog.locator('.cover')).toHaveCount(1);
  await expect(dialog.locator('.cover')).toBeVisible();
  await expect.poll(() => dialog.evaluate(el => getComputedStyle(el, '::backdrop').backdropFilter))
    .toContain('blur(16px)');
  await expect(dialog.getByRole('heading')).toHaveCSS('font-family',
    await page.locator('#programme-heading').evaluate(el => getComputedStyle(el).fontFamily));
  await page.mouse.click(10, 10);
  await expect(dialog).toBeHidden();
  // Escape can interrupt an opening, and the same story should reopen cleanly.
  await card.press('Enter');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await card.press('Enter');
  await expect(dialog.locator('.body')).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('#stories dialog > .cover')).toHaveCount(0);
});

test.describe('mobile stories', () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 640 } });

  test('the menu, full story and close control work by touch in night mode', async ({ page }) => {
    await page.goto('/en/');
    await page.getByRole('switch').tap();
    await page.locator('.mobile-menu summary').tap();
    await page.locator('.drawer a[href="#stories"]').tap();
    await expect(page.locator('#stories-heading')).toBeInViewport();
    await page.locator('.story-card').first().tap();
    const dialog = page.getByRole('dialog', { name: 'Chan · HKU' });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('.reader')).toHaveCSS('transform', 'none');
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeInViewport();
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    const { violations } = await new AxeBuilder({ page }).include('#stories dialog[open]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map(v => v.id)).toEqual([]);
    await dialog.getByRole('button', { name: 'Close' }).tap();
    await expect(dialog).toBeHidden();
    await expect(page.locator('.story-card').first()).toBeInViewport();
  });
});
