# Guide de déploiement — Portfolio CMS (Strapi 5 + Docker + Nginx Proxy Manager)

## Prérequis

- Ubuntu 24.04 LTS
- Docker Engine ≥ 26 et Docker Compose v2 installés
- Nginx Proxy Manager opérationnel sur le même VPS
- Domaine `cms.mathi3u.com` pointant sur l'IP du VPS


---

## 1. Préparer le serveur

```bash
# Mettre à jour le système
sudo apt update && sudo apt upgrade -y

# Installer Docker si ce n'est pas déjà fait
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
newgrp docker

```

---

## 2. Déployer le projet

```bash
# Cloner le projet
git clone <URL_DU_REPO> /opt/portfolio-cms
cd /opt/portfolio-cms

# Créer le fichier .env à partir de l'exemple
cp .env.example .env
```

Générer des secrets uniques et renseigner le fichier `.env` :

```bash
# Générer chaque secret (répéter pour chaque variable)
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

# APP_KEYS : 4 valeurs séparées par des virgules
# API_TOKEN_SALT, ADMIN_JWT_SECRET, TRANSFER_TOKEN_SALT, JWT_SECRET, ENCRYPTION_KEY : 1 valeur chacun
nano .env
```

Lancer les conteneurs :

```bash
docker compose up -d --build
docker compose logs -f   # Vérifier le démarrage (attendre ~90s)
```

---

## 3. Configurer Nginx Proxy Manager

Dans l'interface de Nginx Proxy Manager (`http://<IP_VPS>:81`) :

1. **Proxy Hosts → Add Proxy Host**
2. **Domain Names** : `cms.mathi3u.com`
3. **Scheme** : `http` — **Forward Hostname** : `portfolio-cms` — **Port** : `1337`
4. **SSL → Request a new SSL certificate** (Let's Encrypt, activer "Force SSL")
5. **Advanced → Custom Nginx Configuration** : ajouter les lignes suivantes pour propager les headers de proxy :

```nginx
proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Forwarded-Host  $host;
proxy_set_header X-Real-IP         $remote_addr;
```

> Le `proxy: true` dans `config/server.ts` fait que Strapi fait confiance à ces headers.
> L'URL publique `https://cms.mathi3u.com` sera correctement utilisée pour les tokens et uploads.

---

## 4. Structure des données persistantes

| Volume Docker       | Chemin dans le conteneur   | Contenu                     |
|---------------------|----------------------------|-----------------------------|
| `sqlite_data`       | `/app/.tmp/`               | Fichier `data.db` (SQLite)  |
| `uploads_data`      | `/app/public/uploads/`     | Médias uploadés             |

Localisation physique sur le VPS :

```bash
docker volume inspect portfolio-cms_sqlite_data
# → "Mountpoint": "/var/lib/docker/volumes/portfolio-cms_sqlite_data/_data"
```

---

## 5. Maintenance & Backup

### Sauvegarde à chaud

```bash
# Sauvegarde manuelle (crée ./backups/strapi_YYYYMMDD_HHMMSS.db)
./scripts/backup.sh

# Variables d'environnement optionnelles
BACKUP_DIR=/mnt/backups KEEP_DAYS=60 ./scripts/backup.sh
```

Automatiser avec cron (sauvegarde quotidienne à 3h) :

```bash
crontab -e
# Ajouter :
0 3 * * * cd /opt/portfolio-cms && ./scripts/backup.sh >> /var/log/strapi-backup.log 2>&1
```

### Restauration après crash

```bash
# Lister les backups disponibles
ls -lh ./backups/

# Restaurer (arrête et redémarre le conteneur automatiquement)
./scripts/restore.sh ./backups/strapi_20260415_120000.db
```

---

## 6. Opérations courantes

```bash
# Mise à jour de l'application
git pull
docker compose up -d --build
docker compose logs -f

# Voir les logs en temps réel
docker compose logs -f strapi

# Redémarrage simple
docker compose restart strapi

# Arrêt complet (données conservées dans les volumes)
docker compose down

# Arrêt + suppression des volumes (⚠ irréversible)
docker compose down -v
```
