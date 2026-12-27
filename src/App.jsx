import { lazy, Suspense, useLayoutEffect } from "react";
import {
  Route,
  BrowserRouter as Router,
  Routes,
  useLocation,
  useNavigationType,
} from "react-router-dom";
import { trackPosition } from "./readingPosition";
import { updateMetadata } from "./seo";
import Navbar from "./components/Navbar";
import "./robotics/pages.css";

const Home = lazy(() => import("./pages/Home"));
const IslandHome = lazy(() => import("./pages/IslandHome"));
const Resume = lazy(() => import("./pages/Resume"));
const About = lazy(() => import("./pages/About"));
const Projects = lazy(() => import("./pages/Projects"));
const Contact = lazy(() => import("./pages/Contact"));

function ReadingPosition() {
  const { key, pathname } = useLocation();
  const action = useNavigationType();
  useLayoutEffect(() => {
    if (action !== "POP" && !pathname.startsWith("/projects") &&
        !(pathname === "/" && action === "REPLACE")) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    return trackPosition(window, key, action === "POP");
  }, [key, pathname, action]);
  return null;
}

function Portfolio() {
  const { pathname } = useLocation();
  const original = pathname === "/island" || pathname === "/island/";
  const page = pathname.split("/")[1];

  useLayoutEffect(() => {
    updateMetadata(pathname);
  }, [pathname]);

  useLayoutEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = "manual";
    return () => { history.scrollRestoration = previous; };
  }, []);

  return (
    <main
      id={page && !original ? "cx-pages" : undefined}
      data-view={page}
      className={original ? "bg-slate-300/20 h-full" : "site-surface"}
    >
      <Navbar />
      <Suspense
        fallback={
          <p className="max-container" role="status">
            Loading page…
          </p>
        }
      >
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/island" element={<IslandHome />} />
          <Route path="/about" element={<About />} />
          <Route path="/resume" element={<Resume />} />
          <Route path="/projects/:projectId?" element={<Projects />} />
          <Route path="/contact" element={<Contact />} />
        </Routes>
        <ReadingPosition />
      </Suspense>
    </main>
  );
}

export default function App() {
  return (
    <Router>
      <Portfolio />
    </Router>
  );
}
