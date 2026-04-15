# ── Stage 1 : Installation des dépendances de production ─────────────────────
FROM node:20-alpine AS deps

WORKDIR /app

# Outils de compilation nécessaires pour better-sqlite3 (module natif)
RUN apk add --no-cache python3 make g++

COPY package*.json ./
RUN npm install --omit=dev --no-fund --no-audit


# ── Stage 2 : Build complet (TypeScript + Admin Panel) ───────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

RUN apk add --no-cache python3 make g++

COPY package*.json ./
RUN npm install --no-fund --no-audit

COPY . .
RUN npm run build


# ── Stage 3 : Image de production finale ─────────────────────────────────────
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

# Utilisateur non-root dédié (sécurité)
RUN addgroup -g 1001 -S nodejs \
 && adduser  -S strapi -u 1001 -G nodejs

# Artefacts de production uniquement
COPY --from=deps    --chown=strapi:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=strapi:nodejs /app/dist        ./dist
COPY --from=builder --chown=strapi:nodejs /app/public      ./public
COPY                --chown=strapi:nodejs package.json     ./
# tsconfig.json requis : Strapi l'utilise pour détecter un projet TypeScript
# et résoudre distDir → /app/dist (sinon il cherche les configs dans /app/config/)
COPY                --chown=strapi:nodejs tsconfig.json    ./
# placeholder.ts requis : l'utilitaire @strapi/typescript-utils appelle
# ts.getParsedCommandLineOfConfigFile() au démarrage. Sans aucun fichier .ts,
# TypeScript émet TS18003 et process.exit(1) est appelé avant le démarrage.
RUN echo '// production placeholder' > placeholder.ts \
 && chown strapi:nodejs placeholder.ts

# Répertoires de données persistantes (montés via Docker volumes au runtime)
RUN mkdir -p .tmp public/uploads \
 && chown -R strapi:nodejs .tmp public/uploads

USER strapi

EXPOSE 1337

# Health check via l'endpoint natif de Strapi
HEALTHCHECK --interval=30s --timeout=10s --start-period=90s --retries=3 \
  CMD wget -qO- http://localhost:1337/_health || exit 1

CMD ["node_modules/.bin/strapi", "start"]
