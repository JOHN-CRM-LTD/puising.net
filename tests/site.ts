import { test as base } from '@playwright/test';

export { expect, type Page } from '@playwright/test';

// Keep layout and navigation tests independent of the live CRM and its analytics.
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.route('https://app.johncrm.com/widget/chat.js', route =>
      route.fulfill({ contentType: 'application/javascript', body: '' })
    );
    await use(context);
  },
});
