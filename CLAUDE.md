# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Personal portfolio (deployed at https://mathi3u.com), built with **Astro** as a fully static site. All content (profile, links, experiences, educations, projects, UI translations, locales) comes from a **Strapi 5 CMS** that lives in this repo, in `cms/` (imported from the former PortfolioCMS repo with its history). It is an independent Node project: its own `package.json`, lockfile, `tsconfig.json` and `.gitignore`; the site's ESLint, `astro check` and Docker context ignore it. Run it with `cd cms && npm ci && npm run develop` (port 1337). Its Docker image is built by GitHub Actions (`.github/workflows/cms-image.yml`: build + start-up test on PRs touching `cms/`, then push to `ghcr.io/mathieumarcelino/portfolio-cms` with `latest` and `sha-<commit>` tags on main), because the 2 GB VPS cannot compile the Strapi admin.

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

npm test                                  # unit tests (Vitest), src/lib only, no network
npx vitest run test/unit/seo.test.ts      # one unit test file (-t "name" to filter)
npm run build:fixtures                    # build dist/ from fake data (mock Strapi), no CMS or secret
npm run test:e2e                          # Playwright + axe on dist/ (run build:fixtures first)
npx playwright test theme --project=mobile  # one e2e file / one project
npm run test:lighthouse                   # Lighthouse CI thresholds on dist/
npm run mock:strapi                       # mock Strapi on http://127.0.0.1:1338 (foreground)
```

## Tests and CI

- **Unit tests** (`test/unit/`, Vitest via Astro's `getViteConfig` so `astro:env` works). They never read the project `.env` (which may point to the production CMS): `vitest.config.ts` sets `vite.envDir` to `test/env/`, whose `.env.test` holds fake values. `fetch` is stubbed with the fixtures.
- **Fixtures**: `test/fixtures/strapi-data.mjs` is fake Strapi data covering the tricky cases (raw HTML in Markdown, project without URL, SVG logo, current job, yearly education, partially translated locale). `test/mock-strapi.mjs` serves it, plus `test/fixtures/uploads/`. `build:fixtures` reuses a mock that is already running (in CI it stays up during the tests, to serve SVG logos).
- **E2E** (`test/e2e/`, desktop 1440px and Pixel 7): axe in light and dark themes, **clickable-surface test** (every interactive element must receive clicks over its whole area; it catches invisible overlaps), theme toggle, navigation, 404, SEO. Use real mouse coordinates (`page.mouse.click`) to click through the stretched link of project cards. Astro 7 `astro preview` uses a lock file, hence `--ignore-lock` in `playwright.config.ts`.
- **Lighthouse CI** (`lighthouserc.json`): mobile, 3 runs, median; fails under perf 90, accessibility 100, SEO 100, best practices 95. Under WSL it needs `CHROME_PATH` (e.g. Playwright's Chromium) and leaves `C:\...lighthouse.*` folders (gitignored).
- **CI** (`.github/workflows/ci.yml`, on PRs to main and pushes to main), no secret: job `qualite` (lint, check, unit tests, shellcheck of `deploy/webhook/*.sh`) and job `site` (mock Strapi, `build:fixtures`, e2e, Lighthouse, Docker image build, then nginx checks: pages, 404, gzip, cache headers, `nginx -t`).

## Environment

`.env` (gitignored, template in `.env.exemple`), validated by the `astro:env` schema in `astro.config.mjs`, server context only:
- `STRAPI_URL`: Strapi base URL used by the build
- `STRAPI_TOKEN`: optional read-only API token
- `STRAPI_MEDIA_URL`: optional base URL the build downloads `/uploads/...` media from, when it differs from `STRAPI_URL`
- `STRAPI_PUBLIC_MEDIA_URL`: optional base URL written into the HTML for media published as-is (SVG logos, `og:image`, JSON-LD, Markdown images), when visitors must not see the CMS URL. On the NAS VM (repo `infra-nas`) the CMS is private behind Cloudflare Access: the build reads Strapi on an internal Docker network, this is `https://mathi3u.com`, and the build copies the referenced `/uploads/` files into the site. `ImageData.src` is the public URL, `ImageData.buildSrc` the download URL used by `<Image>`/`getImage` for optimized images.

**CORS** only matters for the Strapi admin now. Strapi's allowlist is built from `PUBLIC_URL` and `PUBLIC_FRONTEND_URL` in the CMS `.env` (`cms/config/middlewares.ts`).

## Architecture

**Strapi REST → `src/lib/` (build time) → `src/pages/[...lang].astro` → components.**

- `src/lib/strapi.ts`: `fetchStrapi<T>(path, params)` builds `/api/<path>` URLs, serializes array params as `key[0]=…` (Strapi `sort`), adds the token, unwraps `json.data`, and **throws on any error** so a broken CMS fails the build instead of shipping an empty site. `resolveMediaUrl` turns relative media paths into absolute public URLs.
- `src/lib/content.ts`: `getLocales()` and `getPageData(locale)` fetch everything for one language in parallel and map raw `Strapi*` types to the view types in `src/lib/types.ts`. Profile Markdown is rendered to HTML here with `marked`. `getSkills()` reads `skill-categories` (sorted by `order`, with their published `technologies` in **relation order**, i.e. the drag-and-drop order set in the admin; never add a sort on them) for the Skills box: empty categories are hidden, colors must be hex codes (they go into a `style` attribute), and a 404 (CMS not yet updated) yields no box instead of a failed build. `fetchStrapi` throws `StrapiHttpError` (with `status`), so callers can single out a 404.
- **Content model** (`cms/src/api/`): profile, links, translations (UI strings, `t(key)`), experiences/educations (rendered compact: title, place, period, detail; their `achievements`/`isList` fields are no longer displayed), projects (`slug`, optional `url`, `inProgress` checkbox shared by all locales (amber `StatusBadge`: « In development » next to the title of the project page, « In progress » instead of the year on the home card), `content` article in Markdown, `gallery`, single images `logo` and `demo`, shared by all locales: when at least one is set they replace `image` on the project page, each in its own box, side by side on desktop and stacked on mobile with the logo on top; UI strings `All projects`, `Project details`, `Visit website`, `Source code`, `Technologies`, `Year`, `Website`, `Gallery`, `Screenshot of`, `In development`, `In progress`, `Logo`), `language` (shown as « Technology » in the admin: name + colors, used by project pills and, when it has a `skillCategory`, by the Skills box, in the drag-and-drop order of the category's `technologies` relation), `skill-category` (name, order; its name is a translation key). The site's API token must be **Custom** with `find`/`findOne` on every displayed type plus i18n `listLocales`: a Read-only token cannot list locales, and a new content type needs its permissions added, or the build fails with a 403.
- `src/lib/i18n.ts`: locale list (the Strapi locale with `isDefault` is served at `/`, the others at `/<code>/`), the `t(key)` translator (Strapi `translations` collection, falls back to the key), and date formatting with `Intl.DateTimeFormat`.
- `src/lib/icons.ts`: Font Awesome icons rendered to inline SVG at build time.
- `src/pages/[...lang].astro`: `getStaticPaths()` emits one page per Strapi locale.
- `src/pages/[...lang]/projets/[slug].astro`: one page per project and locale (`/projets/<slug>/`, `/<code>/projets/<slug>/`), layout in `components/ProjectDetail/` (article + sticky side card). The `slug` field is shared by all locales (falls back to `slugify(name)` for projects created before it; a duplicate slug in one locale fails the build). Versions of a project are linked by their Strapi `documentId`: language switch (`Nav` `paths` prop), hreflang (`buildProjectSeo`) and sitemap only list locales that have the project; otherwise the switch goes to that locale's home. Pages share data through `getPageDataCached()` (one set of Strapi requests per locale per build). Project cards (grid, `auto-fill` columns of 260px min) link to these pages through a stretched link on the title and hold no other link: the site and GitHub links are only on the project page. The article is Markdown (`content`), rendered by `markdown.ts`, where `/uploads/…` images are rewritten to the Strapi media URL and lazy-loaded.
- `src/components/<Name>/<Name>.astro` with a sibling `.css` file (class names inherited from the former React app); global styles are in `src/styles/` (`tokens.css`, `reset.css`, `App.css`).

Styling conventions:
- **No hard-coded colors outside `src/styles/tokens.css`.** Components use role-based variables (`--color-bg`, `--color-surface`, `--color-border`, `--color-text`, `--color-text-muted`, `--color-primary`, `--color-link`, `--color-focus`…), plus `--radius-*`, `--space-*` and `--shadow-*`. Each color is defined once as `light-dark(<light>, <dark>)`, so a new color needs a dark value too, with its AA contrast checked.
- Theme: `color-scheme: light dark` follows the OS by default. The toggle stores `theme` (`light`/`dark`) in `localStorage`, and the `<head>` script applies it as `<html data-theme>` (which forces `color-scheme`) before first paint. Without a stored choice, the theme keeps following the OS. Without JS, the button stays `hidden` and the OS setting applies.
- Layout: the nav, the blocks (`.b-1`) and the Experiences/Education grid (`.el-2`) share `width: min(100% - 2 * var(--page-gutter), var(--content-max))`. Breakpoints are mobile ≤ 600px, tablet 601–1024px, desktop > 1024px. Main text sizes are fluid (`clamp()`).
- The avatar ring (`Profile.astro`) is an SVG circle masked by the avatar's own silhouette, dilated with `feMorphology`, so it follows any photo.

Client-side JS is limited to three small scripts: the theme script in `<head>` (`Base.astro`, runs before first paint), the theme toggle button (`Nav/ThemeToggle.astro`), and closing the language `<details>` menu (outside click, Escape). Project cards are clickable through a CSS "stretched link" (`.project-card-link::after`), not JS.

Accessibility conventions (WCAG 2.2 AA, checked with axe-core):
- Landmarks: `<header>` (Nav), `<main id="contenu">` (target of the skip link in `Base.astro`), `<footer>`. One `<h1>` (profile name), sections use `<h2>`, items use `<h3>`.
- Visually hidden text uses the `.sr-only` class. Every UI string, accessibility text included, goes through `t()` (Strapi `translations`): `Skip to content`, `opens in a new tab`, `Choose language`…
- Links opening a new tab carry a hidden "(opens in a new tab)" hint. Links inside running text are underlined (color alone is not enough).
- Technology pills (`TechTag`, shared by the Skills box and project cards) keep `--color-text` on a background tinted with the Strapi color (`color-mix` with `--color-surface`), so they stay AA in both themes whatever the color; `textColor` is no longer displayed. Colors go into a `style` attribute, so `techColor()` (`content.ts`) only lets hex codes through. `src/lib/markdown.ts` renders profile Markdown with raw HTML escaped and only http(s)/mailto/internal links.

## Deployment

Everything runs on the VPS from **one checkout** (`~/Portfolio`), **one `docker-compose.yml`** (project name pinned to `portfolio`, external `proxy` network shared with Nginx Proxy Manager) and **one command**, `./deploy/deploy.sh`. Services:
- `cms` (container `portfolio-cms`): image `ghcr.io/mathieumarcelino/portfolio-cms:${CMS_IMAGE_TAG:-latest}`, secrets from `cms/.env`. Its data lives in **pre-existing external volumes**, reused by exact name (`portfoliocms_sqlite_data`, `portfoliocms_uploads_data`, created by the former Compose project `portfoliocms` run from `/root/PortfolioCMS` on the VPS; overridable with `CMS_DB_VOLUME` / `CMS_UPLOADS_VOLUME`). Never make them non-external or rename them: Strapi would start on an empty database.
- `portfolio-app`: `Dockerfile` (multi-stage): `npm ci && npm run build` with `STRAPI_URL` as a build arg and `STRAPI_TOKEN` as a **BuildKit secret**, then `dist/` served by `nginx.conf`. A `CACHE_BUST` build arg sits right before `npm run build`: content comes from Strapi, not from the repo, so without a changing value BuildKit would reuse the cached build and republish stale content. nginx serves `/_astro/` (hashed) as immutable, and all HTML as `no-cache`.
- `portfolio-webhook` (`deploy/webhook/`): receives the Strapi publish webhook (`X-Webhook-Secret` header). It publishes no host port: Nginx Proxy Manager exposes it at `https://mathi3u.com/hooks/rebuild`, because Strapi refuses webhook URLs that resolve to private IPs in production. Through the mounted Docker socket it runs `docker compose build portfolio-app && up -d --no-deps portfolio-app` (never touches `cms`), debouncing bursts with a lock. It never runs `git pull`: code deploys stay manual. A monthly root cron (`docker exec portfolio-webhook /usr/local/bin/trigger.sh`, see `deploy/README.md`) rebuilds the site so the duration of a current job, computed at build time by `formatDuration()` (`src/lib/i18n.ts`), keeps moving.

`deploy/deploy.sh` (shared helpers in `deploy/lib.sh`): checks (`.env`, `cms/.env`, `proxy` network, CMS volumes present, with no implicit creation unless `--init`) → **backup** of the SQLite database (hot, consistent copy through better-sqlite3's backup API inside the CMS container) and of the uploads into `backups/` (gitignored, 14 kept) → `git pull` → refuses to continue if `portfolio-cms` still belongs to another Compose project → `docker compose pull cms && up -d cms` → waits for `healthy` → rebuilds site and webhook with `CACHE_BUST` → prunes dangling images. `deploy/restore-cms.sh <backup>` restores a database backup (confirmation, safety backup first, removes the stale `-wal`/`-shm` journals). These scripts were tested end to end in a local sandbox reproducing the old layout.

Setup and operations: `deploy/README.md`.
