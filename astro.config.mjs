import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://edu.puising.net',
  output: 'static',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  // The font routes are emitted by Astro after Vite processes the stylesheets.
  vite: {
    build: { rolldownOptions: { external: [/^\/fonts\/sans-(tc|sc)-(400|700)\.woff2$/] } },
  },
});
