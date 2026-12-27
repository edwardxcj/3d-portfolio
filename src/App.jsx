import { lazy, Suspense, useLayoutEffect } from "react";
import {
  Route,
  BrowserRouter as Router,
  Routes,
  useLocation,
} from "react-router-dom";
import { updateMetadata } from "./seo";
import Navbar from "./components/Navbar";
import "./robotics/pages.css";

const Home = lazy(() => import("./pages/Home"));
const IslandHome = lazy(() => import("./pages/IslandHome"));
const Resume = lazy(() => import("./pages/Resume"));
const About = lazy(() => import("./pages/About"));
const Projects = lazy(() => import("./pages/Projects"));
const Contact = lazy(() => import("./pages/Contact"));

function Portfolio() {
  const { pathname } = useLocation();
  const original = pathname === "/island" || pathname === "/island/";
  const page = pathname.split("/")[1];

  useLayoutEffect(() => {
    updateMetadata(pathname);
    // The project index owns scroll and focus for case studies and legacy anchors.
    if (page !== "projects") window.scrollTo(0, 0);
  }, [pathname, page]);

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
