import { useRef } from "react";
import PropTypes from "prop-types";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";

import { hasPosition } from "../readingPosition";
import CTA from "../components/CTA";
import ProjectPreview from "../components/ProjectPreview";
import ProjectIndex from "../components/ProjectIndex";
import ProjectLink from "../components/ProjectLink";
import { projectHighlights } from "../constants/projectHighlights";
import { caseStudies } from "../constants/caseStudies";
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

function Project({ index }) {
  const { preview, listingPreview = preview, ...project } = projects[index];
  const study = caseStudies[project.id];
  const studyId = project.id + "-study";
  const result = projectHighlights[project.id];
  const navigate = useNavigate();
  const { projectId } = useParams();
  const showStudy = projectId === project.id;
  const { key, state } = useLocation();
  const showNotes = project.milestones && state?.inlinePanel === "research-notes";
  const studyButton = useRef(null);

  function toggle(id) {
    const notes = id === "research-notes";
    const opening = notes ? !showNotes : !showStudy;
    // A new panel gets its own Back entry. A direct share link has no prior
    // list visit, so closing it must stay on this site and reveal the summary.
    if (!opening && state?.inlinePanel === id && hasPosition(state.fromKey)) {
      navigate(-1);
      return;
    }
    const summary = "/projects#" + project.id;
    navigate(opening && !notes ? "/projects/" + project.id : summary, {
      replace: !opening,
      state: opening ? { inlinePanel: id, fromKey: key } : { inlinePanel: "summary" },
    });
    requestAnimationFrame(() => {
      const details = document.getElementById(id);
      if (!details) return;
      if (opening && !notes) {
        document.getElementById(id + "-title")?.focus({ preventScroll: true });
      }
      const article = details.closest("article");
      const top = article.getBoundingClientRect().top;
      const bottom = details.getBoundingClientRect().bottom;
      const offset = parseFloat(getComputedStyle(article).scrollMarginTop);
      const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
      // Keep the title and demo visible when the full case fits under the index.
      if (details.hidden) {
        if (top < offset - 2) article.scrollIntoView({ block: "start", behavior });
      } else if (top < offset - 2 && bottom - top <= innerHeight - offset) {
        article.scrollIntoView({ block: "start", behavior });
      } else if (bottom > innerHeight || details.getBoundingClientRect().top < offset) {
        details.scrollIntoView({ block: "nearest", behavior });
      }
    });
  }

  return (
    <article
      tabIndex={-1}
      id={project.id}
      aria-labelledby={project.id + "-title"}
      className="work-entry"
    >
      <div className="project-copy">
        <div className="work-summary">
          <div className="work-heading">
            <p className="work-status">
              <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              {project.status}
            </p>
            <ProjectLink id={project.id} name={project.name} />
          </div>
          <h2 id={project.id + "-title"}>{project.name}</h2>
          <p>{project.description}</p>
        </div>
        <div className="work-details">
          <p className="work-result">
            <strong>{result.lead}</strong>{" "}{result.detail}
          </p>
          <ul className="work-stack" aria-label="Tools and techniques">
            {project.technologies.map((tool) => <li key={tool}>{tool}</li>)}
          </ul>
          <div className="work-links">
            {project.milestones ? (
              <button
                type="button"
                className="work-action"
                id="notes-trigger"
                aria-controls="research-notes"
                aria-expanded={showNotes}
                onClick={() => toggle("research-notes")}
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
            <button
              type="button"
              className="study-toggle"
              ref={studyButton}
              id={studyId + "-trigger"}
              aria-controls={studyId}
              aria-expanded={showStudy}
              onClick={() => toggle(studyId)}
            >
              Case study<span className="sr-only"> for {project.name}</span>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d={showStudy ? "M2 8h12" : "M2 8h12M8 2v12"} />
              </svg>
            </button>
          </div>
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
      <section
        id={studyId}
        className="case-study"
        aria-labelledby={studyId + "-title"}
        hidden={!showStudy}
      >
        <h3 tabIndex={-1} id={studyId + "-title"}>{study.title}</h3>
        <button
          type="button"
          aria-label="Close case study"
          onClick={() => {
            toggle(studyId);
            studyButton.current.focus({ preventScroll: true });
          }}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="m4 4 12 12M16 4 4 16" />
          </svg>
        </button>
        <dl>
          <div><dt>Challenge</dt><dd>{study.challenge}</dd></div>
          <div><dt>Approach</dt><dd>{study.approach}</dd></div>
          <div><dt>Result</dt><dd>{study.outcome}</dd></div>
        </dl>
      </section>
    </article>
  );
}

Project.propTypes = { index: PropTypes.number.isRequired };

export default function Projects() {
  const { projectId } = useParams();
  if (projectId && !projects.some(project => project.id === projectId)) {
    return <Navigate to="/projects" replace />;
  }

  return (
    <section className="work-page page-inset" data-case={projectId}>
      <header className="work-intro">
        <h1>Projects <span>&amp;</span> Research</h1>
        <p>
          I build web applications and interactive 3D experiences, from a
          bilingual job search platform to a virtual orrery. At Macquarie
          University, I explore how people can control robots remotely.
        </p>
      </header>

      <ProjectIndex />
      {projects.map(({ id }, index) => <Project key={id} index={index} />)}
      <CTA />
    </section>
  );
}
