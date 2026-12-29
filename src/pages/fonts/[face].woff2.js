import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import subsetFont from 'subset-font';
import { locales } from '../../site';

const require = createRequire(import.meta.url);

// Keep the first-paint serif download to the glyphs used in headings.
function headings(copy) {
  return [
    ...copy.heroTitle, copy.programmeTitle, copy.programmeEnd,
    ...Object.values(copy.courses).flatMap(course => [
      course.name, ...course.headline, ...course.guide,
      ...course.options.flatMap(item => [item.name, item.title]),
    ]),
    ...copy.courses.admissions.steps, copy.courses.admissions.universityTitle,
    ...copy.courses.tutoring.lesson, ...copy.courses.tutoring.steps.map(item => item.title),
    ...copy.courses['ai-education'].chart,
    copy.meet, copy.teaching, copy.teachingEnd, ...copy.features.map(feature => feature.title),
    copy.success.title, copy.success.lead, copy.success.emphasis,
    ...Object.values(copy.success).filter(item => typeof item === 'object').map(story => story.title),
    copy.faq, copy.contact, copy.draft,
  ].join('');
}

export function getStaticPaths() {
  // Language names and the brand are available on every route.
  const text = '培升' + JSON.stringify(locales);
  const fonts = [
    { family: 'sans-hk', weight: 700, subset: 'chinese-hongkong', text: '培升' },
  ];
  for (const { lang, copy } of locales) {
    if (lang === 'en') continue;
    const script = lang === 'zh-Hant' ? 'tc' : 'sc';
    const region = script === 'tc' ? 'chinese-traditional' : 'chinese-simplified';
    for (const weight of [400, 700]) {
      fonts.push({ family: 'sans-' + script, weight, subset: region, text });
    }
    fonts.push({ family: 'serif-' + script, weight: 600, subset: region, text: headings(copy) });
  }
  // Fontsource's main TC subset omits full-width punctuation. Its numbered
  // subsets contain the centre-aligned Traditional Chinese marks.
  fonts.push(
    { family: 'serif-tc', weight: 600, subset: '122', text: '？', suffix: 'question' },
    { family: 'serif-tc', weight: 600, subset: '123', text: '，', suffix: 'comma' },
  );
  return fonts.map(font => ({
    params: { face: font.family + '-' + (font.suffix ?? font.weight) },
    props: font,
  }));
}

export async function GET({ props: { family: face, weight, subset, text } }) {
  const family = 'noto-' + face;
  const name = family + '-' + subset + '-' + weight + '-normal.woff2';
  const path = require.resolve('@fontsource/' + family + '/files/' + name);
  const bytes = await subsetFont(await readFile(path), text.replace(/[\x00-\x7f]/g, ''), { targetFormat: 'woff2' });
  return new Response(bytes, { headers: { 'Content-Type': 'font/woff2' } });
}
