# Déploiement sur le VPS

Tout le site tourne depuis **un seul dossier** (`~/Portfolio`, ce dépôt), **un seul `docker-compose.yml`** et **une seule commande** :

```bash
cd ~/Portfolio && ./deploy/deploy.sh
```

```
docker-compose.yml (projet « portfolio », réseau « proxy » partagé avec Nginx Proxy Manager)
├─ cms                → conteneur portfolio-cms : Strapi, image ghcr.io/mathieumarcelino/portfolio-cms
│                        (construite par GitHub Actions), base SQLite et fichiers envoyés dans
│                        les volumes portfoliocms_sqlite_data et portfoliocms_uploads_data
├─ portfolio-app      → le site (Astro → nginx), construit sur le VPS en lisant Strapi
└─ portfolio-webhook  → reconstruit portfolio-app à chaque « Publier » dans Strapi
```

Nginx Proxy Manager joint `portfolio-cms:1337` (cms.mathi3u.com), `portfolio-app:80` (mathi3u.com) et `portfolio-webhook:9000` (mathi3u.com/hooks/).

## 1. Fichiers de configuration (jamais versionnés)

| Fichier | Contenu | Modèle |
|---|---|---|
| `~/Portfolio/.env` | `STRAPI_URL`, `STRAPI_TOKEN` (voir ci-dessous), `WEBHOOK_SECRET`, options | `.env.exemple` |
| `~/Portfolio/cms/.env` | Secrets Strapi (`APP_KEYS`, `JWT_SECRET`…), `PUBLIC_URL` | `cms/.env.example` |

### Token Strapi du site

Le build lit Strapi avec `STRAPI_TOKEN`. Type de token à créer dans **Settings → API Tokens** :

- **Custom** (recommandé) avec, pour chaque type de contenu affiché (Profile, Link, Translation, Experience, Education, Project, Language, Skill category), les droits `find` (et `findOne` quand il existe), **plus** `Internationalization → listLocales`.
- **Read-only ne suffit pas** : il lit les contenus mais pas la liste des langues (`/api/i18n/locales`), et le build échoue (403).
- **À chaque nouveau type de contenu**, ajouter ses droits `find` au token Custom, sinon Strapi répond 403 et le build échoue (avec un token Full access, rien à faire, mais il donne aussi l'écriture).

## 2. Bascule depuis l'ancien déploiement (une seule fois)

Avant ce changement, le CMS tournait depuis **`/root/PortfolioCMS`** (projet Compose `portfoliocms`), avec son propre `docker-compose.yml`. Le nouveau déploiement **réutilise ses volumes par leur nom exact** : aucune donnée n'est copiée ni recréée. Le site reste en ligne pendant toute l'opération ; seul l'admin Strapi est indisponible une trentaine de secondes.

Ces informations se retrouvent avec :

```bash
docker inspect portfolio-cms --format '{{index .Config.Labels "com.docker.compose.project.working_dir"}} {{range .Mounts}}{{.Name}} {{end}}'
# /root/PortfolioCMS portfoliocms_sqlite_data portfoliocms_uploads_data
```

```bash
cd ~/Portfolio
git pull

# 1. Reprendre les secrets du CMS actuel
cp /root/PortfolioCMS/.env cms/.env

# 2. Vérifier le nom des volumes du CMS
docker volume ls | grep portfoliocms
#    attendu : portfoliocms_sqlite_data et portfoliocms_uploads_data (valeurs par défaut)
#    (sinon, renseigner CMS_DB_VOLUME et CMS_UPLOADS_VOLUME dans .env)

# 3. Sauvegarder (le CMS actuel tourne encore)
./deploy/deploy.sh --backup-only
ls -la backups/

# 4. Arrêter l'ancien CMS — SANS -v, pour garder les volumes
cd /root/PortfolioCMS && docker compose down && cd ~/Portfolio

# 5. Déployer
./deploy/deploy.sh --no-pull
```

**Vérifier** : `docker ps` montre `portfolio-cms` en *healthy*, l'admin https://cms.mathi3u.com/admin accepte ta connexion et affiche ton contenu, https://mathi3u.com est à jour.

**En cas de problème à l'étape 5 ou après**, revenir à l'ancien déploiement (les volumes ne sont pas touchés) :

```bash
cd ~/Portfolio && docker compose rm -sf cms
cd /root/PortfolioCMS && docker compose up -d
```

Une fois le nouveau déploiement validé (quelques jours), `/root/PortfolioCMS` peut être supprimé et l'ancien dépôt GitHub `PortfolioCMS` archivé.

Garde-fous de `deploy.sh` :
- si le conteneur `portfolio-cms` appartient encore à l'ancien projet, il s'arrête et indique la commande de l'étape 4 ;
- si un volume du CMS est introuvable, il s'arrête au lieu d'en créer un vide (option `--init` réservée à une toute première installation).

## 3. Déployer

```bash
./deploy/deploy.sh             # sauvegarde, git pull, CMS, site
./deploy/deploy.sh --no-pull   # sans git pull
./deploy/deploy.sh --backup-only
```

Étapes : vérifications → **sauvegarde de la base et des fichiers envoyés** → `git pull` → téléchargement de la dernière image du CMS et redémarrage s'il a changé → attente de son état *healthy* → reconstruction du site et du récepteur → suppression des images orphelines.

Si le CMS ne devient pas *healthy*, le site n'est pas reconstruit et le script indique comment revenir en arrière.

**Revenir à une version précédente du CMS** : chaque image publiée porte l'étiquette `sha-<commit>` (liste dans *Packages → portfolio-cms* sur GitHub).

```bash
CMS_IMAGE_TAG=sha-1a2b3c4 ./deploy/deploy.sh --no-pull
```

## 4. Sauvegardes et restauration

Chaque déploiement sauvegarde dans `~/Portfolio/backups/` :
- `cms-db-<date>.db.gz` : la base SQLite, copiée de façon cohérente même pendant que Strapi écrit (API de sauvegarde de SQLite) ;
- `cms-uploads-<date>.tar.gz` : les fichiers envoyés dans Strapi.

Les 14 dernières de chaque type sont conservées (`BACKUP_KEEP` pour changer). Elles restent sur le VPS : pour une vraie sécurité, les copier régulièrement ailleurs.

```bash
./deploy/restore-cms.sh backups/cms-db-20261130-120000.db.gz
```

La restauration demande confirmation, sauvegarde d'abord la base actuelle, remplace la base (journaux SQLite compris) et redémarre le CMS. Les fichiers envoyés se restaurent à la main depuis l'archive si besoin.

## 5. Tâches planifiées

En root (`crontab -e`) :

```cron
# Dimanche 4 h : images orphelines et cache de build de plus de 7 jours
0 4 * * 0  docker image prune -f && docker builder prune -f --filter until=168h >> /var/log/docker-prune.log 2>&1

# Le 1er du mois à 5 h : reconstruction du site, pour mettre à jour la durée
# du poste en cours (calculée au build) même sans publication dans Strapi
0 5 1 * *  docker exec portfolio-webhook /usr/local/bin/trigger.sh
```

- **Nettoyage** : `deploy.sh` supprime les images orphelines, mais les rebuilds déclenchés par Strapi en créent aussi.
- **Rebuild mensuel** : le site est statique, donc la durée d'un poste en cours (« 3 ans et 2 mois ») est figée à la date du dernier build. La tâche passe par le même mécanisme qu'une publication Strapi (regroupement des demandes, un seul build à la fois, site en ligne inchangé si le build échoue), sans secret ni passage par Nginx Proxy Manager. Elle est décalée d'une heure par rapport au nettoyage du dimanche, pour ne jamais tomber en même temps. Le résultat apparaît dans `docker logs portfolio-webhook` (`site mis à jour` ou `ÉCHEC du build`). Tester une fois à la main : `docker exec portfolio-webhook /usr/local/bin/trigger.sh && docker logs -f portfolio-webhook`.

Ne jamais utiliser `docker system prune --volumes` ni `docker volume prune` : ils supprimeraient la base du CMS s'il est arrêté à ce moment-là.

---

## 6. Rebuild automatique à la publication Strapi

Quand tu cliques sur **« Publier »** dans Strapi, le site est régénéré et mis en ligne automatiquement, en général en moins d'une minute.

```
Strapi (Publier / Dépublier / Supprimer)
  └─ POST https://mathi3u.com/hooks/rebuild  + en-tête X-Webhook-Secret
       └─ Nginx Proxy Manager ─► portfolio-webhook:9000 (réseau Docker « proxy »)
            └─ attend 30 s pour regrouper les publications rapprochées
                 └─ docker compose build portfolio-app && docker compose up -d portfolio-app
                      └─ si le build échoue, la version en ligne reste inchangée
```

Le CMS n'est jamais touché par un rebuild : seul `portfolio-app` est reconstruit.

**Pourquoi une URL publique ?** En production, Strapi refuse d'enregistrer un webhook dont l'adresse se résout en IP privée (protection contre les requêtes vers le réseau interne, sans option pour la désactiver). L'URL interne `http://portfolio-webhook:9000` est donc refusée : on passe par Nginx Proxy Manager. Le conteneur ne publie toujours aucun port sur l'hôte. Seul NPM le joint, et chaque requête doit porter le secret.

### Secret partagé

```bash
openssl rand -hex 32   # à mettre dans WEBHOOK_SECRET (.env) et dans l'en-tête du webhook Strapi
```

Sans `WEBHOOK_SECRET` (ou avec moins de 32 caractères), `docker compose` refuse de démarrer et indique la commande pour en générer un.

### Exposer le récepteur via Nginx Proxy Manager

**Proxy Hosts → `mathi3u.com` → Edit → Custom Locations → Add location**

| Champ | Valeur |
|---|---|
| Define location | `/hooks/` |
| Scheme | `http` |
| Forward Hostname / IP | `portfolio-webhook` |
| Forward Port | `9000` |

Vérifier depuis n'importe où (sans secret, la requête doit être refusée) :

```bash
curl -s -o /dev/null -w "%{http_code}\n" -X POST https://mathi3u.com/hooks/rebuild   # 403
```

### Configuration dans l'admin Strapi

**Settings → Webhooks → Create new webhook**

| Champ | Valeur |
|---|---|
| Name | `Rebuild portfolio` |
| Url | `https://mathi3u.com/hooks/rebuild` |
| Headers | clé `X-Webhook-Secret`, valeur : le `WEBHOOK_SECRET` du `.env` |
| Events | **Entry** : `Publish`, `Unpublish`, `Delete` · **Media** : `Update`, `Delete` |

Ne coche **pas** `Entry: Create` ni `Entry: Update` : ces événements partent à chaque enregistrement de brouillon et déclencheraient des rebuilds inutiles. Le bouton **Trigger** permet de tester (logs : `docker logs -f portfolio-webhook`).

### Au quotidien

| Besoin | Commande |
|---|---|
| Publier du contenu | Rien à faire : « Publier » dans Strapi |
| Suivre les rebuilds | `docker logs -f portfolio-webhook` |
| Forcer un rebuild du contenu | `docker exec portfolio-webhook /usr/local/bin/trigger.sh` |
| Déployer une nouvelle version du code | `./deploy/deploy.sh` |

Un clic sur « Publier » ne fait **pas** de `git pull` : il régénère le contenu avec le code déjà déployé.

### Dépannage

| Symptôme | Cause probable |
|---|---|
| Strapi indique un échec du webhook (403) | `X-Webhook-Secret` différent du `WEBHOOK_SECRET` du `.env` |
| Strapi n'arrive pas à joindre l'URL (502/504) | `portfolio-webhook` arrêté, ou custom location `/hooks/` absente dans NPM |
| « Url is not supported because it isn't reachable over the public internet » | URL interne saisie : utiliser `https://mathi3u.com/hooks/rebuild` |
| `ÉCHEC du build` dans les logs | Lire les lignes juste au-dessus : Strapi injoignable, token refusé (401/403), erreur de données… Le site en ligne n'a pas changé. |
| Le site ne reflète pas une modification | Contenu enregistré mais pas **publié**, ou événement non coché dans le webhook |

### Sécurité

- L'URL est publique : toute la protection repose sur le secret (64 caractères hexadécimaux, transmis en HTTPS). Sans lui, la réponse est 403 et rien n'est déclenché. Si le secret a pu être vu (capture d'écran, partage…), régénère-le.
- `portfolio-webhook` monte `/var/run/docker.sock` pour lancer le build : c'est un accès équivalent à root sur l'hôte. Il ne publie aucun port, n'est joint que par NPM, exige le secret, et n'exécute qu'une seule action (rebuild de `portfolio-app`), sans aucun paramètre venant de la requête.
- Pour changer le secret : nouvelle valeur dans `.env`, puis `docker compose up -d portfolio-webhook`, et mise à jour de l'en-tête dans Strapi.
- Le token Strapi est transmis au build comme secret BuildKit : il n'apparaît ni dans le site, ni dans l'image, ni dans son historique.
