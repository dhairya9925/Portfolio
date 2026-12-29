import type { CollectionConfig } from "payload";
import { sendEmailNotification } from "@/lib/mailer";

export const Contacts: CollectionConfig = {
  slug: "contacts",
  admin: {
    useAsTitle: "name",
    defaultColumns: ["name", "email", "createdAt"],
  },
  access: {
    create: ({ req }) => Boolean(req.user),
    read: ({ req }) => Boolean(req.user),
    update: ({ req }) => Boolean(req.user),
    delete: ({ req }) => Boolean(req.user),
  },
  hooks: {
    afterChange: [
      ({ doc, operation }) => {
        if (operation !== "create") return doc;
        if (process.env.DISABLE_CONTACT_EMAIL === "true") {
          console.info("[contacts] DISABLE_CONTACT_EMAIL=true — skipping email.");
          return doc;
        }
        const name = String(doc?.name || "Unknown");
        const email = String(doc?.email || "unknown@example.com");
        const message = String(doc?.message || "");
        void sendEmailNotification({
          subject: `New Portfolio Contact from ${name}`,
          text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
        });
        return doc;
      },
    ],
  },
  fields: [
    { name: "name", type: "text", required: true },
    { name: "email", type: "email", required: true },
    { name: "message", type: "textarea", required: true },
  ],
};

