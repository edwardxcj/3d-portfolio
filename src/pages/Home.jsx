import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import ProjectPreview from "../components/ProjectPreview";
import ProjectSource from "../components/ProjectSource";
import ProfileLink from "../components/ProfileLink";
import { projects } from "../constants";
import rest from "../assets/lab/rest.webp";
import ArmControls from "../robotics/ArmControls";
import room from "../assets/lab/room.jpg";
import "../robotics/lab.css";

const Inspection = lazy(() => import("../robotics/Inspection"));

const stations = [null, "About", "Projects", "Contact"];
function Home() {
  const [station, setStation] = useState(0);
  const controls = useRef(null);
  const opener = useRef(null);
  const [manual, setManual] = useState(false);
  const closeControls = useCallback(() => {
    setManual(false);
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  }, []);
  const destination = stations[station];
  // Keep the current slide on the home history entry. Back from a case
  // returns to that slide without stepping through every carousel change.
  const location = useLocation();
  const changeRoute = useNavigate();
  const selected = projects.findIndex(
    ({ id }) => id === location.state?.homeProject,
  );
  const select = useCallback(
    (index) => {
      const homeProject = projects[index]?.id;
      if (homeProject === location.state?.homeProject) return;
      const { pathname, search, hash } = location;
      changeRoute(
        { pathname, search, hash },
        { replace: true, state: { ...location.state, homeProject } },
      );
    },
    [location, changeRoute],
  );
  const stage = useRef(null);
  const plate = useRef(null);
  const canvas = useRef(null);
  const pin = useRef(null);
  const name = useRef(null);
  const current = projects[selected];
  const exploring = selected >= 0;
  const casePath = exploring ? `/projects/${current.id}` : null;

  useEffect(() => {
    if (exploring) {
      setStation(0);
      return;
    }
    const heading = name.current;
    const scope = stage.current;
    let disposed = false;
    let cleanup;

    function fitTitle() {
      if (disposed || !heading.offsetWidth) return;
      heading.style.transform = "";
      const range = document.createRange();
      range.selectNodeContents(heading);
      const width = range.getBoundingClientRect().width;
      const narrow = getComputedStyle(scope).getPropertyValue("--stacked").trim() === "1";
      if (width) {
        const factor = Math.min(
          narrow ? 1.03 : 1.14,
          (scope.clientWidth * (narrow ? 0.87 : 0.33)) / width,
        );
        heading.style.transform = "scaleX(" + factor + ")";
      }
    }

    const observer = new ResizeObserver(fitTitle);
    observer.observe(scope);
    observer.observe(heading);
    document.fonts.ready.then(fitTitle);

    // Only the portfolio's own direct embed should allocate a second 3D scene.
    const preview =
      window.parent !== window &&
      window.parent === window.top &&
      window.frameElement !== null &&
      new URLSearchParams(window.location.search).get("preview") === "portfolio";
    if (window.parent === window || preview) {
      import("../robotics/trackArm")
        .then(({ trackArm }) => {
          if (disposed) return;
          cleanup = trackArm({
            stage: scope,
            plate: plate.current,
            canvas: canvas.current,
            pin: pin.current,
            controls,
            onStation: setStation,
            roomUrl: room,
            preview,
          });
        })
        .catch(() => {
          /* Keep the static hero and navigation available. */
        });
    }

    return () => {
      disposed = true;
      observer.disconnect();
      cleanup?.();
    };
  }, [exploring]);

  const navigate = useCallback(
    (delta) => {
      if (controls.current) {
        controls.current.go(delta);
        return;
      }
      const start = exploring ? selected : delta > 0 ? -1 : 0;
      select((start + delta + projects.length) % projects.length);
    },
    [exploring, select, selected],
  );

  useEffect(() => {
    function key(event) {
      if (event.key === "Escape") {
        if (manual) closeControls();
        controls.current?.reset();
        select(null);
        return;
      }
      if (
        event.target.matches("input, textarea, select") ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        navigate(event.key === "ArrowRight" ? 1 : -1);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [navigate, manual, closeControls, select]);

  function reportReady() {
    if (window.parent !== window) {
      requestAnimationFrame(() => {
        window.parent.postMessage(
          { type: "portfolio-scene-ready" },
          window.location.origin,
        );
      });
    }
  }

  return (
    <section id="cx-arm-lab" aria-label="Changjian Xiong’s portfolio">
      <div
        className="lab-stage"
        ref={stage}
        data-screen={exploring ? "work" : "home"}
      >
        <div className="lab-plate" aria-hidden="true" ref={plate}>
          <img
            src={rest}
            alt=""
            width="1672"
            height="941"
            onLoad={reportReady}
          />
          <canvas ref={canvas} className="lab-follow" hidden />
          <div className="lab-lights" />
          <div className="lab-dust">
            {Array.from({ length: 37 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: 6 + ((i * 31.35) % 87) + "%",
                  top: 9 + ((i * 47.471) % 84) + "%",
                  animationDelay: (-(i * 3.801) % 13) + "s",
                  animationDuration: 7 + ((i * 7.448) % 10) + "s",
                }}
              />
            ))}
          </div>
        </div>
        <header className="lab-head">
          <button
            type="button"
            className="lab-brand"
            aria-label="Changjian Xiong, home"
            onClick={() => {
              controls.current?.reset();
              setManual(false);
              select(null);
            }}
          >
            CX
          </button>
          <span aria-hidden="true" />
          <nav aria-label="Main navigation">
            <Link to="/about">About</Link>
            <Link to="/projects">Projects</Link>
            <Link to="/contact">Contact</Link>
          </nav>
        </header>
        <div className="lab-content">
          {!exploring ? (
            <div className="lab-opening">
              <div className="lab-touch" aria-hidden="true" />
              <div className="lab-overview" hidden={manual}>
                <h1 ref={name}>Changjian Xiong</h1>
                <p className="lab-role">
                  Software Developer &amp; Teaching Assistant
                </p>
                <div className="lab-dash" aria-hidden="true" />
                <p className="lab-line">
                  I build web applications<br />and teach data science.
                </p>
                <div className="lab-actions">
                  <Link className="lab-launch" to="/projects">
                    Explore projects
                    <svg viewBox="0 0 28 18" aria-hidden="true">
                      <path d="M1 9h24m-8-8 8 8-8 8" />
                    </svg>
                  </Link>
                  <Link className="lab-resume" to="/resume">
                    View résumé
                    <svg viewBox="0 0 20 20" aria-hidden="true">
                      <path d="M3 4h14v12H3zM6 8h8M6 12h5" />
                    </svg>
                  </Link>
                </div>
              </div>
              {manual && (
                <ArmControls controls={controls} onClose={closeControls} />
              )}
              <button
                hidden={manual}
                ref={pin}
                type="button"
                className="lab-pin"
                aria-label="xArm 7 + XHAND 1 · Explore the 3D model"
                onClick={() => select(0)}
              >
                <span className="lab-leader" aria-hidden="true" />
                <span className="lab-tag">xArm 7 + XHAND 1</span>
              </button>
            </div>
          ) : (
            <div className="lab-work" key={current.name}>
              <div className="lab-copy">
                <p className="lab-micro">{current.status}</p>
                <h2 aria-live="polite">
                  {current.milestones
                    ? "Robotic Arm & Dexterous Hand"
                    : current.name}
                </h2>
                <p className="lab-blurb">{current.description}</p>
                <p className="lab-stack">
                  {current.technologies.join(" · ")}
                </p>
                <div className="lab-links">
                  {current.milestones ? (
                    <Link id={`home-case-${current.id}`} to={casePath}>
                      Research details →
                    </Link>
                  ) : current.preview.siteUrl === "/" ? (
                    <button type="button" onClick={() => select(null)}>
                      View homepage →
                    </button>
                  ) : (
                    <a href={current.preview.siteUrl} target="_blank" rel="noreferrer">
                      Visit site ↗
                    </a>
                  )}
                  <ProjectSource project={current} />
                  {!current.milestones && (
                    <Link id={`home-case-${current.id}`} to={casePath}>
                      Case study →
                    </Link>
                  )}
                </div>
              </div>
              <div className="lab-media">
                {current.milestones ? (
                  <Suspense
                    fallback={
                      <p className="lab-loader" role="status">
                        Loading model…
                      </p>
                    }
                  >
                    <Inspection />
                  </Suspense>
                ) : (
                  <ProjectPreview
                    id={current.id}
                    name={current.name}
                    preview={current.preview}
                    onHome={() => select(null)}
                  />
                )}
              </div>
            </div>
          )}
        </div>
        {!exploring && !manual && (
          <div className="lab-profiles">
            <ProfileLink network="GitHub" />
            <ProfileLink network="LinkedIn" />
            <button
              type="button"
              className="lab-adjust"
              ref={opener}
              onClick={() => setManual(true)}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 20 20"
                aria-hidden="true"
              >
                <path d="M1 6h4m4 0h10M1 14h10m4 0h4" />
                <circle cx="7" cy="6" r="2" />
                <circle cx="13" cy="14" r="2" />
              </svg>
              Arm controls
            </button>
          </div>
        )}
        <footer className="lab-foot">
          <button
            type="button"
            aria-label={exploring ? "Previous project" : "Rotate left"}
            onClick={() => navigate(-1)}
          >
            <svg viewBox="0 0 14 24" aria-hidden="true">
              <path d="M12 2 2 12l10 10" />
            </svg>
          </button>
          <div aria-live="polite" className="lab-position">
            {!exploring && destination ? (
              <Link
                className="lab-waypoint"
                key={destination}
                to={"/" + destination.toLowerCase()}
              >
                {destination} <span aria-hidden="true">→</span>
              </Link>
            ) : (
              <button
                type="button"
                className="lab-middle"
                onClick={() => navigate(1)}
              >
                {exploring ? (
                  [selected + 1, projects.length]
                    .map((n) => String(n).padStart(2, "0"))
                    .join(" / ")
                ) : (
                  <>
                    <span className="drag-prompt">Drag arm · Hold to grip</span>
                    <span className="tap-prompt">Explore projects</span>
                  </>
                )}
              </button>
            )}
            {!exploring && (
              <span className="lab-ticks" aria-hidden="true">
                {stations.map((label, i) => (
                  <i key={label || "Home"} data-lit={station === i} />
                ))}
              </span>
            )}
          </div>
          <button
            type="button"
            aria-label={exploring ? "Next project" : "Rotate right"}
            onClick={() => navigate(1)}
          >
            <svg viewBox="0 0 14 24" aria-hidden="true">
              <path d="m2 2 10 10L2 22" />
            </svg>
          </button>
        </footer>
        {exploring && (
          <button
            type="button"
            className="lab-return"
            onClick={() => select(null)}
          >
            ← Home
          </button>
        )}
      </div>
    </section>
  );
}

export default Home;
