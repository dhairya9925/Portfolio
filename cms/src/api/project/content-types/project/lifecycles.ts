import { assignNextOrder } from '../../../../utils/order';

export default {
  async beforeCreate(event: { params: { data: Record<string, unknown> } }) {
    await assignNextOrder(strapi, 'api::project.project', event.params.data);
  },
};

