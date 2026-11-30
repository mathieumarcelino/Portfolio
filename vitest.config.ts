/// <reference types="vitest/config" />
// Tests unitaires de src/lib/. getViteConfig donne accès aux modules
// virtuels d'Astro (astro:env/server) utilisés par la couche de données.
import { getViteConfig } from 'astro/config';

export default getViteConfig(
  {
    test: {
      include: ['test/unit/**/*.test.ts'],
    },
  },
  // Ne jamais lire le .env du projet (il peut pointer sur le Strapi de prod) :
  // les variables viennent de test/env/.env.test (valeurs fictives).
  // Aucun appel réseau : fetch est simulé dans les tests.
  { vite: { envDir: 'test/env' } },
);
