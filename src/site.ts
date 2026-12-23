import traditional from './content/zh-Hant.json' with { type: 'json' };
import english from './content/en.json' with { type: 'json' };
import simplified from './content/zh-Hans.json' with { type: 'json' };

export const locales = [
  { lang: 'zh-Hant', label: '繁體中文', path: '/', copy: traditional },
  { lang: 'en', label: 'English', path: '/en/', copy: english },
  { lang: 'zh-Hans', label: '简体中文', path: '/zh-hans/', copy: simplified },
] as const;

export type Locale = typeof locales[number];
export type Copy = typeof traditional;

function hasDraftText(value: unknown): boolean {
  if (typeof value === 'string') return !value.trim() || value.includes('[');
  return typeof value === 'object' && value !== null && Object.values(value).some(hasDraftText);
}

// There is one destination across languages. The site never collects enquiry data.
export function publication(destination?: string) {
  const contactUrl = destination?.trim() ?? '';
  if (contactUrl && (!URL.canParse(contactUrl) || !/^(https:\/\/|mailto:|tel:)\S+$/i.test(contactUrl))) {
    throw new Error('PUBLIC_CONTACT_URL must be an HTTPS, email or phone link.');
  }
  const incomplete = locales.filter(({ copy }) =>
    copy.courses.length !== 5 || hasDraftText(copy) ||
    copy.questions.length !== traditional.questions.length ||
    copy.features.length !== traditional.features.length
  ).map(locale => locale.lang);
  return { contactUrl, incomplete, isDraft: !contactUrl || incomplete.length > 0 };
}

export const { contactUrl, isDraft } = publication(import.meta.env?.PUBLIC_CONTACT_URL);
if (isDraft && import.meta.env?.MODE === 'release') {
  throw new Error('Release blocked. Complete the copy in all languages and set PUBLIC_CONTACT_URL.');
}
