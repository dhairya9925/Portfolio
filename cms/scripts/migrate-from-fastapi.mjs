/**
 * One-time migration script: FastAPI backend -> Strapi v5 CMS
 *
 * Usage:
 *   1. Ensure Strapi is running with DISABLE_CONTACT_EMAIL=true (if migrating contacts).
 *   2. Create a Full Access API Token in Strapi Admin (Settings -> API Tokens).
 *   3. Run:
 *        FASTAPI_URL=http://localhost:8000 \
 *        STRAPI_URL=http://localhost:1337 \
 *        STRAPI_API_TOKEN=your_token \
 *        node scripts/migrate-from-fastapi.mjs
 *
 * Optional:
 *   MIGRATE_CONTACTS=true FASTAPI_ADMIN_TOKEN=<jwt>  (also migrates past contact messages)
 */

const FASTAPI_URL = (process.env.FASTAPI_URL || 'http://localhost:8000').replace(/\/+$/, '');
const STRAPI_URL = (process.env.STRAPI_URL || 'http://localhost:1337').replace(/\/+$/, '');
const STRAPI_API_TOKEN = process.env.STRAPI_API_TOKEN;
const MIGRATE_CONTACTS = process.env.MIGRATE_CONTACTS === 'true';
const FASTAPI_ADMIN_TOKEN = process.env.FASTAPI_ADMIN_TOKEN;

if (!STRAPI_API_TOKEN) {
  console.error('Error: STRAPI_API_TOKEN is required.');
  process.exit(1);
}

const strapiHeaders = {
  Authorization: `Bearer ${STRAPI_API_TOKEN}`,
  'Content-Type': 'application/json',
};

async function fetchJson(url, options = {}) {
  const res = await fetch(url, options);
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`${options.method || 'GET'} ${url} failed (${res.status}): ${body}`);
  }
  return res.json();
}

async function uploadImageToStrapi(imageUrl, fallbackName) {
  if (!imageUrl) return null;

  try {
    const imgRes = await fetch(imageUrl);
    if (!imgRes.ok) {
      console.warn(`  ! Could not download image ${imageUrl} (${imgRes.status})`);
      return null;
    }

    const contentType = imgRes.headers.get('content-type') || 'image/png';
    const ext = contentType.split('/')[1]?.split(';')[0] || 'png';
    const urlName = imageUrl.split('/').pop()?.split('?')[0];
    const filename = urlName && urlName.includes('.') ? urlName : `${fallbackName}.${ext}`;
    const blob = new Blob([await imgRes.arrayBuffer()], { type: contentType });

    const form = new FormData();
    form.append('files', blob, filename);

    const uploadRes = await fetch(`${STRAPI_URL}/api/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${STRAPI_API_TOKEN}` },
      body: form,
    });

    if (!uploadRes.ok) {
      console.warn(`  ! Failed uploading ${filename} (${uploadRes.status}): ${await uploadRes.text()}`);
      return null;
    }

    const uploaded = await uploadRes.json();
    return uploaded?.[0]?.id ?? null;
  } catch (err) {
    console.warn(`  ! Image migration skipped for ${imageUrl}: ${err.message}`);
    return null;
  }
}

async function migrateTechnologies() {
  console.log('\n1. Migrating technologies...');
  const sourceTechs = await fetchJson(`${FASTAPI_URL}/api/technologies`);
  const existingJson = await fetchJson(`${STRAPI_URL}/api/technologies?pagination[pageSize]=100`, {
    headers: strapiHeaders,
  });

  const existingByName = new Map(
    (existingJson.data || []).map((item) => [item.technology.toLowerCase(), item])
  );
  const oldIdToDocumentId = new Map();

  for (const tech of sourceTechs) {
    const key = tech.technology.toLowerCase();
    if (existingByName.has(key)) {
      const existing = existingByName.get(key);
      oldIdToDocumentId.set(tech.id, existing.documentId);
      console.log(`  = Skipping existing technology: ${tech.technology}`);
      continue;
    }

    const created = await fetchJson(`${STRAPI_URL}/api/technologies`, {
      method: 'POST',
      headers: strapiHeaders,
      body: JSON.stringify({
        data: {
          technology: tech.technology,
          category: tech.category,
          order: tech.order ?? 0,
        },
      }),
    });

    oldIdToDocumentId.set(tech.id, created.data.documentId);
    console.log(`  + Created technology: ${tech.technology}`);
  }

  return oldIdToDocumentId;
}

async function migratePersonalDetail() {
  console.log('\n2. Migrating personal detail...');
  const meRes = await fetch(`${FASTAPI_URL}/api/me`);
  if (meRes.status === 404) {
    console.log('  - No personal detail found in FastAPI.');
    return;
  }
  if (!meRes.ok) {
    throw new Error(`GET ${FASTAPI_URL}/api/me failed (${meRes.status})`);
  }

  const me = await meRes.json();
  const profileImageId = await uploadImageToStrapi(me.profile_image, 'profile-image');

  const payload = {
    full_name: 'Dhairya',
    email: me.email || undefined,
    contact: me.contact || undefined,
    bio: me.bio || undefined,
    tag_line: me.tag_line || undefined,
    address: me.address || undefined,
    github: me.github || undefined,
    linkedin: me.linkedin || undefined,
    projects_completed: 10,
    years_of_experience: 1,
    clients: 5,
  };
  if (profileImageId) {
    payload.profile_image = profileImageId;
  }

  await fetchJson(`${STRAPI_URL}/api/personal-detail`, {
    method: 'PUT',
    headers: strapiHeaders,
    body: JSON.stringify({ data: payload }),
  });
  console.log('  + Updated personal-detail single type.');
}

async function migrateProjects(techIdMap) {
  console.log('\n3. Migrating projects...');
  const sourceProjects = await fetchJson(`${FASTAPI_URL}/api/projects`);
  const existingJson = await fetchJson(`${STRAPI_URL}/api/projects?pagination[pageSize]=100`, {
    headers: strapiHeaders,
  });
  const existingTitles = new Set(
    (existingJson.data || []).map((item) => item.title.toLowerCase())
  );

  for (const project of sourceProjects) {
    if (existingTitles.has(project.title.toLowerCase())) {
      console.log(`  = Skipping existing project: ${project.title}`);
      continue;
    }

    const coverPhotoId = await uploadImageToStrapi(
      project.cover_photo,
      `project-${project.id}-cover`
    );

    const techDocumentIds = (project.tech_stack || [])
      .map((t) => techIdMap.get(t.id))
      .filter(Boolean);

    const payload = {
      title: project.title,
      description: project.description || undefined,
      project_type: project.project_type,
      live_link: project.live_link || undefined,
      github_link: project.github_link || undefined,
      order: project.order ?? 0,
      tech_stack: techDocumentIds,
    };
    if (coverPhotoId) {
      payload.cover_photo = coverPhotoId;
    }

    await fetchJson(`${STRAPI_URL}/api/projects`, {
      method: 'POST',
      headers: strapiHeaders,
      body: JSON.stringify({ data: payload }),
    });
    console.log(`  + Created project: ${project.title} (${techDocumentIds.length} techs)`);
  }
}

async function migrateEducation() {
  console.log('\n4. Migrating education...');
  const sourceEducation = await fetchJson(`${FASTAPI_URL}/api/edu`);
  const existingJson = await fetchJson(`${STRAPI_URL}/api/educations?pagination[pageSize]=100`, {
    headers: strapiHeaders,
  });
  const existingKeys = new Set(
    (existingJson.data || []).map((item) => `${item.school}::${item.course}`.toLowerCase())
  );

  for (const edu of sourceEducation) {
    const key = `${edu.school}::${edu.course}`.toLowerCase();
    if (existingKeys.has(key)) {
      console.log(`  = Skipping existing education: ${edu.school} - ${edu.course}`);
      continue;
    }

    await fetchJson(`${STRAPI_URL}/api/educations`, {
      method: 'POST',
      headers: strapiHeaders,
      body: JSON.stringify({
        data: {
          school: edu.school,
          course: edu.course,
          start_date: edu.start_date,
          end_date: edu.end_date,
          note: edu.note || undefined,
          order: edu.order ?? 0,
        },
      }),
    });
    console.log(`  + Created education: ${edu.school} - ${edu.course}`);
  }
}

async function migrateContacts() {
  if (!MIGRATE_CONTACTS) return;
  if (!FASTAPI_ADMIN_TOKEN) {
    console.warn('\n5. Skipping contacts (set FASTAPI_ADMIN_TOKEN to migrate contact messages).');
    return;
  }

  console.log('\n5. Migrating contacts (make sure DISABLE_CONTACT_EMAIL=true on Strapi)...');
  const sourceContacts = await fetchJson(`${FASTAPI_URL}/api/contact`, {
    headers: { Authorization: `Bearer ${FASTAPI_ADMIN_TOKEN}` },
  });

  for (const contact of sourceContacts) {
    await fetchJson(`${STRAPI_URL}/api/contacts`, {
      method: 'POST',
      headers: strapiHeaders,
      body: JSON.stringify({
        data: {
          name: contact.name,
          email: contact.email,
          message: contact.message,
        },
      }),
    });
    console.log(`  + Migrated contact from: ${contact.name}`);
  }
}

async function main() {
  console.log(`Migrating from ${FASTAPI_URL} -> ${STRAPI_URL}`);
  const techIdMap = await migrateTechnologies();
  await migratePersonalDetail();
  await migrateProjects(techIdMap);
  await migrateEducation();
  await migrateContacts();
  console.log('\nMigration complete!');
}

main().catch((err) => {
  console.error('\nMigration failed:', err);
  process.exit(1);
});

