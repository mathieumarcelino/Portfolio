// Faux Strapi pour construire et tester le site sans CMS réel (CI, local) :
// répond à l'API à partir de test/fixtures/strapi-data.mjs et sert les
// images de test/fixtures/uploads/.
//
//   node test/mock-strapi.mjs           -> écoute sur http://127.0.0.1:1338
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fixtureResponse } from './fixtures/strapi-data.mjs';

const UPLOADS = fileURLToPath(new URL('./fixtures/uploads/', import.meta.url));
const TYPES = { '.png': 'image/png', '.svg': 'image/svg+xml' };

export const MOCK_STRAPI_PORT = Number(process.env.MOCK_STRAPI_PORT ?? 1338);

export function startMockStrapi(port = MOCK_STRAPI_PORT) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');

    if (url.pathname === '/_health') {
      res.writeHead(204).end();
    } else if (url.pathname.startsWith('/api/')) {
      const { status, body } = fixtureResponse(url.pathname, url.searchParams);
      res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
    } else if (url.pathname.startsWith('/uploads/')) {
      // basename : impossible de sortir du dossier uploads
      const file = path.join(UPLOADS, path.basename(url.pathname));
      try {
        const data = await readFile(file);
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(data);
      } catch {
        res.writeHead(404).end();
      }
    } else {
      res.writeHead(404).end();
    }
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

// Lancé directement : serveur au premier plan
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  await startMockStrapi();
  console.log(`Faux Strapi sur http://127.0.0.1:${MOCK_STRAPI_PORT}`);
}
