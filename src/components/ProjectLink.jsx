import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";

export default function ProjectLink({ id, name }) {
  const [status, setStatus] = useState("");
  const timeout = useRef();
  useEffect(() => () => clearTimeout(timeout.current), []);

  async function copy() {
    const url = new URL("/projects/" + id, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setStatus("Link copied");
      clearTimeout(timeout.current);
      timeout.current = setTimeout(() => setStatus(""), 1800);
    } catch {
      window.prompt("Copy this project link", url);
    }
  }

  return (
    <button
      type="button"
      className="project-link"
      aria-label={"Copy link to " + name}
      title="Copy case study link"
      onClick={copy}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={status ? "m4 12 5 5L20 6" :
          "M9 15l6-6m-4-2 2-2a4.24 4.24 0 1 1 6 6l-2 2M7 11l-2 2a4.24 4.24 0 1 0 6 6l2-2"} />
      </svg>
      <span role="status">{status}</span>
    </button>
  );
}

ProjectLink.propTypes = {
  id: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
};
