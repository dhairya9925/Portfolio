import type { CollectionConfig } from "payload";

export const Visits: CollectionConfig = {
  slug: "visits",
  admin: {
    useAsTitle: "ip",
    defaultColumns: ["ip", "city", "country", "device_type", "browser", "path", "visited_at"],
  },
  access: {
    // Private to authenticated Payload Admin users; public tracking goes via /api/track-visit
    create: ({ req }) => Boolean(req.user),
    read: ({ req }) => Boolean(req.user),
    update: ({ req }) => Boolean(req.user),
    delete: ({ req }) => Boolean(req.user),
  },
  defaultSort: "-visited_at",
  fields: [
    { name: "ip", type: "text", required: true },
    { name: "city", type: "text" },
    { name: "region", type: "text" },
    { name: "country", type: "text" },
    { name: "country_code", type: "text" },
    { name: "isp", type: "text" },
    { name: "latitude", type: "number" },
    { name: "longitude", type: "number" },
    { name: "timezone", type: "text" },
    { name: "path", type: "text" },
    { name: "referrer", type: "text" },
    { name: "user_agent", type: "textarea" },
    {
      name: "device_type",
      type: "select",
      defaultValue: "Unknown",
      options: [
        { label: "Desktop", value: "Desktop" },
        { label: "Mobile", value: "Mobile" },
        { label: "Tablet", value: "Tablet" },
        { label: "Bot", value: "Bot" },
        { label: "Unknown", value: "Unknown" },
      ],
    },
    { name: "browser", type: "text" },
    { name: "os", type: "text" },
    { name: "visited_at", type: "date" },
  ],
};

