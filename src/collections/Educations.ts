import type { CollectionConfig } from "payload";
import { makeAssignNextOrderHook } from "@/lib/order";

export const Educations: CollectionConfig = {
  slug: "educations",
  admin: {
    useAsTitle: "course",
    defaultColumns: ["school", "course", "start_date", "end_date", "order"],
  },
  access: {
    read: () => true,
  },
  defaultSort: "order",
  hooks: {
    beforeChange: [makeAssignNextOrderHook("educations")],
  },
  fields: [
    {
      name: "school",
      type: "text",
      required: true,
    },
    {
      name: "course",
      type: "text",
      required: true,
    },
    {
      name: "start_date",
      type: "text",
      required: true,
    },
    {
      name: "end_date",
      type: "text",
      required: true,
    },
    {
      name: "note",
      type: "textarea",
      admin: {
        description: "Supports HTML or Markdown (sanitized safely on render).",
      },
    },
    {
      name: "order",
      type: "number",
      defaultValue: 0,
      admin: {
        position: "sidebar",
      },
    },
  ],
};

