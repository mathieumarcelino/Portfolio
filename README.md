# Portfolio

[![CI](https://github.com/mathieumarcelino/Portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/mathieumarcelino/Portfolio/actions/workflows/ci.yml)

Code source de [mathi3u.com](https://mathi3u.com/) : un site statique généré avec [Astro](https://astro.build/), dont le contenu vient d'un CMS [Strapi](https://strapi.io/) interrogé uniquement au moment du build.

- HTML complet dès le premier octet, une page par langue, presque sans JavaScript
- thème clair / sombre, accessibilité WCAG 2.2 AA (contrôlée par axe), SEO (meta par langue, hreflang, JSON-LD, sitemap)
- site reconstruit automatiquement à chaque publication dans Strapi (webhook)

## Développement

Node ≥ 22.23.4 est requis (`nvm use` lit le fichier `.nvmrc`).

```bash
npm ci
cp .env.exemple .env   # renseigner STRAPI_URL (et STRAPI_TOKEN, en lecture seule)
npm run dev            # http://localhost:4321
```

Sans accès à un Strapi, le site peut être construit à partir de données fictives :

```bash
npm run build:fixtures && npm run preview
```

## Qualité

```bash
npm run lint && npm run check   # ESLint, types
npm test                        # tests unitaires (Vitest)
npm run build:fixtures          # build sur données fictives (faux Strapi)
npm run test:e2e                # bout en bout : Playwright + axe
npm run test:lighthouse         # seuils Lighthouse
```

La CI GitHub Actions exécute l'ensemble sur chaque pull request, sans secret, ainsi que le build de l'image Docker et des contrôles nginx.

## Déploiement

Image Docker (build Astro, puis nginx) et rebuild automatique à la publication Strapi : voir [deploy/README.md](deploy/README.md).
