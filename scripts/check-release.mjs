import { loadEnv } from 'vite';
import { publication } from '../src/site.ts';

// Stop before Astro clears dist so an incomplete release leaves the preview intact.
const env = loadEnv('release', process.cwd(), 'PUBLIC_');
const { contactUrl, incomplete, isDraft } = publication(env.PUBLIC_CONTACT_URL);
if (isDraft) {
  console.error('Release blocked.');
  if (incomplete.length) console.error('Finish and align the content for ' + incomplete.join(', ') + '.');
  if (!contactUrl) console.error('Set PUBLIC_CONTACT_URL to the approved enquiry destination.');
  process.exitCode = 1;
}
