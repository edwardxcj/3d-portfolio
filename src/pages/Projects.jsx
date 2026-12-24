import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import CTA from "../components/CTA";
import ProjectPreview from "../components/ProjectPreview";
import ProjectSource from "../components/ProjectSource";
import { projects } from "../constants";
import XHandViewer from "../robotics/XHandViewer";

function Arrow() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2 14 14 2M3 2h11v11" />
    </svg>
  );
}

export default function Projects() {
  const [showNotes, setShowNotes] = useState(false);
  useEffect(() => {
    // On a direct visit the browser looks for the anchor before this route loads.
    const id = window.location.hash.slice(1);
    if (projects.some(project => project.id === id)) {
      document.getElementById(id)?.scrollIntoView();
    }
  }, []);

  return (
    <section className="work-page page-inset">
      <header className="work-intro">
        <h1>Projects <span>&amp;</span> Research</h1>
        <p>
          I build web applications and interactive 3D experiences, from a
          bilingual job search platform to a virtual orrery. At Macquarie
          University, I explore how people can control robots remotely.
        </p>
      </header>

      {projects.map(({ preview, listingPreview = preview, ...project }, index) => (
        <article
          key={project.id}
          id={project.id}
          aria-labelledby={project.id + "-title"}
          className="work-entry"
        >
          <div className="project-copy">
            <p className="work-status">
              <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              {project.status}
            </p>
            <h2 id={project.id + "-title"}>{project.name}</h2>
            <p>{project.description}</p>
            <p>{project.contribution}</p>
            <ul className="work-stack" aria-label="Tools and techniques">
              {project.technologies.map((tool) => <li key={tool}>{tool}</li>)}
            </ul>
            <div className="work-links">
              {project.milestones ? (
                <button
                  type="button"
                  className="work-action"
                  aria-controls="research-notes"
                  aria-expanded={showNotes}
                  onClick={() => setShowNotes(!showNotes)}
                >
                  Research notes
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d={showNotes ? "M2 8h12" : "M2 8h12M8 2v12"} />
                  </svg>
                </button>
              ) : listingPreview.siteUrl === "/" ? (
                <Link className="work-action" to="/">
                  View homepage
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M1 8h14M9 2l6 6-6 6" />
                  </svg>
                </Link>
              ) : (
                <a
                  className="work-action"
                  href={listingPreview.siteUrl}
                  aria-label={`Visit site for ${project.name}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Visit site <Arrow />
                </a>
              )}
              <ProjectSource project={project} />
            </div>
          </div>

          {project.milestones ? (
            <>
              <XHandViewer />
              <dl id="research-notes" hidden={!showNotes}>
                {project.milestones.map(({ label, description }) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{description}</dd>
                  </div>
                ))}
              </dl>
            </>
          ) : (
            <ProjectPreview
              id={project.id}
              name={project.name}
              preview={listingPreview}
            />
          )}
        </article>
      ))}
      <CTA />
    </section>
  );
}
