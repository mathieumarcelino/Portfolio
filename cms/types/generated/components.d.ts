import type { Schema, Struct } from '@strapi/strapi';

export interface LinkLink extends Struct.ComponentSchema {
  collectionName: 'components_link_links';
  info: {
    displayName: 'Link';
    icon: 'link';
  };
  attributes: {
    name: Schema.Attribute.String;
    url: Schema.Attribute.String;
  };
}

export interface SettingsSection extends Struct.ComponentSchema {
  collectionName: 'components_settings_sections';
  info: {
    description: "Affichage d'une section de l'accueil : la section enti\u00E8re, ou seulement son titre.";
    displayName: 'Section';
    icon: 'layout';
  };
  attributes: {
    showTitle: Schema.Attribute.Boolean &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<true>;
    visible: Schema.Attribute.Boolean &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<true>;
  };
}

declare module '@strapi/strapi' {
  export module Public {
    export interface ComponentSchemas {
      'link.link': LinkLink;
      'settings.section': SettingsSection;
    }
  }
}
