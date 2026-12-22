import backdrop from "../assets/lab/arm.jpg";
import CTA from "../components/CTA";
import ProjectPreview from "../components/ProjectPreview";
import { projects } from "../constants";

export default function Projects() {
  return (
    <section
      className="work-page page-inset"
      style={{ "--scene-image": "url(" + backdrop + ")" }}
    >
      <div className="work-intro">
        <h1>Projects &amp; Research</h1>
        <div className="signal-rule" />
        <p>
          Web applications I’ve built and research I’m working on at Macquarie
          University.
        </p>
      </div>
      {projects.map((project) => (
        <article
          key={project.name}
          className={project.milestones ? "research" : "web-work"}
        >
          <div className="project-copy">
            {project.status && <p className="work-status">{project.status}</p>}
            <h2>{project.name}</h2>
            <p>{project.description}</p>
            {project.contribution && <p>{project.contribution}</p>}
            <p className="stack">{project.technologies}</p>
            {project.links.length > 0 && (
              <div className="work-links">
                {project.links.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={link.label + " for " + project.name}
                  >
                    {link.label}
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path
                        d="M2 14 14 2M3 2h11v11"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                      />
                    </svg>
                  </a>
                ))}
              </div>
            )}
          </div>
          {project.preview && (
            <div className="live-view">
              <ProjectPreview name={project.name} preview={project.preview} />
            </div>
          )}
          {project.milestones && (
            <dl>
              {project.milestones.map(({ label, description }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{description}</dd>
                </div>
              ))}
            </dl>
          )}
        </article>
      ))}
      <CTA />
    </section>
  );
}
