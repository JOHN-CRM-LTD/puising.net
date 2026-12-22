import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import subsetFont from 'subset-font';
import { locales } from '../../site';

const require = createRequire(import.meta.url);

// Generate only the Chinese glyphs the site uses, including language names on every route.
export function getStaticPaths() {
  return ['tc', 'sc'].flatMap(script =>
    [400, 700].map(weight => ({
      params: { face: 'sans-' + script + '-' + weight },
      props: { weight, script },
    }))
  );
}

export async function GET({ props: { weight, script } }) {
  const family = 'noto-sans-' + script;
  const region = script === 'tc' ? 'traditional' : 'simplified';
  const name = family + '-chinese-' + region + '-' + weight + '-normal.woff2';
  const path = require.resolve('@fontsource/' + family + '/files/' + name);
  const text = '培升' + JSON.stringify(locales).replace(/[\x00-\x7f]/g, '');
  const bytes = await subsetFont(await readFile(path), text, { targetFormat: 'woff2' });
  return new Response(bytes, { headers: { 'Content-Type': 'font/woff2' } });
}
