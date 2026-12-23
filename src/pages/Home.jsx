import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";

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
  const [selected, select] = useState(null);
  const stage = useRef(null);
  const plate = useRef(null);
  const canvas = useRef(null);
  const pin = useRef(null);
  const name = useRef(null);
  const current = projects[selected];
  const exploring = selected !== null;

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
      const narrow = scope.clientWidth <= 680;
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

    // The inert Projects iframe only needs the exact resting pose, not another GPU context.
    if (window.parent === window) {
      Promise.all([
        import("../robotics/trackArm"),
        import("../assets/lab/arm.jpg"),
      ])
        .then(([{ trackArm }, { default: arm }]) => {
          if (disposed) return;
          cleanup = trackArm({
            stage: scope,
            plate: plate.current,
            canvas: canvas.current,
            pin: pin.current,
            controls,
            onStation: setStation,
            sourceUrl: arm,
            roomUrl: room,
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

  const navigate = useCallback((delta) => {
    if (controls.current) {
      controls.current.go(delta);
      return;
    }
    select((index) => {
      const start = index ?? (delta > 0 ? -1 : 0);
      return (start + delta + projects.length) % projects.length;
    });
  }, []);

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
  }, [navigate, manual, closeControls]);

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
                  Software developer &amp; Teaching Assistant
                </p>
                <div className="lab-dash" aria-hidden="true" />
                <p className="lab-line">AI meets the physical world.</p>
                <div className="lab-actions">
                  <button
                    type="button"
                    className="lab-launch"
                    onClick={() => select(0)}
                  >
                    Explore projects
                    <svg viewBox="0 0 28 18" aria-hidden="true">
                      <path d="M1 9h24m-8-8 8 8-8 8" />
                    </svg>
                  </button>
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
              </div>
              {manual && (
                <ArmControls controls={controls} onClose={closeControls} />
              )}
              <button
                hidden={manual}
                ref={pin}
                type="button"
                className="lab-pin"
                aria-label="Robotic Manipulation · Explore the 3D model"
                onClick={() => select(0)}
              >
                <span className="lab-leader" aria-hidden="true" />
                <span className="lab-tag">Robotic Manipulation</span>
              </button>
            </div>
          ) : (
            <div className="lab-work" key={current.name}>
              <div className="lab-copy">
                <p className="lab-micro">
                  {current.milestones
                    ? "Macquarie University"
                    : current.status || "Interactive portfolio"}
                </p>
                <h2 aria-live="polite">
                  {current.milestones
                    ? "Robotic Arm & Dexterous Hand"
                    : current.name}
                </h2>
                <p className="lab-blurb">
                  {current.milestones
                    ? "At the Embodied AI and Systems Lab, I paired an xArm with an XHAND and used their Python SDKs to test coordinated movement. I’m now exploring teleoperation and ways to record human demonstrations."
                    : current.description}
                </p>
                <p className="lab-stack">
                  {current.technologies.split(", ").join(" · ")}
                </p>
                <div className="lab-links">
                  {current.milestones && (
                    <Link to="/projects">Research details →</Link>
                  )}
                  {current.preview?.siteUrl === "/" && (
                    <button type="button" onClick={() => select(null)}>
                      Home →
                    </button>
                  )}
                  {current.links.map(({ url, label }) =>
                    url.startsWith("/") ? (
                      <Link key={url} to={url}>
                        {label} →
                      </Link>
                    ) : (
                      <a key={url} href={url} target="_blank" rel="noreferrer">
                        {label} ↗
                      </a>
                    ),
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
                ) : current.preview.siteUrl === "/" ? (
                  <button
                    type="button"
                    className="lab-preview"
                    onClick={() => select(null)}
                    aria-label="Return to the homepage"
                  >
                    <img
                      alt={current.preview.alt}
                      src={current.preview.source}
                    />
                    <span aria-hidden="true">→</span>
                  </button>
                ) : (
                  <a
                    className="lab-preview"
                    href={current.preview.siteUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <img
                      alt={current.preview.alt}
                      src={current.preview.source}
                    />
                    <span aria-hidden="true">↗</span>
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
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
                    <span className="drag-prompt">Drag to rotate</span>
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
