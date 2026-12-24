import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './site';

const locales = [['/', 'zh-Hant'], ['/en/', 'en'], ['/zh-hans/', 'zh-Hans']] as const;
const courses = ['admissions', 'tutoring', 'ai-education'] as const;
const origin = 'https://edu.puising.net';

for (const slug of courses) {
  test(slug + ' has working translations, images, sources and responsive cards', async ({ page, request }) => {
    const sitemap = await (await request.get('/sitemap.xml')).text();
    expect(sitemap.match(/<loc>/g)).toHaveLength(12);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => { if (response.status() >= 400) errors.push(response.url()); });
    for (const [root, lang] of locales) {
      const path = root + slug + '/';
      await page.goto(path);
      expect(sitemap).toContain('<loc>' + origin + path + '</loc>');
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', origin + path);
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', origin + path);
      await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
      await expect(page.locator('script[data-site-key]')).toHaveCount(1);
      await expect(page.locator('.desktop-nav [aria-current=page]')).toHaveAttribute('href', path);
      await expect(page.locator('.return')).toHaveAttribute('href', root + '#programmes');
      await expect(page.locator('body')).not.toContainText(/MBA|overseas admissions|海外升[學学]|成人商[科業业]/i);
      for (const [target, alternate] of [...locales, ['/', 'x-default']]) {
        await expect(page.locator('link[hreflang="' + alternate + '"]')).toHaveAttribute('href', origin + target + slug + '/');
      }
      await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(252, 250, 247)');
      const first = page.locator('.tile').first();
      await expect(first).toHaveCSS('background-color', 'rgb(255, 255, 255)');
      await expect(first).not.toHaveCSS('border-radius', '0px');
      const sources = await page.locator('a.source').evaluateAll(links => links.map(a => new URL(a.getAttribute('href')!).hostname));
      if (slug === 'admissions') {
        expect(sources).toEqual(['www.ugc.edu.hk']);
        await expect(page.locator('#universities').getByRole('img')).toHaveCount(8);
      } else if (slug === 'tutoring') {
        expect(sources).toEqual(['www.ibo.org', 'www.cambridgeinternational.org']);
        await expect(page.locator('.legend')).toContainText(/42.*3/);
        await expect(page.locator('.papers span')).toHaveCount(3);
        await expect(page.locator('#lesson')).toContainText('2x² = 32');
        await expect(page.locator('#lesson')).toContainText('−7');
      } else {
        expect(sources).toEqual(['dotai.hk', 'www.science.org', 'academic.oup.com', 'www.science.org']);
        await expect(page.locator('.metric')).toHaveText(['20+', '40%', '15%']);
        await expect(page.locator('.evidence p')).toHaveText([/200/, /453/, /5,172/]);
        await expect(page.locator('.bar strong')).toHaveText(['100%', '60%']);
      }
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map(img => { img.loading = 'eager'; return img.decode(); }));
      });
      for (const width of [320, 390, 768, 961, 1440]) {
        await page.setViewportSize({ width, height: 820 });
        const layout = await page.evaluate(() => {
          const header = document.querySelector('.masthead-inner')!;
          const right = header.getBoundingClientRect().left + header.scrollWidth;
          return [document.documentElement.scrollWidth - innerWidth, Math.max(0, right - innerWidth)];
        });
        expect(layout, path + ' @' + width).toEqual([0, 0]);
        if (slug === 'tutoring') {
          const scoreLines = await page.locator('.total .metric').first().evaluate(el =>
            el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
          expect(scoreLines, path + ' IB score @' + width).toBeCloseTo(1, 1);
        }
      }
      await page.locator('.programme-hero .pill').click();
      await page.locator('.language-picker summary').click();
      const next = locales[(locales.findIndex(item => item[1] === lang) + 1) % locales.length];
      await page.locator('.language-picker a[hreflang="' + next[1] + '"]').click();
      await expect(page).toHaveURL(next[0] + slug + '/#guide');
      await expect(page.locator('#guide')).toBeInViewport();
    }
    expect(errors).toEqual([]);
  });
}

test('compare the routes and return by keyboard to the right guide and enquiry', async ({ page }) => {
  await page.goto('/en/admissions/#guide');
  const controls = page.locator('.routes button');
  await expect(controls).toHaveCount(4);
  await page.setViewportSize({ width: 736, height: 900 });
  const rows = await controls.evaluateAll(buttons => buttons.map(button => button.getBoundingClientRect().top));
  expect(new Set(rows).size).toBe(1);
  for (const [index, topic] of [/secondary schools/, /undergraduate degree/, /master’s admissions/].entries()) {
    await controls.last().press('Space');
    await expect(page).toHaveURL('/en/admissions/?route=compare#guide');
    await expect(page.locator('.route:visible')).toHaveCount(0);
    const cards = page.locator('#compare .option');
    await expect(cards).toHaveCount(3);
    const positions = await cards.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().top));
    expect(new Set(positions).size).toBe(1);
    await cards.nth(index).getByRole('button').press('Enter');
    await expect(controls.nth(index)).toBeFocused();
    await expect(controls.nth(index)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.route:visible')).toHaveId('route-' + index);
    await expect(page.locator('.route:visible li')).toHaveCount(3);
    await page.locator('.route:visible .pill').click();
    await expect(page.locator('textarea')).toHaveValue(topic);
    await page.locator('textarea').fill('My notes ' + index);
  }
  await controls.first().click();
  await page.locator('.masthead .enquire').click();
  await expect(page.locator('textarea')).toHaveValue('My notes 0');
});

test('phone comparison stacks and returns to the selected route above the fold', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/zh-hans/admissions/#guide');
  await page.locator('.routes button').last().click();
  const cards = await page.locator('#compare .option').evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect()));
  expect(cards[1].top).toBeGreaterThan(cards[0].bottom);
  expect(cards[2].top).toBeGreaterThan(cards[1].bottom);
  await page.locator('#compare .option').last().click();
  await expect(page.locator('#route-2')).toBeInViewport();
  await expect(page.locator('.routes')).toBeInViewport({ ratio: 1 });
  await page.locator('.mobile-menu summary').click();
  await page.locator('.drawer a[hreflang=en]').click();
  await expect(page).toHaveURL('/en/admissions/?route=masters#guide');
  await expect(page.locator('#route-2')).toBeVisible();
  await page.goto('/en/admissions/?route=masters#enquire');
  await page.reload();
  await expect(page.locator('textarea')).toHaveValue(/master’s admissions/);
  await page.goto('/en/admissions/?route=compare#guide');
  await expect(page.locator('#compare')).toBeVisible();
});

test('each tutoring and AI example has its own accessible enquiry and draft', async ({ page }) => {
  for (const [slug, topics] of [
    ['tutoring', [/IB tutoring/, /A-Levels/]],
    ['ai-education', [/for students/, /for work/, /corporate AI/]],
  ] as const) {
    await page.goto('/en/' + slug + '/');
    const actions = page.locator('#guide .pill');
    await expect(actions).toHaveCount(topics.length);
    for (const [i, topic] of topics.entries()) {
      await actions.nth(i).click();
      await expect(page.locator('textarea')).toHaveValue(topic);
      const subject = await page.locator('#programme-name').innerText();
      await expect(actions.nth(i)).toHaveAccessibleName(new RegExp(subject));
      await page.locator('textarea').fill('Notes for ' + subject);
    }
    await actions.first().click();
    await expect(page.locator('textarea')).toHaveValue(/^Notes for/);
  }
});

test('programme guides support night mode, reduced motion and accessible controls', async ({ page }) => {
  for (const slug of courses) {
    await page.goto('/en/' + slug + '/#guide');
    if (slug === 'admissions') await page.locator('.routes button').last().click();
    const card = page.locator('.tile:visible').first();
    await expect(card).toHaveCSS('animation-name', 'none');
    for (const dark of [false, true]) {
      await expect(page.locator('html')).toHaveCSS('color-scheme', dark ? 'dark' : 'light');
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(violations.map(({ id, nodes }) => [id, nodes.map(n => n.target)]), slug).toEqual([]);
      await page.getByRole('switch').click();
    }
  }
});

test('all three routes and questions are available without scripting', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, reducedMotion: 'reduce' });
  await page.goto('/admissions/');
  await expect(page.locator('.routes')).toBeHidden();
  await expect(page.locator('.route:visible')).toHaveCount(3);
  await expect(page.locator('.route h3.fallback:visible')).toHaveCount(3);
  await expect(page.locator('.route .ask:visible')).toHaveCount(3);
  await page.close();
});
