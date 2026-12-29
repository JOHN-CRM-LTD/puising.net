import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://edu.puising.net',
  output: 'static',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  // The font routes are emitted by Astro after Vite processes the stylesheets.
  vite: {
    build: { rolldownOptions: { external: [/^\/fonts\/(sans|serif)-(tc|sc|hk)-[a-z0-9]+\.woff2$/] } },
  },
});
