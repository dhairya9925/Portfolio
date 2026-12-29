import { getPayload } from "payload";
import config from "@payload-config";

export interface MeData {
  full_name: string;
  tagline?: string;
  bio?: string;
  profile_image?: string;
  resume_url?: string;
  email?: string;
  github?: string;
  linkedin?: string;
  twitter?: string;
  stats: {
    projects_completed?: number;
    years_of_experience?: number;
    clients?: number;
  };
}

export interface TechnologyData {
  id: number | string;
  technology: string;
  category?: string;
  order: number;
}

export interface ProjectData {
  id: number | string;
  title: string;
  description: string;
  project_type?: string;
  live_link?: string;
  github_link?: string;
  cover_photo?: string;
  order: number;
  tech_stack: TechnologyData[];
}

export interface EducationData {
  id: number | string;
  degree: string;
  institution: string;
  start_year: string;
  end_year: string;
  description: string;
  order: number;
}

export interface PortfolioData {
  me: MeData | null;
  technologies: TechnologyData[];
  projects: ProjectData[];
  education: EducationData[];
}

function getMediaUrl(media: unknown): string | undefined {
  if (!media) return undefined;
  if (typeof media === "string") return media;
  if (typeof media === "object" && media !== null && "url" in media) {
    const url = (media as { url?: unknown }).url;
    return typeof url === "string" && url.length > 0 ? url : undefined;
  }
  return undefined;
}

export async function getPortfolioData(): Promise<PortfolioData> {
  try {
    const payload = await getPayload({ config });

    const [personalDetail, techRes, projectRes, eduRes] = await Promise.all([
      payload.findGlobal({ slug: "personal-detail", depth: 1, overrideAccess: true }),
      payload.find({
        collection: "technologies",
        sort: "order",
        limit: 100,
        depth: 0,
        overrideAccess: true,
      }),
      payload.find({
        collection: "projects",
        sort: "order",
        limit: 100,
        depth: 2,
        overrideAccess: true,
      }),
      payload.find({
        collection: "educations",
        sort: "order",
        limit: 100,
        depth: 0,
        overrideAccess: true,
      }),
    ]);

    const me: MeData | null = personalDetail
      ? {
          full_name: personalDetail.full_name || "Dhairya",
          tagline: personalDetail.tag_line || undefined,
          bio: personalDetail.bio || undefined,
          profile_image: getMediaUrl(personalDetail.profile_image),
          resume_url: personalDetail.resume_url || undefined,
          email: personalDetail.email || undefined,
          github: personalDetail.github || undefined,
          linkedin: personalDetail.linkedin || undefined,
          twitter: personalDetail.twitter || undefined,
          stats: {
            projects_completed:
              typeof personalDetail.projects_completed === "number"
                ? personalDetail.projects_completed
                : undefined,
            years_of_experience:
              typeof personalDetail.years_of_experience === "number"
                ? personalDetail.years_of_experience
                : undefined,
            clients:
              typeof personalDetail.clients === "number"
                ? personalDetail.clients
                : undefined,
          },
        }
      : null;

    const technologies: TechnologyData[] = techRes.docs.map((t) => ({
      id: t.id,
      technology: t.technology,
      category: t.category || undefined,
      order: typeof t.order === "number" ? t.order : 0,
    }));

    const projects: ProjectData[] = projectRes.docs.map((p) => {
      const stack = Array.isArray(p.tech_stack)
        ? p.tech_stack
            .filter((item): item is Exclude<typeof item, number | string> => typeof item === "object" && item !== null)
            .map((t) => ({
              id: t.id,
              technology: t.technology,
              category: t.category || undefined,
              order: typeof t.order === "number" ? t.order : 0,
            }))
            .sort((a, b) => a.order - b.order)
        : [];

      return {
        id: p.id,
        title: p.title,
        description: p.description || "",
        project_type: p.project_type || undefined,
        live_link: p.live_link || undefined,
        github_link: p.github_link || undefined,
        cover_photo: getMediaUrl(p.cover_photo),
        order: typeof p.order === "number" ? p.order : 0,
        tech_stack: stack,
      };
    });

    const education: EducationData[] = eduRes.docs.map((e) => ({
      id: e.id,
      degree: e.course || "",
      institution: e.school || "",
      start_year: e.start_date || "",
      end_year: e.end_date || "Present",
      description: e.note || "",
      order: typeof e.order === "number" ? e.order : 0,
    }));

    return { me, technologies, projects, education };
  } catch (err) {
    console.error("[portfolio] Error loading data from Payload:", err);
    return {
      me: null,
      technologies: [],
      projects: [],
      education: [],
    };
  }
}

