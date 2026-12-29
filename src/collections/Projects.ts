import type { CollectionConfig } from "payload";
import { makeAssignNextOrderHook } from "@/lib/order";

export const Projects: CollectionConfig = {
  slug: "projects",
  admin: {
    useAsTitle: "title",
    defaultColumns: ["title", "project_type", "order"],
  },
  access: {
    read: () => true,
  },
  defaultSort: "order",
  hooks: {
    beforeChange: [makeAssignNextOrderHook("projects")],
  },
  fields: [
    {
      name: "title",
      type: "text",
      required: true,
    },
    {
      name: "description",
      type: "textarea",
    },
    {
      name: "project_type",
      type: "select",
      required: true,
      options: [
        { label: "Hobby", value: "Hobby" },
        { label: "Professional", value: "Professional" },
        { label: "Open Source", value: "Open Source" },
      ],
    },
    {
      name: "live_link",
      type: "text",
    },
    {
      name: "github_link",
      type: "text",
    },
    {
      name: "cover_photo",
      type: "upload",
      relationTo: "media",
    },
    {
      name: "tech_stack",
      type: "relationship",
      relationTo: "technologies",
      hasMany: true,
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

