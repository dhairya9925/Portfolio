import type { Me, Technology, Project, Education } from "@/context/PortfolioContext";
import type {
  ContactSubmissionPayload,
  StrapiContact,
  StrapiEducation,
  StrapiMedia,
  StrapiPersonalDetail,
  StrapiProject,
  StrapiResponse,
  StrapiTechnology,
} from "@/types/strapi";

export interface PortfolioData {
  me: Me | null;
  technologies: Technology[];
  projects: Project[];
  education: Education[];
}

export function getStrapiBaseUrl(): string {
  const configured =
    typeof import.meta !== "undefined" ? import.meta.env?.VITE_STRAPI_URL : undefined;
  // Explicit empty string means same-origin proxy (e.g. nginx in Docker)
  if (configured !== undefined) {
    return configured.replace(/\/+$/, "");
  }
  return "http://localhost:1337";
}

export function resolveStrapiMediaUrl(
  media: StrapiMedia | string | null | undefined,
  baseUrl: string = getStrapiBaseUrl()
): string | undefined {
  if (!media) return undefined;
  const rawUrl = typeof media === "string" ? media : media.url;
  if (!rawUrl) return undefined;
  if (
    rawUrl.startsWith("http://") ||
    rawUrl.startsWith("https://") ||
    rawUrl.startsWith("data:")
  ) {
    return rawUrl;
  }
  const normalizedBase = baseUrl.replace(/\/+$/, "");
  return `${normalizedBase}${rawUrl.startsWith("/") ? "" : "/"}${rawUrl}`;
}

export function mapPersonalDetail(
  detail: StrapiPersonalDetail | null,
  baseUrl: string = getStrapiBaseUrl()
): Me | null {
  if (!detail) return null;

  return {
    full_name: detail.full_name || "Dhairya",
    tagline: detail.tag_line || undefined,
    bio: detail.bio || undefined,
    profile_image: resolveStrapiMediaUrl(detail.profile_image, baseUrl),
    resume_url: detail.resume_url || undefined,
    email: detail.email || undefined,
    github: detail.github || undefined,
    linkedin: detail.linkedin || undefined,
    twitter: detail.twitter || undefined,
    stats: {
      projects_completed: detail.projects_completed ?? undefined,
      years_of_experience: detail.years_of_experience ?? undefined,
      clients: detail.clients ?? undefined,
    },
  };
}

export function mapTechnology(tech: StrapiTechnology): Technology {
  return {
    id: tech.id,
    technology: tech.technology,
    category: tech.category || undefined,
    sort_order: tech.order ?? 0,
  };
}

export function mapProject(
  project: StrapiProject,
  baseUrl: string = getStrapiBaseUrl()
): Project {
  return {
    id: project.id,
    title: project.title,
    description: project.description || "",
    project_type: project.project_type || undefined,
    live_link: project.live_link || undefined,
    github_link: project.github_link || undefined,
    cover_photo: resolveStrapiMediaUrl(project.cover_photo, baseUrl),
    sort_order: project.order ?? 0,
    tech_stack: (project.tech_stack || []).map(mapTechnology),
  };
}

export function mapEducation(edu: StrapiEducation): Education {
  return {
    id: edu.id,
    degree: edu.course || "",
    institution: edu.school || "",
    start_year: edu.start_date || "",
    end_year: edu.end_date || "Present",
    description: edu.note || "",
    sort_order: edu.order ?? 0,
  };
}

export async function fetchPortfolioData(
  baseUrl: string = getStrapiBaseUrl()
): Promise<PortfolioData> {
  const normalizedBase = baseUrl.replace(/\/+$/, "");

  const [meRes, techRes, projRes, eduRes] = await Promise.all([
    fetch(`${normalizedBase}/api/personal-detail?populate=profile_image`),
    fetch(
      `${normalizedBase}/api/technologies?sort[0]=order:asc&sort[1]=id:asc&pagination[pageSize]=100`
    ),
    fetch(
      `${normalizedBase}/api/projects?populate[tech_stack][sort][0]=order:asc&populate[cover_photo]=true&sort[0]=order:asc&sort[1]=id:asc&pagination[pageSize]=100`
    ),
    fetch(
      `${normalizedBase}/api/educations?sort[0]=order:asc&sort[1]=id:asc&pagination[pageSize]=100`
    ),
  ]);

  if (!meRes.ok && meRes.status !== 404) {
    console.error("Error fetching personal details from Strapi:", meRes.statusText);
  }
  if (!techRes.ok) {
    console.error("Error fetching technologies from Strapi:", techRes.statusText);
  }
  if (!projRes.ok) {
    console.error("Error fetching projects from Strapi:", projRes.statusText);
  }
  if (!eduRes.ok) {
    console.error("Error fetching education from Strapi:", eduRes.statusText);
  }

  const meJson: StrapiResponse<StrapiPersonalDetail> | null = meRes.ok
    ? await meRes.json()
    : null;
  const techJson: StrapiResponse<StrapiTechnology[]> = techRes.ok
    ? await techRes.json()
    : { data: [] };
  const projJson: StrapiResponse<StrapiProject[]> = projRes.ok
    ? await projRes.json()
    : { data: [] };
  const eduJson: StrapiResponse<StrapiEducation[]> = eduRes.ok
    ? await eduRes.json()
    : { data: [] };

  return {
    me: mapPersonalDetail(meJson?.data ?? null, normalizedBase),
    technologies: (techJson.data || []).map(mapTechnology),
    projects: (projJson.data || []).map((project) => mapProject(project, normalizedBase)),
    education: (eduJson.data || []).map(mapEducation),
  };
}

export async function submitContactForm(
  payload: ContactSubmissionPayload,
  baseUrl: string = getStrapiBaseUrl()
): Promise<StrapiContact> {
  const normalizedBase = baseUrl.replace(/\/+$/, "");

  const res = await fetch(`${normalizedBase}/api/contacts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: payload }),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => null);
    const message =
      errorBody?.error?.message || `Failed to send message (${res.status})`;
    throw new Error(message);
  }

  const json: StrapiResponse<StrapiContact> = await res.json();
  return json.data;
}

export async function trackVisit(
  path: string = typeof window !== "undefined" ? window.location.pathname : "/",
  referrer: string = typeof document !== "undefined" ? document.referrer : "",
  baseUrl: string = getStrapiBaseUrl()
): Promise<void> {
  const normalizedBase = baseUrl.replace(/\/+$/, "");

  try {
    await fetch(`${normalizedBase}/api/visits`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: {
          path,
          referrer: referrer || undefined,
        },
      }),
      keepalive: true,
    });
  } catch {
    // Visitor analytics should never interrupt the portfolio UX
  }
}

