# 培升 Puising

The [Puising website](https://edu.puising.net) is a static Astro site for IB and A-Level tuition, Hong Kong secondary school admissions, business courses for adults, and university admissions in Hong Kong and overseas. It includes a demo enquiry editor. It has no database or form submission endpoint.

## Deploy to GitHub Pages

Each push to `main` runs the [Pages workflow](https://github.com/JOHN-CRM-LTD/puising.net/actions/workflows/deploy.yml). It checks the site, builds it with Node.js 24 and publishes only `dist/`. A failed build leaves the previous deployment live. To redeploy the latest commit, run the workflow manually on `main`.

By default the deployed site uses the demo enquiry editor and asks search engines to skip indexing. Set the GitHub Actions repository variable `PUBLIC_CONTACT_URL` to the approved public contact link to use `npm run build:release` on the next run.

GitHub Pages serves `edu.puising.net` using GitHub Actions. Squarespace points the `edu` CNAME to `john-crm-ltd.github.io`. Keep the repository public to use Pages and standard Linux runners on GitHub Free.

## Run locally

Use Node.js 24 LTS and npm. Run `npm ci`, then `npm run dev`. Astro prints the local URL.

| Route | Language | Copy |
| --- | --- | --- |
| `/` | Traditional Chinese (default) | [zh-Hant.json](src/content/zh-Hant.json) |
| `/en/` | English | [en.json](src/content/en.json) |
| `/zh-hans/` | Simplified Chinese | [zh-Hans.json](src/content/zh-Hans.json) |

Keep all five programmes in the same order across translations, the photos in [Programmes.astro](src/components/Programmes.astro) and the enquiry templates. [Hero.astro](src/components/Hero.astro) features the three programmes with a `tag`, `highlight` and `caption` in its shortcuts and highlights.

[UniversityMarquee.astro](src/components/UniversityMarquee.astro) shows the [eight UGC-funded universities](https://www.ugc.edu.hk/eng/ugc/site/fund_inst.html) with the lettering built into each logo. CityU uses its standalone mark. The `universities` keys match the [SVG symbol IDs](src/assets/universities.svg) and supply full names in the selected language for screen readers. The row uses one colour per theme and becomes a static grid with reduced motion.

The [Success Stories section](src/components/SuccessStories.astro) at `#stories` pairs four generated portraits and intake years with the `success` entries in each translation. The stories and admissions outcomes are fictional examples. Keep the disclosure in each language until real accounts and photos are approved.

## Website chat and publication

All three languages load the Puising JOHN CRM WebChat widget from the [shared page template](src/pages/[...locale].astro). Its public site key connects to the Puising Demo workspace. Messages sent through the chat bubble go to that workspace, including from local previews. The Playwright suite intercepts the widget script to keep test traffic out of the CRM.

Without `PUBLIC_CONTACT_URL`, the separate enquiry buttons open an editable draft. Selecting another programme retains edits in memory until the visitor leaves the page. Copying uses the visitor’s clipboard. The draft editor never sends messages to WebChat. Demo pages carry `noindex, nofollow`.

Before publishing, confirm the copy with Puising, especially the subjects, supported year groups, university destinations, one-to-one format, languages, workshop schedule and master’s support. The photographs are generated illustrations of the services. They do not depict actual students or staff.

Set `PUBLIC_CONTACT_URL` to an approved public HTTPS, `mailto:` or `tel:` link at build time. This replaces the demo editor with one outbound contact link. Restart the dev server after changing a local `.env` file. The [publication checks](src/site.ts) validate the link format and check for missing or inconsistent translations. They do not verify the business details.

## Verification

| Command | Purpose |
| --- | --- |
| `npm run check` | Check Astro and TypeScript. |
| `npm run build` | Generate all three routes under `dist/`. |
| `npm run preview` | Serve the most recent build locally. |
| `npx playwright install chromium webkit` | Install the two browser engines for tests. |
| `npm test` | Build and test the demo on port 4620 without a configured contact URL. Includes mobile, keyboard, language, enquiry, motion and axe checks. |
| `npm run build:release` | Validate publication settings and generate the static release. This command does not deploy. |

## Typography and motion

Latin headings prefer a locally installed Neue Haas Display and fall back to bundled Inter. Chinese headings use Noto Serif TC or SC. Body text uses Inter and Noto Sans TC or SC. The build subsets the Chinese fonts from the translations. Keep new heading fields in [the font route](src/pages/fonts/[face].woff2.js) so their glyphs are included.

The opening plays once per tab and skips direct section links, reduced motion and data saver mode. Native disclosures remain usable without JavaScript. [Motion](src/scripts/motion.ts) adds scrolling reveals and coordinates the programme photos and disclosures. [Navigation](src/scripts/navigation.ts) preserves the reading section when switching languages.
