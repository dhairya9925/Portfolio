import type { CollectionBeforeChangeHook } from "payload";

export function makeAssignNextOrderHook(
  collection: "technologies" | "projects" | "educations"
): CollectionBeforeChangeHook {
  return async ({ data, operation, req }) => {
    if (operation !== "create" || !data) return data;
    if (typeof data.order === "number" && data.order > 0) return data;

    const latest = await req.payload.find({
      collection,
      sort: "-order",
      limit: 1,
      depth: 0,
      overrideAccess: true,
    });

    const currentMax =
      typeof latest.docs[0]?.order === "number" ? latest.docs[0].order : 0;
    return {
      ...data,
      order: currentMax + 1,
    };
  };
}

