import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigationType, useParams } from "react-router-dom";
import { hasPosition } from "../readingPosition";
import { projects } from "../constants";

const labels = {
  robotics: "Robotics",
  jobwin: "JobWin",
  "star-pavilion": "Star Pavilion",
  zeronet: "ZeroNet",
  portfolio: "Portfolio",
  crwn: "CRWN",
};
const entries = ["", ...projects.map(project => project.id)];
const motion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";

function revealActiveLink(nav, behavior) {
  const link = nav.querySelector('[aria-current="location"]');
  const left = link.offsetLeft - nav.scrollLeft;
  if (left < 44 || left + link.offsetWidth > nav.clientWidth - 44) {
    nav.scrollTo({
      left: link.offsetLeft + (link.offsetWidth - nav.clientWidth) / 2,
      behavior,
    });
  }
}

export default function ProjectIndex() {
  const bar = useRef(null);
  const [active, setActive] = useState("");
  const [edges, setEdges] = useState({ left: false, right: false });
  const { hash, key, state } = useLocation();
  const { projectId } = useParams();
  const firstVisit = useRef(true);
  const navigation = useNavigationType();

  useLayoutEffect(() => {
    const nav = bar.current;
    const page = nav.closest(".work-page");
    const header = document.querySelector("#cx-pages .site-bar");
    const articles = projects.map(({ id }) => document.getElementById(id));
    let tick;
    let top;
    let aligned;
    let width = nav.clientWidth;
    function update() {
      tick = null;
      const threshold = top + Math.min(100, innerHeight * 0.1);
      const last = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
      const item = articles.findLast(article => article.getBoundingClientRect().top <= threshold);
      aligned = item && Math.abs(item.getBoundingClientRect().top - top) < 10 ? item : null;
      setActive(last ? articles.at(-1).id : item?.id || "");
    }
    function schedule() {
      if (!tick) tick = requestAnimationFrame(update);
    }
    function checkEdges() {
      const left = nav.scrollLeft > 2;
      const right = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 2;
      setEdges(prev => prev.left === left && prev.right === right ? prev : { left, right });
    }
    function measure() {
      checkEdges();
      page.style.setProperty("--header-height", header.offsetHeight + "px");
      top = header.offsetHeight + nav.offsetHeight;
      page.style.setProperty("--index-bottom", top + "px");
      if (nav.clientWidth !== width) {
        // Keep a selected project in place across a phone rotation or pane resize.
        width = nav.clientWidth;
        revealActiveLink(nav, "instant");
        aligned?.scrollIntoView({ block: "start", behavior: "instant" });
      }
      schedule();
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    observer.observe(nav);
    articles.forEach(article => observer.observe(article));
    nav.addEventListener("scroll", checkEdges, { passive: true });
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      observer.disconnect();
      nav.removeEventListener("scroll", checkEdges);
      window.removeEventListener("scroll", schedule);
      cancelAnimationFrame(tick);
    };
  }, []);

  useLayoutEffect(() => {
    // Land on the right article before the first frame or any media observers.
    // In-place controls handle their own focus and reveal just the new content.
    const initial = firstVisit.current;
    firstVisit.current = false;
    if (navigation === "POP" && hasPosition(key)) return;
    if (!initial && navigation !== "POP" && state?.inlinePanel) return;
    const id = projectId || hash.slice(1);
    if (!entries.includes(id)) return;
    const behavior = initial || navigation === "POP" ? "instant" : motion();
    if (!id) {
      window.scrollTo({ top: 0, behavior });
      return;
    }
    const target = document.getElementById(id);
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior, block: "start" });
  }, [hash, key, navigation, projectId, state]);

  useEffect(() => {
    revealActiveLink(bar.current, motion());
  }, [active]);

  function shift(direction) {
    const nav = bar.current;
    nav.scrollBy({ left: direction * (nav.clientWidth - 105), behavior: motion() });
  }

  return (
    <div className="index-rail">
      <nav className="project-index" ref={bar} aria-label="Jump to a project">
        {entries.map(id => (
          <Link
            key={id}
            to={id ? "/projects#" + id : "/projects"}
            aria-current={active === id ? "location" : undefined}
            data-project={id}
          >
            {labels[id] || "All"}
          </Link>
        ))}
      </nav>
      {edges.left && (
        <button type="button" className="index-prev" aria-label="Show earlier project links" onClick={() => shift(-1)}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m11 2-6 6 6 6" /></svg>
        </button>
      )}
      {edges.right && (
        <button type="button" aria-label="Show more project links" onClick={() => shift(1)}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m5 2 6 6-6 6" /></svg>
        </button>
      )}
    </div>
  );
}
