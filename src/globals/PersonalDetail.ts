import type { GlobalConfig } from "payload";

export const PersonalDetail: GlobalConfig = {
  slug: "personal-detail",
  label: "Personal Detail",
  access: {
    read: () => true,
  },
  fields: [
    { name: "full_name", type: "text", defaultValue: "Dhairya" },
    { name: "email", type: "email" },
    { name: "contact", type: "text" },
    {
      name: "bio",
      type: "textarea",
      admin: {
        description: "Supports HTML or Markdown (sanitized safely on render).",
      },
    },
    { name: "tag_line", type: "text" },
    { name: "address", type: "text" },
    { name: "github", type: "text" },
    { name: "linkedin", type: "text" },
    { name: "twitter", type: "text" },
    {
      name: "profile_image",
      type: "upload",
      relationTo: "media",
    },
    { name: "resume_url", type: "text" },
    {
      type: "row",
      fields: [
        { name: "projects_completed", type: "number", min: 0 },
        { name: "years_of_experience", type: "number", min: 0 },
        { name: "clients", type: "number", min: 0 },
      ],
    },
  ],
};

