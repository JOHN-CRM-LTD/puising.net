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
export const programmes = ['admissions', 'tutoring', 'ai-education'] as const;
export type Programme = typeof programmes[number];

export function pagePath(locale: Locale, programme?: Programme) {
  return programme ? locale.path + programme + '/' : locale.path;
}

export const pages = locales.flatMap(locale =>
  [undefined, ...programmes].map(programme => ({ locale, programme, path: pagePath(locale, programme) }))
);

// The enquiry topic list mirrors the options on the current programme page.
export function topicsFor(copy: Copy, programme?: Programme): { name: string; message: string }[] {
  return programme ? copy.courses[programme].options : programmes.map(id => copy.courses[id]);
}

function complete(value: unknown, reference: unknown): boolean {
  if (typeof reference === 'string') return typeof value === 'string' && !!value.trim() && !value.includes('[');
  if (typeof value !== 'object' || !value || !reference || typeof reference !== 'object') return false;
  return Object.keys(value).length === Object.keys(reference).length &&
    Object.entries(reference).every(([key, item]) => complete((value as Record<string, unknown>)[key], item));
}

// There is one destination across languages. The site never collects enquiry data.
export function publication(destination?: string) {
  const contactUrl = destination?.trim() ?? '';
  if (contactUrl && (!URL.canParse(contactUrl) || !/^(https:\/\/|mailto:|tel:)\S+$/i.test(contactUrl))) {
    throw new Error('PUBLIC_CONTACT_URL must be an HTTPS, email or phone link.');
  }
  const incomplete = locales.filter(({ copy }) =>
    !complete(copy, traditional) || Object.keys(copy.courses).length !== programmes.length ||
    programmes.some(id => copy.courses[id]?.options.length !== (id === 'tutoring' ? 2 : 3))
  ).map(locale => locale.lang);
  return { contactUrl, incomplete, isDraft: !contactUrl || incomplete.length > 0 };
}

export const { contactUrl, isDraft } = publication(import.meta.env?.PUBLIC_CONTACT_URL);
if (isDraft && import.meta.env?.MODE === 'release') {
  throw new Error('Release blocked. Complete the copy in all languages and set PUBLIC_CONTACT_URL.');
}
