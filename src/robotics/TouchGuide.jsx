import { useEffect } from "react";
import PropTypes from "prop-types";
import "./touchGuide.css";

export default function TouchGuide({ active, setActive, target, label, hint, reset }) {
  useEffect(() => {
    if (!active) return;
    // A return visit should never trap the next scroll gesture.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) setActive(false);
    });
    observer.observe(target.current);
    function escape(event) {
      if (event.key === "Escape") setActive(false);
    }
    document.addEventListener("keydown", escape);
    return () => {
      observer.disconnect();
      document.removeEventListener("keydown", escape);
    };
  }, [active, setActive, target]);

  function toggle(event) {
    if (!active) {
      // Keep the entire model and the exit control clear of the sticky
      // navigation. Only reframe if part of the viewer is clipped.
      const frame = target.current.closest(".planet-stage, .xhand-viewer");
      const { top, bottom } = frame.getBoundingClientRect();
      const header = document.querySelector("#cx-pages .site-bar");
      const inset = parseFloat(getComputedStyle(frame).getPropertyValue("--index-bottom"))
        || header.offsetHeight;
      const end = Math.max(bottom, event.currentTarget.getBoundingClientRect().bottom);
      if (top < inset || end > innerHeight) {
        const space = innerHeight - inset - (end - top);
        window.scrollBy({
          top: top - inset - (space > 0 ? space / 2 : space - 6),
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        });
      }
    }
    setActive(!active);
  }

  return (
    <div className="touch-guide">
      <span>{active ? hint : "Swipe to rotate"}</span>
      <button
        type="button"
        aria-pressed={active}
        onClick={toggle}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d={active ? "M3 10l5 5 9-10" :
            "M10 2v16M2 10h16M7 5l3-3 3 3M7 15l3 3 3-3M5 7l-3 3 3 3M15 7l3 3-3 3"} />
        </svg>
        {active ? "Done" : label}
      </button>
      {reset && (
        <button type="button" aria-label="Return to Sydney" title="Return to Sydney" onClick={reset}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2 2v5h5M2 7a6 6 0 1 1 1 4.5" />
          </svg>
        </button>
      )}
    </div>
  );
}

TouchGuide.propTypes = {
  active: PropTypes.bool.isRequired,
  setActive: PropTypes.func.isRequired,
  target: PropTypes.object.isRequired,
  label: PropTypes.string.isRequired,
  hint: PropTypes.string.isRequired,
  reset: PropTypes.func,
};
