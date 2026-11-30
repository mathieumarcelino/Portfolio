// Construit le site (dist/) à partir des données fictives : démarre le faux
// Strapi, lance `astro build` en pointant dessus, puis l'arrête.
// Les variables passées ici sont prioritaires sur le .env du projet.
//
//   npm run build:fixtures
import { spawn } from 'node:child_process';
import { MOCK_STRAPI_PORT, startMockStrapi } from './mock-strapi.mjs';

const server = await startMockStrapi();
const url = `http://127.0.0.1:${MOCK_STRAPI_PORT}`;

const child = spawn('npx', ['astro', 'build'], {
  stdio: 'inherit',
  env: { ...process.env, STRAPI_URL: url, STRAPI_MEDIA_URL: url, STRAPI_TOKEN: '' },
});

child.on('exit', (code) => {
  server.close();
  process.exit(code ?? 1);
});
