"use client";

import { useEffect, useRef } from "react";

export interface EducationItemView {
  id: number | string;
  degree: string;
  institution: string;
  year: string;
  descriptionHtml: string;
  current: boolean;
}

const defaultEducation: EducationItemView[] = [
  {
    id: "default-1",
    degree: "Master of Computer Science",
    institution: "Stanford University",
    year: "2020 — 2022",
    descriptionHtml: "Specialized in Machine Learning and Distributed Systems.",
    current: false,
  },
  {
    id: "default-2",
    degree: "Bachelor of Computer Science",
    institution: "MIT",
    year: "2016 — 2020",
    descriptionHtml: "Graduated with honors. Focus on algorithms and software engineering.",
    current: false,
  },
];

export default function EducationSection({
  education: items,
}: {
  education: EducationItemView[];
}) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const education = items.length > 0 ? items : defaultEducation;

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const reveals = el.querySelectorAll(".ed-reveal");
            reveals.forEach((r, i) => {
              setTimeout(() => r.classList.add("is-visible"), i * 150);
            });
          }
        });
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="education" className="ed-timeline" ref={sectionRef}>
      <div className="ed-timeline__inner">
        <aside className="ed-timeline__sidebar ed-reveal">
          <p className="ed-timeline__eyebrow">Education</p>
          <h2 className="ed-timeline__heading">
            My <em>journey</em>
          </h2>
        </aside>

        <div className="ed-timeline__list">
          {education.map((item) => (
            <div
              key={item.id}
              className={`ed-timeline__item ed-reveal ${
                item.current ? "ed-timeline__item--current" : ""
              }`}
            >
              <p className="ed-timeline__date">{item.year}</p>
              <h3 className="ed-timeline__title">{item.institution}</h3>
              <p className="ed-timeline__role">{item.degree}</p>
              {item.descriptionHtml && (
                <div
                  className="ed-timeline__desc"
                  dangerouslySetInnerHTML={{ __html: item.descriptionHtml }}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
