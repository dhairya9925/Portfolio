import Navbar from "@/components/Navbar";
import HeroSection from "@/components/HeroSection";
import AboutSection from "@/components/AboutSection";
import SkillsSection from "@/components/SkillsSection";
import ProjectsSection from "@/components/ProjectsSection";
import EducationSection, { type EducationItemView } from "@/components/EducationSection";
import ContactSection from "@/components/ContactSection";
import VisitTracker from "@/components/VisitTracker";
import { getPortfolioData } from "@/lib/portfolio";
import { renderSafeRichText } from "@/lib/richText";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { me, technologies, projects, education } = await getPortfolioData();

  const bioHtml = me?.bio ? renderSafeRichText(me.bio) : "";
  const educationViews: EducationItemView[] = education.map((e, i) => ({
    id: e.id,
    degree: e.degree,
    institution: e.institution,
    year: `${e.start_year} — ${e.end_year}`,
    descriptionHtml: e.description ? renderSafeRichText(e.description) : "",
    current: i === 0,
  }));

  return (
    <div className="ed-page">
      <VisitTracker />
      <Navbar fullName={me?.full_name} />
      <HeroSection me={me} />
      <hr className="ed-divider" />
      <AboutSection me={me} bioHtml={bioHtml} />
      <hr className="ed-divider" />
      <SkillsSection technologies={technologies} />
      <hr className="ed-divider" />
      <ProjectsSection projects={projects} />
      <hr className="ed-divider" />
      <EducationSection education={educationViews} />
      <hr className="ed-divider" />
      <ContactSection me={me} />
    </div>
  );
}

