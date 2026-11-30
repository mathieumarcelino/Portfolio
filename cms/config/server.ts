import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Server => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  // URL publique du CMS — utilisée pour les liens absolus générés par Strapi
  url: env('PUBLIC_URL', ''),
  // Activer la confiance des headers X-Forwarded-* envoyés par Nginx Proxy Manager
  proxy: env.bool('IS_PROXIED', false),
  app: {
    keys: env.array('APP_KEYS'),
  },
});

export default config;
