import path from "path";
import type { CollectionConfig } from "payload";

export const Media: CollectionConfig = {
  slug: "media",
  access: {
    read: () => true,
  },
  upload: {
    staticDir: path.resolve(process.cwd(), "media"),
    mimeTypes: ["image/*"],
    imageSizes: [
      { name: "thumbnail", width: 245, height: undefined },
      { name: "small", width: 500, height: undefined },
      { name: "medium", width: 750, height: undefined },
      { name: "large", width: 1000, height: undefined },
    ],
  },
  fields: [
    {
      name: "alt",
      type: "text",
    },
  ],
};

