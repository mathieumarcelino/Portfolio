# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Personal portfolio (deployed at https://mathi3u.com), built with **Astro** as a fully static site. All content (profile, links, experiences, educations, projects, UI translations, locales) comes from a **Strapi 5 CMS** that lives in this repo, in `cms/` (imported from the former PortfolioCMS repo with its history). It is an independent Node project: its own `package.json`, lockfile, `tsconfig.json` and `.gitignore`; the site's ESLint, `astro check` and Docker context ignore it. Run it with `cd cms && npm ci && npm run develop` (port 1337).

**Content types are code** (`cms/src/api/*/content-types/*/schema.json`): Strapi creates tables and columns on start-up, but never migrates data. Renaming or moving a field creates an empty one and loses the old values, so restructuring content needs a migration script or manual re-entry, and a database backup first.

Strapi is queried **only at build time**. Visitors receive plain HTML: no API calls, and no token in the browser.

## Commands

Node ≥ 22.23.4 is required by Astro 7 (`.nvmrc`; run `nvm use` first, the machine default is Node 20).

```bash
npm run dev       # dev server on http://localhost:4321 (Strapi must be running)
npm run build     # generate the static site into dist/ (fails if Strapi is unreachable)
npm run preview   # serve dist/
npm run check     # type-check (astro check)
npm run lint      # ESLint (typescript-eslint + eslint-plugin-astro)

npm test                                  # unit tests (Vitest), src/lib + home page render, no network
npx vitest run test/unit/seo.test.ts      # one unit test file (-t "name" to filter)
npm run build:fixtures                    # build dist/ from fake data (mock Strapi), no CMS or secret
npm run test:e2e                          # Playwright + axe on dist/ (run build:fixtures first)
npx playwright test theme --project=mobile  # one e2e file / one project
npm run test:lighthouse                   # Lighthouse CI thresholds on dist/
npm run mock:strapi                       # mock Strapi on http://127.0.0.1:1338 (foreground)
```

## Tests and CI

- **Unit tests** (`test/unit/`, Vitest via Astro's `getViteConfig` so `astro:env` works). `accueil.test.ts` renders the home page with Astro's Container API (`vi.resetModules()` before each render, since `getPageDataCached` keeps data in memory): section order, and no Projects section when there is no project. They never read the project `.env` (which may point to the production CMS): `vitest.config.ts` sets `vite.envDir` to `test/env/`, whose `.env.test` holds fake values. `fetch` is stubbed with the fixtures.
- **Fixtures**: `test/fixtures/strapi-data.mjs` is fake Strapi data covering the tricky cases (raw HTML in Markdown, project without URL, SVG logo, current job, yearly education, partially translated locale). `test/mock-strapi.mjs` serves it, plus `test/fixtures/uploads/`. `build:fixtures` reuses a mock that is already running (in CI it stays up during the tests, to serve SVG logos).
- **E2E** (`test/e2e/`, desktop 1440px and Pixel 7): axe in light and dark themes, **clickable-surface test** (every interactive element must receive clicks over its whole area; it catches invisible overlaps), theme toggle, navigation, 404, SEO. Use real mouse coordinates (`page.mouse.click`) to click through the stretched link of project cards. Astro 7 `astro preview` uses a lock file, hence `--ignore-lock` in `playwright.config.ts`.
- **Lighthouse CI** (`lighthouserc.json`): mobile, 3 runs, median; fails under perf 90, accessibility 100, SEO 100, best practices 95. Under WSL it needs `CHROME_PATH` (e.g. Playwright's Chromium) and leaves `C:\...lighthouse.*` folders (gitignored).
- **CI** (`.github/workflows/ci.yml`, on PRs to main and pushes to main), no secret: job `qualite` (lint, check, unit tests) and job `site` (mock Strapi, `build:fixtures`, e2e, Lighthouse).

## Environment

`.env` (gitignored, template in `.env.exemple`), validated by the `astro:env` schema in `astro.config.mjs`, server context only:
- `STRAPI_URL`: Strapi base URL used by the build
- `STRAPI_TOKEN`: optional read-only API token
- `STRAPI_MEDIA_URL`: optional base URL the build downloads `/uploads/...` media from, when it differs from `STRAPI_URL`
- `STRAPI_PUBLIC_MEDIA_URL`: optional base URL written into the HTML for media published as-is (SVG logos, `og:image`, JSON-LD, Markdown images), when visitors must not see the CMS URL (e.g. a private CMS whose referenced `/uploads/` files are copied into the site). `ImageData.src` is the public URL, `ImageData.buildSrc` the download URL used by `<Image>`/`getImage` for optimized images.

**CORS** only matters for the Strapi admin now. Strapi's allowlist is built from `PUBLIC_URL` and `PUBLIC_FRONTEND_URL` in the CMS `.env` (`cms/config/middlewares.ts`).

## Architecture

**Strapi REST → `src/lib/` (build time) → `src/pages/[...lang].astro` → components.**

- `src/lib/strapi.ts`: `fetchStrapi<T>(path, params)` builds `/api/<path>` URLs, serializes array params as `key[0]=…` (Strapi `sort`), adds the token, unwraps `json.data`, and **throws on any error** so a broken CMS fails the build instead of shipping an empty site. `resolveMediaUrl` turns relative media paths into absolute public URLs.
- `src/lib/content.ts`: `getLocales()` and `getPageData(locale)` fetch everything for one language in parallel and map raw `Strapi*` types to the view types in `src/lib/types.ts`. Profile Markdown is rendered to HTML here with `marked`. Projects are fetched with an explicit `populate` (same fields as `*`, plus each technology's `logo`). `getSkills()` reads `skill-categories` (sorted by `order`, with their published `technologies` in **relation order**, i.e. the drag-and-drop order set in the admin; never add a sort on them, plus each technology's `logo`) for the Skills box: empty categories are hidden, colors must be hex codes (they go into a `style` attribute), and a 404 (CMS not yet updated) yields no box instead of a failed build. `fetchStrapi` throws `StrapiHttpError` (with `status`), so callers can single out a 404.
- **Content model** (`cms/src/api/`): profile (with optional `cvUrl`), links, translations (UI strings, `t(key)`), experiences/educations (rendered compact by `Timeline.astro`, one grey row per entry like the contact rows: logo in a `--color-dot` square, title and place on the left, period (pulsing violet dot when current), duration and detail pill on the right, moved under the title on mobile; on arrival, right after the Projects box, the Experiences then Education boxes fade in, then their rows one after the other; their `achievements`/`isList` fields are no longer displayed), projects (`slug`, optional `url`, `inProgress` checkbox shared by all locales (amber `StatusBadge`: « In development » next to the title of the project page, « In progress » instead of the year on the home card), `content` article in Markdown, `gallery`, single images `logo` and `demo`, shared by all locales: when at least one is set they replace `image` on the project page, each in its own box, side by side on desktop and stacked on mobile with the logo on top; UI strings `All projects`, `Project details`, `Visit website`, `Source code`, `Technologies`, `Year`, `Website`, `Gallery`, `Screenshot of`, `In development`, `In progress`, `Logo`), `language` (shown as « Technology » in the admin: name + colors + optional `logo` image, SVG expected, not localized; used by project pills (colored dot) and, when it has a `skillCategory`, by the Skills box, in the drag-and-drop order of the category's `technologies` relation), `skill-category` (name, order; its name is a translation key). The site's API token must be **Custom** with `find`/`findOne` on every displayed type plus i18n `listLocales`: a Read-only token cannot list locales, and a new content type needs its permissions added, or the build fails with a 403.
- `src/lib/i18n.ts`: locale list (the Strapi locale with `isDefault` is served at `/`, the others at `/<code>/`), the `t(key)` translator (Strapi `translations` collection, falls back to the key; `t.has(key)` tells whether a non-empty translation exists: a home section whose title key (`Projects`, `Experiences`, `Education`, `Skills`) is not translated shows no title at all, and its items move from `h3` to `h2` so the outline does not jump from `h1` to `h3`), and date formatting with `Intl.DateTimeFormat`.
- `src/lib/icons.ts`: Font Awesome icons rendered to inline SVG at build time.
- `src/pages/[...lang].astro`: `getStaticPaths()` emits one page per Strapi locale.
- `src/pages/[...lang]/projets/[slug].astro`: one page per project and locale (`/projets/<slug>/`, `/<code>/projets/<slug>/`), layout in `components/ProjectDetail/` (article + sticky side card). The `slug` field is shared by all locales (falls back to `slugify(name)` for projects created before it; a duplicate slug in one locale fails the build). Versions of a project are linked by their Strapi `documentId`: language switch (`Nav` `paths` prop), hreflang (`buildProjectSeo`) and sitemap only list locales that have the project; otherwise the switch goes to that locale's home. Pages share data through `getPageDataCached()` (one set of Strapi requests per locale per build). Project cards (grid, `auto-fill` columns of 300px min, i.e. 3 per row on desktop; grey `--color-bg` background, image framed with a `--color-border` border; on hover the card turns `--color-primary-soft`, lifts, and the image zooms, no shadow; on arrival the Projects box fades in briefly (0.5s), then the cards one after the other like the header tiles, with `animation-fill-mode: backwards` so the finished animation does not block the hover `transform`) link to these pages through a stretched link on the title and hold no other link: the site and GitHub links are only on the project page. The article is Markdown (`content`), rendered by `markdown.ts`, where `/uploads/…` images are rewritten to the Strapi media URL and lazy-loaded.
- `src/components/<Name>/<Name>.astro` with a sibling `.css` file (class names inherited from the former React app); global styles are in `src/styles/` (`tokens.css`, `reset.css`, `App.css`).

Styling conventions:
- **No hard-coded colors outside `src/styles/tokens.css`.** Components use role-based variables (`--color-bg`, `--color-surface`, `--color-border`, `--color-text`, `--color-text-muted`, `--color-primary`, `--color-link`, `--color-focus`…), plus `--radius-*`, `--space-*` and `--shadow-*`. Each color is defined once as `light-dark(<light>, <dark>)`, so a new color needs a dark value too, with its AA contrast checked.
- Theme: `color-scheme: light dark` follows the OS by default. The toggle stores `theme` (`light`/`dark`) in `localStorage`, and the `<head>` script applies it as `<html data-theme>` (which forces `color-scheme`) before first paint. Without a stored choice, the theme keeps following the OS. Without JS, the button stays `hidden` and the OS setting applies.
- Layout: the nav, the blocks (`.b-1`) and the Experiences/Education grid (`.el-2`) share `width: min(100% - 2 * var(--page-gutter), var(--content-max))`. Breakpoints are mobile ≤ 600px, tablet 601–1024px, desktop > 1024px. Main text sizes are fluid (`clamp()`).
- Footer (`Footer.astro`, every page, 404 included: it needs `links`): one line with the site name on the left, the social links as square icon buttons in the middle, and « Back to top » (purple text link to `#`, translation key `Back to top`) on the right; stacked and centered on mobile. No copyright. On arrival, right after the Skills box, the footer fades in, then its three items one after the other.
- Skills box (`Skills.astro`): one grey « shelf » per category (name and technology count on the left, above on mobile), technologies as small white tiles (logo in a square tinted with the technology color, name on the right; without logo a disc of the technology color; border in the technology color on hover). Everything is visible at once, no JS. On arrival, after Experiences and Education, the box fades in, then the shelves, then their tiles one after the other (`--box-delay`).
- Home header (`Profile.astro`): four bento tiles on 12 columns above 1024px (photo 4 cols × 2 rows, intro 8, contact 5, social links 3; contact takes 8 when there is no link). The contact tile is a list of two action rows, clickable over their whole surface (icon, title, subtitle, arrow): write (`mailto:`, address as subtitle) and download the CV, only when the profile's `cvUrl` is set (localized Strapi field, its host as subtitle, opens in a new tab; `webUrl()` in `content.ts` adds `https://` when missing and only lets http(s) through). Contact rows and social buttons share `--action-height` (64px). Social links are uniform buttons of that height, `--per-row` per row (all on one line when each button can be 72px wide, i.e. mobile and tablet; otherwise 2 × 2 for four links and three per row beyond; set by container queries from the `profile-socials--n<count>` class, the list's max-width forces the wrap), their width sized from the tile width (container query, 40–88px, flex rather than a grid: `auto-fit` would count columns with the max size); when the tile is too narrow (desktop ~1025–1300px) the names are hidden visually and stay readable by screen readers, stacked on tablet and mobile. The photo tile has a « lava lamp » background (blurred blobs in token colors, rising with container units `cqh`) behind the avatar, which sits in a `--color-bg` disc (the image is cut for a disc: 87/90 of its height, shifted 13%). Opening animation, CSS only: tiles fade in one after the other, the name is typed character by character (per-character `--t`/`--s` computed in the frontmatter; the caret follows the last typed character, then blinks forever), then the bold words of the description get a marker highlight. The characters are the real `<h1>` text (no duplicate, for SEO), and the `<h1>` gets `aria-label` with the full name: the caret pseudo-element on each character could otherwise make some browsers spell the name letter by letter. Typing uses a 1ms *linear* animation, not `step-end`: a finish rounded just under 100% would leave a character invisible. `prefers-reduced-motion` shows everything at once with a static caret (the rule must also target `*::after`, which `*` does not match, or the caret keeps moving).

Client-side JS is limited to three small scripts: the theme script in `<head>` (`Base.astro`, runs before first paint), the theme toggle button (`Nav/ThemeToggle.astro`), and closing the language `<details>` menu (outside click, Escape). Project cards are clickable through a CSS "stretched link" (`.project-card-link::after`), not JS.

Accessibility conventions (WCAG 2.2 AA, checked with axe-core):
- Landmarks: `<header>` (Nav), `<main id="contenu">` (target of the skip link in `Base.astro`), `<footer>`. One `<h1>` (profile name), sections use `<h2>`, items use `<h3>`.
- Visually hidden text uses the `.sr-only` class. Every UI string, accessibility text included, goes through `t()` (Strapi `translations`): `Skip to content`, `opens in a new tab`, `Choose language`…
- Links opening a new tab carry a hidden "(opens in a new tab)" hint. Links inside running text are underlined (color alone is not enough).
- Technology pills (`TechTag`, on project cards) and the Skills tiles keep `--color-text` on a background tinted with the Strapi color (`color-mix` with `--color-surface`), so they stay AA in both themes whatever the color; `textColor` is no longer displayed. Colors go into a `style` attribute, so `techColor()` (`content.ts`) only lets hex codes through. `src/lib/markdown.ts` renders profile Markdown with raw HTML escaped and only http(s)/mailto/internal links.

## Deployment

This repo is for **local development only**: no deployment scripts, production Dockerfiles or server configuration live here.
