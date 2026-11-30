import type { Schema, Struct } from '@strapi/strapi';

export interface AchievementAchievement extends Struct.ComponentSchema {
  collectionName: 'components_achievement_achievements';
  info: {
    displayName: 'Achievement';
    icon: 'bulletList';
  };
  attributes: {
    value: Schema.Attribute.String;
  };
}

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

declare module '@strapi/strapi' {
  export module Public {
    export interface ComponentSchemas {
      'achievement.achievement': AchievementAchievement;
      'link.link': LinkLink;
    }
  }
}
