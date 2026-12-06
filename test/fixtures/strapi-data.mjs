// Données fictives au format de l'API Strapi 5, utilisées par les tests
// unitaires et par le faux Strapi (test/mock-strapi.mjs) pour construire le
// site sans CMS réel ni secret (CI). Chaque cas délicat y est représenté.

export const locales = [
  { id: 1, code: 'fr', name: 'Français', isDefault: true },
  { id: 2, code: 'en', name: 'English', isDefault: false },
];

const avatar = { url: '/uploads/avatar.png', width: 400, height: 400, mime: 'image/png' };

export const profiles = {
  fr: {
    firstName: 'Camille',
    lastName: 'Martin',
    job: 'Développeuse Full-Stack',
    email: 'camille@example.com',
    // Gras, lien, deux paragraphes et du HTML brut (doit être échappé)
    description:
      'Développeuse **web** basée à [Lyon](https://fr.wikipedia.org/wiki/Lyon).\n\nToujours curieuse. <script>alert(1)</script>',
    image: avatar,
    // Sans protocole : https:// est ajouté
    cvUrl: 'cv.example.com',
  },
  en: {
    firstName: 'Camille',
    lastName: 'Martin',
    job: 'Full-Stack Developer',
    email: 'camille@example.com',
    description: 'Web developer based in Lyon.',
    image: avatar,
    // CV non renseigné en anglais : pas de ligne « Download my CV »
    cvUrl: null,
  },
};

export const links = [
  { name: 'GitHub', url: 'https://github.com/example' },
  { name: 'LinkedIn', url: 'https://linkedin.com/in/example' },
  // Réseau sans icône dédiée : icône générique
  { name: 'Mastodon', url: 'https://mastodon.social/@example' },
];

const frTranslations = {
  Projects: 'Projets',
  Experiences: 'Expériences',
  Education: 'Formations',
  Present: "Aujourd'hui",
  at: 'chez',
  Contact: 'Me contacter',
  CV: 'Télécharger mon CV',
  'Back to top': 'Revenir en haut',
  'meta.description': 'Portfolio de Camille Martin, développeuse full-stack.',
  'Skip to content': 'Aller au contenu',
  'opens in a new tab': 'nouvel onglet',
  'Choose language': 'Choisir la langue',
  'Dark theme': 'Thème sombre',
  'Page not found': 'Page introuvable',
  'Back to home': "Retour à l'accueil",
  Skills: 'Compétences',
  'All projects': 'Tous les projets',
  'Project details': 'Fiche projet',
  'Visit website': 'Voir le site',
  'Source code': 'Code',
  Technologies: 'Technologies',
  Year: 'Année',
  Website: 'Site',
  Gallery: 'Galerie',
  'Screenshot of': 'Capture de',
  'In development': 'En cours de développement',
  'In progress': 'En cours',
};

export const translations = {
  fr: Object.entries(frTranslations).map(([key, value]) => ({ key, value })),
  // Langue partiellement traduite : les autres clés retombent sur la clé
  en: [
    { key: 'Present', value: 'Present' },
    // Nom de domaine de compétences traduit (clé = nom saisi dans Strapi)
    { key: 'Outils', value: 'Tools' },
  ],
};

export const experiences = {
  fr: [
    {
      name: 'Développeuse Full-Stack',
      place: 'Acme',
      url: 'https://acme.example',
      detail: 'CDI',
      beginning: '2023-10-01',
      ending: null,
      isCurrent: true,
      isList: true,
      isYearly: false,
      achievements: [{ value: 'Refonte du site.' }, { value: "Création d'outils internes." }],
      logo: { url: '/uploads/acme.svg', width: 100, height: 50, mime: 'image/svg+xml' },
    },
    {
      name: 'Développeuse',
      place: 'Globex',
      url: null,
      // Détail facultatif : chaîne blanche, traitée comme absente
      detail: '  ',
      beginning: '2019-10-01',
      ending: '2023-09-01',
      isCurrent: false,
      isList: true,
      isYearly: false,
      achievements: [{ value: 'Tableaux de bord.' }],
      logo: null,
    },
  ],
  en: [],
};

export const educations = {
  fr: [
    {
      name: 'Master Informatique',
      place: 'Université Exemple',
      url: 'https://univ.example',
      detail: 'Bac+5',
      beginning: '2021-09-01',
      ending: '2023-06-01',
      isCurrent: false,
      isList: false,
      isYearly: true,
      achievements: [{ value: 'Architecture web' }, { value: 'Gestion de projet' }],
      logo: null,
    },
    {
      name: 'Licence Informatique',
      place: 'Université Exemple',
      url: null,
      // Détail facultatif : absent
      detail: null,
      beginning: '2018-09-01',
      ending: '2021-06-01',
      isCurrent: false,
      isList: false,
      isYearly: true,
      achievements: [],
      logo: null,
    },
  ],
  en: [],
};

export const projects = {
  fr: [
    {
      documentId: 'projet-alpha',
      name: 'Projet Alpha',
      // Slug commun aux langues (la version anglaise a un autre nom)
      slug: 'alpha',
      description: 'Application de démonstration.',
      // Projet en cours de développement
      inProgress: true,
      // Article : titres, liste, lien, image de la médiathèque (/uploads/…),
      // lien javascript: et HTML brut (neutralisés)
      content:
        "## Le projet\n\nUne application de **démonstration**.\n\n- Premier point\n- Second point\n\n![Écran principal](/uploads/alpha.png)\n\n[Documentation](https://docs.example.com) et [piège](javascript:alert(1)).\n\n<script>alert(1)</script>",
      gallery: [
        { url: '/uploads/alpha.png', width: 1200, height: 675, mime: 'image/png' },
        // Capture verticale : la galerie mélange les deux orientations
        { url: '/uploads/alpha-mobile.png', width: 450, height: 800, mime: 'image/png' },
      ],
      // Logo (SVG) et démo (champs communs aux langues dans Strapi, laissés
      // vides en anglais ici pour tester aussi l'image principale) : deux box
      // qui remplacent l'image sur la page
      logo: { url: '/uploads/acme.svg', width: 100, height: 50, mime: 'image/svg+xml' },
      demo: { url: '/uploads/alpha-mobile.png', width: 450, height: 800, mime: 'image/png' },
      date: '2025-06-01',
      // URL sans protocole, comme saisie dans Strapi
      url: 'alpha.example.com',
      github: [
        { name: 'Front', url: 'https://github.com/example/alpha' },
        { name: null, url: 'https://github.com/example/alpha-api' },
      ],
      languages: [
        // textColor n'est plus affiché (pastilles teintées, texte du thème)
        // Logo SVG de la techno : tuile de la page projet
        { name: 'Go', boxColor: '#00ADD8', textColor: '#ffffff', logo: { url: '/uploads/acme.svg', width: 100, height: 50, mime: 'image/svg+xml' } },
        { name: 'TypeScript', boxColor: '#3178C6', textColor: '#ffffff' },
      ],
      image: { url: '/uploads/alpha.png', width: 1200, height: 675, mime: 'image/png' },
    },
    {
      // Projet sans URL, image, article ni slug : page minimale, slug déduit du nom
      documentId: 'projet-beta',
      name: 'Projet Beta',
      slug: null,
      description: 'Projet sans site en ligne.',
      content: null,
      gallery: null,
      date: '2021-01-01',
      // URL facultative, laissée vide dans Strapi
      url: '',
      github: [],
      languages: [],
      image: null,
    },
  ],
  // Seul Alpha est traduit : Beta n'a pas de page en anglais
  en: [
    {
      documentId: 'projet-alpha',
      name: 'Project Alpha',
      slug: 'alpha',
      description: 'Demo application.',
      content: '## The project\n\nA demo application.',
      gallery: null,
      date: '2025-06-01',
      url: 'alpha.example.com',
      github: [],
      languages: [{ name: 'Go', boxColor: '#00ADD8', textColor: '#ffffff' }],
      image: { url: '/uploads/alpha.png', width: 1200, height: 675, mime: 'image/png' },
    },
  ],
};

// Domaines de la box Compétences, dans l'ordre renvoyé par l'API : domaines
// triés par order, technos dans l'ordre de la relation (glisser-déposer)
export const skillCategories = [
  {
    name: 'Front-end',
    order: 1,
    technologies: [
      // Logo SVG : publié tel quel, au-dessus du nom
      { name: 'React', boxColor: '#61DAFB', logo: { url: '/uploads/acme.svg', width: null, height: null, mime: 'image/svg+xml' } },
      { name: 'TypeScript', boxColor: '#3178C6' },
    ],
  },
  {
    name: 'Back-end',
    order: 2,
    technologies: [
      // Couleur presque noire : doit rester visible en thème sombre
      { name: 'Symfony', boxColor: '#1a1a1a' },
      { name: 'Go', boxColor: '#00ADD8' },
    ],
  },
  {
    name: 'Outils',
    order: 3,
    technologies: [
      { name: 'Docker', boxColor: '#2496ED' },
      // Couleur qui n'est pas un code hexadécimal : jamais insérée telle quelle
      { name: 'Git', boxColor: 'red;position:fixed' },
    ],
  },
  // Domaine sans techno publiée : masqué
  { name: 'Vide', order: 4, technologies: [] },
];

const collections = { experiences, educations, projects };

/** Réponse simulée de l'API Strapi pour une URL /api/... */
export function fixtureResponse(pathname, searchParams) {
  const path = pathname.replace(/^\/api\//, '');
  const locale = searchParams.get('locale') ?? 'fr';
  const list = (data) => ({
    status: 200,
    body: { data, meta: { pagination: { page: 1, pageSize: 100, pageCount: 1, total: data.length } } },
  });

  if (path === 'i18n/locales') return { status: 200, body: locales };
  if (path === 'profile') return profiles[locale] ? { status: 200, body: { data: profiles[locale], meta: {} } } : { status: 404, body: { error: 'not found' } };
  if (path === 'links') return list(links);
  if (path === 'translations') return list(translations[locale] ?? []);
  if (path === 'skill-categories') return list(skillCategories);
  if (path in collections) return list(collections[path][locale] ?? []);
  return { status: 404, body: { error: `route inconnue : ${path}` } };
}
