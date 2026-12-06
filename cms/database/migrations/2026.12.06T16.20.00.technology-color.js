'use strict';

// Technology (table languages) : boxColor et textColor sont remplacés par un
// seul champ color. Les migrations passent avant la synchronisation du
// schéma, qui supprime les anciennes colonnes : on crée color et on y copie
// boxColor (la couleur des tuiles) tant qu'elle existe encore.
module.exports = {
  async up(knex) {
    const hasBox = await knex.schema.hasColumn('languages', 'box_color');
    if (!hasBox) return;
    if (!(await knex.schema.hasColumn('languages', 'color'))) {
      await knex.schema.alterTable('languages', (table) => {
        table.string('color');
      });
    }
    await knex('languages').whereNull('color').update({ color: knex.ref('box_color') });
  },
};
