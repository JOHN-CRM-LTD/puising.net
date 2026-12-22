import type { APIRoute } from 'astro';
import { isDraft } from '../site';

export const GET: APIRoute = ({ site }) => new Response(
  'User-agent: *\nAllow: /\n' + (isDraft ? '' : 'Sitemap: ' + new URL('/sitemap.xml', site).href + '\n')
);
