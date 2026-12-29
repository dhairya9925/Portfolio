import type { CollectionConfig } from "payload";
import { makeAssignNextOrderHook } from "@/lib/order";

export const Technologies: CollectionConfig = {
  slug: "technologies",
  admin: {
    useAsTitle: "technology",
    defaultColumns: ["technology", "category", "order"],
  },
  access: {
    read: () => true,
  },
  defaultSort: "order",
  hooks: {
    beforeChange: [makeAssignNextOrderHook("technologies")],
  },
  fields: [
    {
      name: "technology",
      type: "text",
      required: true,
      unique: true,
    },
    {
      name: "category",
      type: "select",
      required: true,
      options: [
        { label: "Language", value: "Language" },
        { label: "Framework/Library", value: "Framework/Library" },
        { label: "Dev Tool", value: "Dev Tool" },
        { label: "Database", value: "Database" },
      ],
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

