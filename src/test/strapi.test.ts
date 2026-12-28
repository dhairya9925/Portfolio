import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  fetchPortfolioData,
  mapEducation,
  mapPersonalDetail,
  mapProject,
  mapTechnology,
  resolveStrapiMediaUrl,
  submitContactForm,
  trackVisit,
} from "@/lib/strapi";
import { renderSafeRichText } from "@/lib/richText";

describe("Strapi adapter", () => {
  const baseUrl = "http://localhost:1337";

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("resolves relative and absolute media URLs", () => {
    expect(resolveStrapiMediaUrl(null, baseUrl)).toBeUndefined();
    expect(
      resolveStrapiMediaUrl({ id: 1, url: "/uploads/avatar.png" }, baseUrl)
    ).toBe("http://localhost:1337/uploads/avatar.png");
    expect(
      resolveStrapiMediaUrl(
        { id: 2, url: "https://cdn.example.com/photo.png" },
        baseUrl
      )
    ).toBe("https://cdn.example.com/photo.png");
    expect(resolveStrapiMediaUrl("/uploads/cover.jpg", `${baseUrl}/`)).toBe(
      "http://localhost:1337/uploads/cover.jpg"
    );
  });

  it("maps personal detail single type into Me shape", () => {
    expect(mapPersonalDetail(null, baseUrl)).toBeNull();

    const mapped = mapPersonalDetail(
      {
        id: 1,
        full_name: "Dhairya",
        tag_line: "Crafting systems, across software and data.",
        bio: "<p>Hello world</p>",
        email: "dhairya@example.com",
        github: "https://github.com/dhairya9925",
        linkedin: "https://linkedin.com/in/dhairya",
        profile_image: { id: 9, url: "/uploads/profile.png" },
        projects_completed: 12,
        years_of_experience: 2,
        clients: 6,
      },
      baseUrl
    );

    expect(mapped).toEqual({
      full_name: "Dhairya",
      tagline: "Crafting systems, across software and data.",
      bio: "<p>Hello world</p>",
      profile_image: "http://localhost:1337/uploads/profile.png",
      resume_url: undefined,
      email: "dhairya@example.com",
      github: "https://github.com/dhairya9925",
      linkedin: "https://linkedin.com/in/dhairya",
      twitter: undefined,
      stats: {
        projects_completed: 12,
        years_of_experience: 2,
        clients: 6,
      },
    });
  });

  it("maps technology, project, and education records", () => {
    const tech = mapTechnology({
      id: 3,
      technology: "TypeScript",
      category: "Language",
      order: 1,
    });
    expect(tech).toEqual({
      id: 3,
      technology: "TypeScript",
      category: "Language",
      sort_order: 1,
    });

    const project = mapProject(
      {
        id: 5,
        title: "Portfolio",
        description: "Editorial portfolio",
        project_type: "Personal",
        live_link: "https://example.com",
        github_link: "https://github.com/example/repo",
        cover_photo: { id: 10, url: "/uploads/project.png" },
        order: 2,
        tech_stack: [
          { id: 3, technology: "TypeScript", category: "Language", order: 1 },
        ],
      },
      baseUrl
    );
    expect(project.cover_photo).toBe("http://localhost:1337/uploads/project.png");
    expect(project.sort_order).toBe(2);
    expect(project.tech_stack).toHaveLength(1);

    const edu = mapEducation({
      id: 7,
      school: "Example Univ",
      course: "B.Tech CS",
      start_date: "2020",
      end_date: "",
      note: "Honors",
      order: 1,
    });
    expect(edu).toEqual({
      id: 7,
      degree: "B.Tech CS",
      institution: "Example Univ",
      start_year: "2020",
      end_year: "Present",
      description: "Honors",
      sort_order: 1,
    });
  });

  it("fetches portfolio data from Strapi endpoints and handles 404 personal detail", async () => {
    const mockFetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/api/personal-detail")) {
        return Promise.resolve(new Response(null, { status: 404 }));
      }
      if (url.includes("/api/technologies")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              data: [{ id: 1, technology: "React", category: "Framework/Library", order: 1 }],
            }),
            { status: 200 }
          )
        );
      }
      if (url.includes("/api/projects")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              data: [
                {
                  id: 2,
                  title: "Site",
                  description: "Desc",
                  order: 1,
                  tech_stack: [],
                },
              ],
            }),
            { status: 200 }
          )
        );
      }
      if (url.includes("/api/educations")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              data: [
                {
                  id: 3,
                  school: "MIT",
                  course: "CS",
                  start_date: "2018",
                  end_date: "2022",
                  order: 1,
                },
              ],
            }),
            { status: 200 }
          )
        );
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
    vi.stubGlobal("fetch", mockFetch);

    const data = await fetchPortfolioData(baseUrl);
    expect(data.me).toBeNull();
    expect(data.technologies).toHaveLength(1);
    expect(data.projects).toHaveLength(1);
    expect(data.education).toHaveLength(1);
    expect(mockFetch).toHaveBeenCalledTimes(4);
  });

  it("submits contact form wrapped in Strapi data envelope", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            id: 1,
            name: "Alice",
            email: "alice@example.com",
            message: "Hello",
          },
        }),
        { status: 201 }
      )
    );
    vi.stubGlobal("fetch", mockFetch);

    const result = await submitContactForm(
      { name: "Alice", email: "alice@example.com", message: "Hello" },
      baseUrl
    );

    expect(mockFetch).toHaveBeenCalledWith("http://localhost:1337/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: { name: "Alice", email: "alice@example.com", message: "Hello" },
      }),
    });
    expect(result.id).toBe(1);
  });

  it("renders markdown and HTML safely while stripping scripts", () => {
    expect(renderSafeRichText("**Bold** text")).toContain("<strong>Bold</strong>");
    const safe = renderSafeRichText('<p>Hi</p><script>alert("xss")</script>');
    expect(safe).toContain("<p>Hi</p>");
    expect(safe).not.toContain("<script>");
  });

  it("tracks visits cleanly and swallows network errors", async () => {
    const okFetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 201 }));
    vi.stubGlobal("fetch", okFetch);

    await trackVisit("/projects", "https://google.com", baseUrl);
    expect(okFetch).toHaveBeenCalledWith(
      "http://localhost:1337/api/visits",
      expect.objectContaining({
        method: "POST",
        keepalive: true,
        body: JSON.stringify({ data: { path: "/projects", referrer: "https://google.com" } }),
      })
    );

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    await expect(trackVisit("/", "", baseUrl)).resolves.toBeUndefined();
  });
});

