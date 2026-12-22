import { expect, test } from '@playwright/test';

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`About fills the screen and shares a reversible colour change with Teaching at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/zh-hans/#about');
    await page.evaluate(() => document.fonts.ready);
    const main = page.locator('main');
    const portrait = page.locator('.portrait');
    const colour = () => main.evaluate(el => getComputedStyle(el).backgroundColor);
    const scrollToSection = (id: string, block: ScrollLogicalPosition) =>
      page.locator(id).evaluate((el, block) => el.scrollIntoView({ block, behavior: 'instant' }), block);

    await expect(page.locator('#about-heading')).toBeInViewport();
    await expect(page.locator('#about')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(portrait).toHaveCSS('opacity', '1');
    expect((await page.locator('#about').boundingBox())!.height).toBeGreaterThanOrEqual(
      viewport.height - (await page.locator('header').boundingBox())!.height - 1,
    );
    const blue = await colour();

    // Put the join halfway down the screen and wait for an intermediate frame.
    await page.locator('#approach').evaluate(el => {
      const halfway = (innerHeight + document.querySelector('header')!.offsetHeight) / 2;
      scrollBy({ top: el.getBoundingClientRect().top - halfway, behavior: 'instant' });
    });
    await expect.poll(() => portrait.evaluate(el => Number(getComputedStyle(el).opacity))).toBeLessThan(.6);
    const blend = await colour();
    expect(blend).not.toBe(blue);
    await expect(page.locator('#approach')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

    await scrollToSection('#approach', 'start');
    await expect(portrait).toHaveCSS('opacity', '0');
    const green = await colour();
    expect(green).not.toBe(blend);
    await expect(page.locator('#faq')).toHaveCSS('background-color', 'rgb(255, 255, 255)');

    await scrollToSection('#about', 'start');
    await expect(portrait).toHaveCSS('opacity', '1');
    await expect.poll(colour).toBe(blue);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('#approach')).toHaveCSS('background-color', 'rgb(16, 46, 37)');
    await expect(portrait).toHaveCSS('opacity', '1');
  });
}
