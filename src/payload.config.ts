import { sqliteAdapter } from "@payloadcms/db-sqlite";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import path from "path";
import { buildConfig } from "payload";
import sharp from "sharp";
import { fileURLToPath } from "url";

import { Users } from "./collections/Users";
import { Media } from "./collections/Media";
import { Technologies } from "./collections/Technologies";
import { Projects } from "./collections/Projects";
import { Educations } from "./collections/Educations";
import { Contacts } from "./collections/Contacts";
import { Visits } from "./collections/Visits";
import { PersonalDetail } from "./globals/PersonalDetail";
import { migrations } from "./migrations";

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [Users, Media, Technologies, Projects, Educations, Contacts, Visits],
  globals: [PersonalDetail],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || "",
  typescript: {
    outputFile: path.resolve(dirname, "payload-types.ts"),
  },
  db: sqliteAdapter({
    client: {
      url: process.env.DATABASE_URI || "file:./data/portfolio.db",
    },
    prodMigrations: migrations,
  }),
  sharp,
  plugins: [],
});

