import type { Core } from '@strapi/strapi';

type OrderableUid =
  | 'api::technology.technology'
  | 'api::project.project'
  | 'api::education.education';

export async function assignNextOrder(
  strapi: Core.Strapi,
  uid: OrderableUid,
  data: Record<string, unknown>
): Promise<void> {
  if (typeof data.order === 'number' && data.order > 0) {
    return;
  }

  const latest = await strapi.db.query(uid).findMany({
    select: ['order'],
    orderBy: { order: 'desc' },
    limit: 1,
  });

  const maxOrder = typeof latest[0]?.order === 'number' ? latest[0].order : 0;
  data.order = maxOrder + 1;
}

