import type { Core } from '@strapi/strapi';

const publicUrl = process.env.PUBLIC_URL ?? 'http://localhost:1337';
const frontendUrl = process.env.PUBLIC_FRONTEND_URL ?? '';

const allowedOrigins = [publicUrl, 'http://localhost:1337'];
if (frontendUrl) allowedOrigins.push(frontendUrl);

const config: Core.Config.Middlewares = [
  'strapi::logger',
  'strapi::errors',
  {
    name: 'strapi::security',
    config: {
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'connect-src': ["'self'", 'https:'],
          'img-src':     ["'self'", 'data:', 'blob:', 'https:'],
          'media-src':   ["'self'", 'data:', 'blob:', 'https:'],
          upgradeInsecureRequests: null,
        },
      },
    },
  },
  {
    name: 'strapi::cors',
    config: {
      enabled: true,
      headers: ['Content-Type', 'Authorization', 'Origin', 'Accept'],
      origin: allowedOrigins,
    },
  },
  'strapi::poweredBy',
  'strapi::query',
  'strapi::body',
  'strapi::session',
  'strapi::favicon',
  'strapi::public',
];

export default config;
