import "dotenv/config";
import fs from "fs";
import path from "path";
import { getPayload } from "payload";
import config from "../src/payload.config";

process.env.DISABLE_CONTACT_EMAIL = "true";

interface StrapiExport {
  personal_details: Array<Record<string, any>>;
  technologies: Array<Record<string, any>>;
  projects: Array<Record<string, any>>;
  projects_tech_stack_lnk: Array<{ project_id: number; technology_id: number; project_ord?: number }>;
  educations: Array<Record<string, any>>;
  contacts: Array<Record<string, any>>;
  visits: Array<Record<string, any>>;
  files: Array<Record<string, any>>;
  files_related_mph: Array<{
    file_id: number;
    related_id: number;
    related_type: string;
    field: string;
  }>;
}

const EXPORT_DIR = process.env.STRAPI_EXPORT_DIR || "";
const EXPORT_JSON = process.env.STRAPI_EXPORT_JSON || path.join(EXPORT_DIR, "export.json");
const UPLOADS_DIR = process.env.STRAPI_UPLOADS_DIR || path.join(EXPORT_DIR, "uploads");

if (!EXPORT_JSON || !fs.existsSync(EXPORT_JSON)) {
  console.error("Usage: STRAPI_EXPORT_DIR=/path/to/strapi-backup npx tsx scripts/migrate-from-strapi.ts");
  process.exit(1);
}

async function uploadMedia(
  payload: Awaited<ReturnType<typeof getPayload>>,
  fileRow: Record<string, any> | undefined,
  alt: string
): Promise<number | null> {
  if (!fileRow) return null;
  const filename = path.basename(String(fileRow.url || fileRow.name || ""));
  const diskPath = path.join(UPLOADS_DIR, filename);
  if (!filename || !fs.existsSync(diskPath)) {
    console.warn(`  ! Missing media file: ${diskPath}`);
    return null;
  }

  const existing = await payload.find({
    collection: "media",
    where: { alt: { equals: alt } },
    limit: 1,
    overrideAccess: true,
  });
  if (existing.docs[0]) {
    console.log(`  = Reusing existing media: ${alt} (id=${existing.docs[0].id})`);
    return existing.docs[0].id;
  }

  const created = await payload.create({
    collection: "media",
    data: { alt },
    filePath: diskPath,
    overrideAccess: true,
  });
  console.log(`  + Uploaded media: ${filename} -> ${created.url}`);
  return created.id;
}

async function main() {
  const data: StrapiExport = JSON.parse(fs.readFileSync(EXPORT_JSON, "utf-8"));
  const fileById = new Map(data.files.map((f) => [f.id, f]));

  const payload = await getPayload({ config });

  // 1. Technologies
  console.log("\n1. Migrating technologies...");
  const techIdMap = new Map<number, number>();
  for (const t of data.technologies) {
    const existing = await payload.find({
      collection: "technologies",
      where: { technology: { equals: t.technology } },
      limit: 1,
      overrideAccess: true,
    });
    if (existing.docs[0]) {
      techIdMap.set(t.id, existing.docs[0].id);
      console.log(`  = Skipping existing technology: ${t.technology}`);
      continue;
    }
    const created = await payload.create({
      collection: "technologies",
      data: {
        technology: t.technology,
        category: t.category,
        order: typeof t.order === "number" ? t.order : 0,
      },
      overrideAccess: true,
    });
    techIdMap.set(t.id, created.id);
    console.log(`  + Created technology: ${t.technology} (order=${t.order})`);
  }

  // 2. Personal Detail global
  console.log("\n2. Migrating personal-detail global...");
  const me = data.personal_details[0];
  if (me) {
    const profileLink = data.files_related_mph.find(
      (l) => l.related_type === "api::personal-detail.personal-detail" && l.field === "profile_image"
    );
    const profileFile = profileLink ? fileById.get(profileLink.file_id) : undefined;
    const profileMediaId = await uploadMedia(payload, profileFile, "profile-image");

    await payload.updateGlobal({
      slug: "personal-detail",
      data: {
        full_name: me.full_name || "Dhairya",
        email: me.email || undefined,
        contact: me.contact || undefined,
        bio: me.bio || undefined,
        tag_line: me.tag_line || undefined,
        address: me.address || undefined,
        github: me.github || undefined,
        linkedin: me.linkedin || undefined,
        twitter: me.twitter || undefined,
        resume_url: me.resume_url || undefined,
        projects_completed: typeof me.projects_completed === "number" ? me.projects_completed : undefined,
        years_of_experience: typeof me.years_of_experience === "number" ? me.years_of_experience : undefined,
        clients: typeof me.clients === "number" ? me.clients : undefined,
        ...(profileMediaId ? { profile_image: profileMediaId } : {}),
      },
      overrideAccess: true,
    });
    console.log("  + Updated personal-detail.");
  }

  // 3. Projects
  console.log("\n3. Migrating projects...");
  for (const p of data.projects) {
    const existing = await payload.find({
      collection: "projects",
      where: { title: { equals: p.title } },
      limit: 1,
      overrideAccess: true,
    });
    if (existing.docs[0]) {
      console.log(`  = Skipping existing project: ${p.title}`);
      continue;
    }

    const coverLink = data.files_related_mph.find(
      (l) =>
        l.related_type === "api::project.project" &&
        l.related_id === p.id &&
        l.field === "cover_photo"
    );
    const coverFile = coverLink ? fileById.get(coverLink.file_id) : undefined;
    const coverMediaId = await uploadMedia(payload, coverFile, `project-${p.id}-cover`);

    const techStackIds = data.projects_tech_stack_lnk
      .filter((l) => l.project_id === p.id)
      .sort((a, b) => (a.project_ord ?? 0) - (b.project_ord ?? 0))
      .map((l) => techIdMap.get(l.technology_id))
      .filter((id): id is number => id !== undefined);

    await payload.create({
      collection: "projects",
      data: {
        title: p.title,
        description: p.description || undefined,
        project_type: p.project_type,
        live_link: p.live_link || undefined,
        github_link: p.github_link || undefined,
        order: typeof p.order === "number" ? p.order : 0,
        tech_stack: techStackIds,
        ...(coverMediaId ? { cover_photo: coverMediaId } : {}),
      },
      overrideAccess: true,
    });
    console.log(`  + Created project: ${p.title} (${techStackIds.length} techs, order=${p.order})`);
  }

  // 4. Educations
  console.log("\n4. Migrating educations...");
  for (const e of data.educations) {
    const existing = await payload.find({
      collection: "educations",
      where: {
        and: [{ school: { equals: e.school } }, { course: { equals: e.course } }],
      },
      limit: 1,
      overrideAccess: true,
    });
    if (existing.docs[0]) {
      console.log(`  = Skipping existing education: ${e.school} - ${e.course}`);
      continue;
    }
    await payload.create({
      collection: "educations",
      data: {
        school: e.school,
        course: e.course,
        start_date: e.start_date,
        end_date: e.end_date,
        note: e.note || undefined,
        order: typeof e.order === "number" ? e.order : 0,
      },
      overrideAccess: true,
    });
    console.log(`  + Created education: ${e.school} - ${e.course} (order=${e.order})`);
  }

  // 5. Contacts (email disabled)
  console.log("\n5. Migrating contacts (email notifications disabled)...");
  let contactsCreated = 0;
  let contactsSkipped = 0;
  for (const c of data.contacts) {
    const existing = await payload.find({
      collection: "contacts",
      where: {
        and: [
          { name: { equals: c.name } },
          { email: { equals: c.email } },
          { message: { equals: c.message } },
        ],
      },
      limit: 1,
      overrideAccess: true,
    });
    if (existing.docs[0]) {
      contactsSkipped++;
      continue;
    }
    await payload.create({
      collection: "contacts",
      data: {
        name: c.name,
        email: c.email,
        message: c.message,
      },
      overrideAccess: true,
    });
    contactsCreated++;
  }
  console.log(`  + Created ${contactsCreated} contacts, skipped ${contactsSkipped} existing.`);

  // 6. Visits (if any)
  let visitsCreated = 0;
  for (const v of data.visits) {
    await payload.create({
      collection: "visits",
      data: {
        ip: v.ip,
        city: v.city || undefined,
        region: v.region || undefined,
        country: v.country || undefined,
        country_code: v.country_code || undefined,
        isp: v.isp || undefined,
        latitude: typeof v.latitude === "number" ? v.latitude : undefined,
        longitude: typeof v.longitude === "number" ? v.longitude : undefined,
        timezone: v.timezone || undefined,
        path: v.path || "/",
        referrer: v.referrer || undefined,
        user_agent: v.user_agent || undefined,
        device_type: v.device_type || "Unknown",
        browser: v.browser || undefined,
        os: v.os || undefined,
        visited_at: v.visited_at || undefined,
      },
      overrideAccess: true,
    });
    visitsCreated++;
  }
  if (visitsCreated > 0) console.log(`\n6. Migrated ${visitsCreated} visits.`);

  console.log("\nMigration complete!");
  process.exit(0);
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
