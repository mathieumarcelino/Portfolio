# [👋 Portfolio](https://mathi3u.com/)

![Version](https://img.shields.io/badge/Version-0.1.0-blueviolet)
![Langage](https://img.shields.io/badge/Langage-TypeScript-1d50de)
![Framework](https://img.shields.io/badge/Framework-Astro-fa8925)
![CMS](https://img.shields.io/badge/CMS-Strapi-4945ff)
![Taille](https://img.shields.io/badge/Taille-3Mo-f12222)
![Open Source](https://badges.frapsoft.com/os/v2/open-source.svg?v=103)

Mon portfolio de développeur : un site statique généré avec Astro, dont tout le contenu
(profil, expériences, projets, traductions) vient d'un CMS Strapi interrogé uniquement au build.

Le projet est accessible en ligne sur **[mathi3u.com](https://mathi3u.com/)**.

<p align="center">
	<img src="resources/misc/thumbnail.png" width="750">
</p>

## 📋 Sommaire

* **[📋 Sommaire](#-sommaire)**
* **[🛠️ Installation](#%EF%B8%8F-installation)**
	* [📦 Dépendances](#-dépendances)
	* [🚀 Lancement](#-lancement)
* **[🙏 Crédits](#-crédits)**

## 🛠️ Installation

### 📦 Dépendances

Node ≥ 22.23.4 (lu dans `.nvmrc` par `nvm use`), puis les dépendances du site et du CMS

```console
$ nvm use
$ npm ci
$ cd cms && npm ci
```

### 🚀 Lancement

Lancer le CMS Strapi (dossier `cms/`), puis créer un compte admin et un jeton API sur
**[http://localhost:1337/admin](http://localhost:1337/admin)**

```console
$ cd cms && cp .env.example .env
$ npm run develop
```

Lancer le site, après avoir renseigné le jeton (`STRAPI_TOKEN`) dans `.env`

```console
$ cp .env.exemple .env
$ npm run dev
```

Le site est alors accessible sur **[http://localhost:4321](http://localhost:4321)**.

Sans CMS, le site peut être construit à partir de données fictives, et testé

```console
$ npm run build:fixtures && npm run preview
$ npm run lint && npm run check && npm test
```

## 🙏 Crédits

* [**Mathieu Marcelino**](https://github.com/mathieumarcelino) — créateur du projet.
