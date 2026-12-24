import admissions from './assets/admissions.webp';
import tutoring from './assets/tutorial.webp';
import ai from './assets/ai-classroom.webp';
import type { Programme } from './site';

export const programmeImages = {
  admissions,
  tutoring,
  'ai-education': ai,
} satisfies Record<Programme, ImageMetadata>;
