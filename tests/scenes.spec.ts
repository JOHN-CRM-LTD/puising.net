import { expect, test } from './site';

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`About and Teaching keep their text colours as the background fades at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/zh-hans/#about');
    await page.evaluate(() => document.fonts.ready);
    const main = page.locator('main');
    const portrait = page.locator('.portrait');
    const opacity = () => portrait.evaluate(el => Number(getComputedStyle(el).opacity));
    const colour = () => main.evaluate(el => getComputedStyle(el).backgroundColor);
    const scrollToSection = (id: string) =>
      page.locator(id).evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
    const scrollPartway = (id: string, fraction: number) =>
      page.locator(id).evaluate((el, fraction) => {
        const height = innerHeight - document.querySelector('header')!.offsetHeight;
        const target = innerHeight - height * fraction;
        scrollBy({ top: el.getBoundingClientRect().top - target, behavior: 'instant' });
      }, fraction);
    const expectTextColours = async () => {
      for (const selector of ['#about .label', '#about-heading', '#about p']) {
        await expect(page.locator(selector)).toHaveCSS('color', 'rgb(255, 255, 255)');
      }
      await expect(page.locator('#teaching-heading')).toHaveCSS('color', 'rgb(16, 43, 67)');
    };

    await expect(page.locator('#about-heading')).toBeInViewport();
    await expect(page.locator('#about')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(portrait).toHaveCSS('opacity', '1');
    expect((await page.locator('.about-frame').boundingBox())!.height).toBeGreaterThanOrEqual(
      viewport.height - (await page.locator('header').boundingBox())!.height - 1,
    );
    const aboutBlue = await colour();
    await expectTextColours();

    // Scroll back to where About starts to appear below Programmes.
    await scrollPartway('#about', .4);
    await expect.poll(opacity).toBeLessThan(.1);
    expect(await colour()).not.toBe(aboutBlue);
    await expectTextColours();

    // A short scroll should hold the whole composition, including the text.
    await scrollToSection('#about');
    await expect(portrait).toHaveCSS('opacity', '1');
    const story = page.locator('#about .story');
    const initialY = (await story.boundingBox())!.y;
    await page.evaluate(() => scrollBy({ top: innerHeight * .18, behavior: 'instant' }));
    expect(Math.abs((await story.boundingBox())!.y - initialY)).toBeLessThan(2);
    await expect(portrait).toHaveCSS('opacity', '1');
    expect(await colour()).toBe(aboutBlue);

    // Put the join halfway down the screen and wait for an intermediate frame.
    await scrollPartway('#approach', .5);
    await expect.poll(opacity).toBeLessThan(.6);
    expect(await opacity()).toBeGreaterThan(.5);
    const blend = await colour();
    expect(blend).not.toBe(aboutBlue);
    await expectTextColours();
    await expect(page.locator('#approach')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

    await scrollToSection('#approach');
    await expect(portrait).toHaveCSS('opacity', '0');
    const teachingBlue = await colour();
    expect(teachingBlue).not.toBe(blend);
    await expectTextColours();
    await expect(page.locator('#faq')).toHaveCSS('background-color', 'rgb(255, 255, 255)');

    await scrollToSection('#about');
    await expect(portrait).toHaveCSS('opacity', '1');
    await expect.poll(colour).toBe(aboutBlue);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('.about-frame')).toHaveCSS('position', 'relative');
    await expect(page.locator('#about')).toHaveCSS('background-color', 'rgb(56, 111, 159)');
    await expect(page.locator('#approach')).toHaveCSS('background-color', 'rgb(201, 227, 247)');
    await expect(portrait).toHaveCSS('opacity', '1');
    await expectTextColours();
  });
}
