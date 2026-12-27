import PropTypes from "prop-types";

import { github } from "../assets/icons";

export default function ProjectSource({ project }) {
  if (!project.repository) {
    return (
      <span className="work-source">
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <rect x="4" y="9" width="12" height="9" rx="2" />
          <path d="M6 9V6a4 4 0 1 1 8 0v3m-4 4v2" />
        </svg>
        Private source
      </span>
    );
  }

  const label = project.milestones ? "Viewer on GitHub" : "GitHub";
  return (
    <a
      className="work-source"
      href={project.repository}
      target="_blank"
      rel="noopener noreferrer"
      title={label}
      aria-label={project.name + " · " + label}
    >
      <img src={github} alt="" width="18" height="18" />
      {label}
    </a>
  );
}

ProjectSource.propTypes = {
  project: PropTypes.shape({
    name: PropTypes.string.isRequired,
    repository: PropTypes.string,
    milestones: PropTypes.array,
  }).isRequired,
};
