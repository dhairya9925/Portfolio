export interface StrapiMediaFormat {
  url: string;
  width?: number;
  height?: number;
}

export interface StrapiMedia {
  id: number;
  documentId?: string;
  name?: string;
  alternativeText?: string | null;
  url: string;
  formats?: Record<string, StrapiMediaFormat> | null;
}

export interface StrapiPagination {
  page: number;
  pageSize: number;
  pageCount: number;
  total: number;
}

export interface StrapiResponse<T> {
  data: T;
  meta?: {
    pagination?: StrapiPagination;
  };
}

export type TechnologyCategory =
  | "Language"
  | "Framework/Library"
  | "Dev Tool"
  | "Database";

export type ProjectType = "Hobby" | "Professional" | "Open Source";

export interface StrapiPersonalDetail {
  id: number;
  documentId?: string;
  full_name?: string | null;
  email?: string | null;
  contact?: string | null;
  bio?: string | null;
  tag_line?: string | null;
  address?: string | null;
  github?: string | null;
  linkedin?: string | null;
  twitter?: string | null;
  profile_image?: StrapiMedia | null;
  resume_url?: string | null;
  projects_completed?: number | null;
  years_of_experience?: number | null;
  clients?: number | null;
}

export interface StrapiTechnology {
  id: number;
  documentId?: string;
  technology: string;
  category?: TechnologyCategory | string | null;
  order?: number | null;
}

export interface StrapiProject {
  id: number;
  documentId?: string;
  title: string;
  description?: string | null;
  project_type?: ProjectType | string | null;
  live_link?: string | null;
  github_link?: string | null;
  cover_photo?: StrapiMedia | null;
  order?: number | null;
  tech_stack?: StrapiTechnology[] | null;
}

export interface StrapiEducation {
  id: number;
  documentId?: string;
  school: string;
  course: string;
  start_date?: string | null;
  end_date?: string | null;
  note?: string | null;
  order?: number | null;
}

export interface ContactSubmissionPayload {
  name: string;
  email: string;
  message: string;
}

export interface StrapiContact {
  id: number;
  documentId?: string;
  name: string;
  email: string;
  message: string;
  createdAt?: string;
}

