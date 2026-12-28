import { defineApp } from '@strapi/strapi';

const PUBLIC_ACTIONS = [
  'api::personal-detail.personal-detail.find',
  'api::technology.technology.find',
  'api::technology.technology.findOne',
  'api::project.project.find',
  'api::project.project.findOne',
  'api::education.education.find',
  'api::education.education.findOne',
  'api::contact.contact.create',
  'api::visit.visit.create',
];

async function ensurePublicPermissions(strapi: Parameters<NonNullable<Parameters<typeof defineApp>[0]['bootstrap']>>[0]['strapi']) {
  const publicRole = await strapi.db
    .query('plugin::users-permissions.role')
    .findOne({ where: { type: 'public' } });

  if (!publicRole) {
    strapi.log.warn('Users & Permissions public role not found; skipping permission bootstrap.');
    return;
  }

  for (const action of PUBLIC_ACTIONS) {
    const existing = await strapi.db
      .query('plugin::users-permissions.permission')
      .findOne({
        where: {
          action,
          role: publicRole.id,
        },
      });

    if (!existing) {
      await strapi.db.query('plugin::users-permissions.permission').create({
        data: {
          action,
          role: publicRole.id,
        },
      });
    }
  }
}

export default defineApp({
  register(/* { strapi } */) {},

  async bootstrap({ strapi }) {
    await ensurePublicPermissions(strapi);
  },
});
