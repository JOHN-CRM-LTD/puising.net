import { expect, test } from '@playwright/test';

test('page scrollbar fades when idle and supports dragging from the right edge', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/en/#top');
  const track = page.locator('.page-scrollbar');
  const thumb = page.locator('.scroll-thumb');
  await expect(track).toHaveCSS('opacity', '0');
  await expect(track).toHaveCSS('transition-property', 'opacity');
  const start = (await thumb.boundingBox())!;
  await page.mouse.wheel(0, 400);
  await expect(track).not.toHaveCSS('opacity', '0');
  await expect.poll(async () => (await thumb.boundingBox())!.y).toBeGreaterThan(start.y);
  await expect(track).toHaveCSS('opacity', '0');

  await thumb.hover();
  await expect(track).toHaveCSS('opacity', '1');
  await page.mouse.down();
  await page.mouse.move(300, page.viewportSize()!.height - 1, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('.bottom')).toBeInViewport();
  await expect(track).toHaveCSS('opacity', '0');
});

test.describe('touch scrolling', () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });

  test('the thumb leaves taps alone and resizes when the enquiry expands', async ({ page }) => {
    await page.goto('/');
    const track = page.locator('.page-scrollbar');
    const thumb = page.locator('.scroll-thumb');
    await expect(track).toHaveCSS('pointer-events', 'none');
    await expect(track).toHaveCSS('transition-duration', '0s');
    const start = (await thumb.boundingBox())!;
    await page.locator('.enquire').tap();
    await expect(page.locator('textarea')).toBeInViewport();
    await expect.poll(async () => (await thumb.boundingBox())!.height).toBeLessThan(start.height);
  });
});
