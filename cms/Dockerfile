# ── Stage 1 : Build complet (TypeScript + Admin Panel) ───────────────────────
FROM node:22-alpine AS builder

WORKDIR /app

RUN apk add --no-cache python3 make g++

COPY package*.json ./
# npm ci : versions exactes du lockfile (builds reproductibles)
RUN npm ci --no-fund --no-audit

COPY . .
RUN npm run build

# Nettoyer les devDependencies après le build (réduit la taille finale)
RUN npm prune --omit=dev --no-fund --no-audit


# ── Stage 2 : Image de production finale ─────────────────────────────────────
FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

# Utilisateur non-root dédié (sécurité)
RUN addgroup -g 1001 -S nodejs \
 && adduser  -S strapi -u 1001 -G nodejs

# Artefacts de production uniquement
COPY --from=builder --chown=strapi:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=strapi:nodejs /app/dist        ./dist
COPY --from=builder --chown=strapi:nodejs /app/public      ./public
COPY                --chown=strapi:nodejs package.json     ./
COPY                --chown=strapi:nodejs tsconfig.json    ./
COPY                --chown=strapi:nodejs favicon.png      ./
COPY                --chown=strapi:nodejs favicon.ico      ./

RUN echo '// production placeholder' > placeholder.ts \
 && chown strapi:nodejs placeholder.ts

# Répertoires de données persistantes (montés via Docker volumes au runtime)
RUN mkdir -p .tmp public/uploads database/migrations \
 && chown -R strapi:nodejs .tmp public/uploads database

USER strapi

EXPOSE 1337

# 127.0.0.1 et non localhost : sous Alpine, localhost peut être résolu en IPv6
# (::1) alors que Strapi écoute en IPv4, ce qui rendait le conteneur « unhealthy ».
HEALTHCHECK --interval=30s --timeout=10s --start-period=90s --retries=3 \
  CMD wget -qO- http://127.0.0.1:1337/_health || exit 1

CMD ["node_modules/.bin/strapi", "start"]
