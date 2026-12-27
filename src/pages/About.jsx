import { Link } from "react-router-dom";
import backdrop from "../assets/lab/room.jpg";
import CTA from "../components/CTA";
import ProfileLink from "../components/ProfileLink";
import ResumeDownload from "../components/ResumeDownload";
import InteractiveGlobe from "../robotics/InteractiveGlobe";
import "./About.css";

const examples = [
  {
    id: "zeronet",
    name: "ZeroNet",
    skill: "Web development",
    icon: <path d="M10 8 3 15l7 7m12-14 7 7-7 7M19 4l-6 22" />,
    detail:
      "I used React, TypeScript and TanStack Query to restore each reader’s place in the feed when they return from a post.",
  },
  {
    id: "star-pavilion",
    name: "Star Pavilion",
    skill: "3D visualisation",
    icon: (
      <>
        <circle cx="16" cy="16" r="4" />
        <ellipse cx="16" cy="16" rx="15" ry="7" transform="rotate(-35 16 16)" />
        <path d="M7 14a11 11 0 1 1 15 11" />
      </>
    ),
    detail:
      "I built an interactive model of the solar system in Three.js so visitors can view the planets from different angles.",
  },
  {
    id: "robotics",
    name: "xArm 7 + XHAND 1",
    skill: "Hardware integration",
    icon: (
      <>
        <path d="M3 28h17M6 28l1-4h9l1 4m-8-4 3-10m3 10 1-10M18 9l6-4 3 4-7 5m6-6 2 6m-3 5 1-4 4-1 1 3M9 12 4 9" />
        <circle cx="14" cy="11" r="4" />
      </>
    ),
    detail:
      "I used the Python SDKs for the xArm 7 and XHAND 1 to coordinate the movements of the arm and fingers.",
  },
];

export default function About() {
  return (
    <section className="profile-page">
      <div className="profile-intro">
        <div className="profile-copy">
          <h1>
            <span>Hello, I’m </span>Changjian (Edward) Xiong
          </h1>
          <div className="signal-rule" />
          <p>
            I’m a software developer in Sydney and a Teaching Assistant at
            Macquarie University. I build web applications and teach data science.
          </p>
          <p>
            One small detail in{" "}
            <Link className="profile-story-link" to="/projects/jobwin">
              JobWin
            </Link>{" "}
            sums up how I approach software. When an employer calls back, you
            can open the application and see which résumé you sent, even after
            switching between English and Chinese.
          </p>
          <div className="profile-actions">
            <Link className="profile-link" to="/resume">
              View résumé <span aria-hidden="true">→</span>
            </Link>
            <ResumeDownload />
            <ProfileLink network="LinkedIn">
              View LinkedIn
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M4 16 16 4M5 4h11v11" />
              </svg>
            </ProfileLink>
          </div>
        </div>
        <div
          className="planet-stage"
          style={{ "--scene-image": "url(" + backdrop + ")" }}
        >
          <InteractiveGlobe />
        </div>
      </div>
      <div className="page-inset">
        <section className="skills-block">
          <h2 className="section-title">Skills in practice</h2>
          <div className="skills-list">
            {examples.map(({ id, name, skill, detail, icon }) => (
              <section key={id} data-project={id}>
                <svg
                  viewBox="0 0 32 32"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.55"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                >
                  {icon}
                </svg>
                <h3>{skill}</h3>
                <p>{detail}</p>
                <Link className="profile-case" to={`/projects/${id}`}>
                  {name} <span aria-hidden="true">→</span>
                </Link>
              </section>
            ))}
          </div>
        </section>
        <section className="profile-background">
          <h2 className="section-title">My background</h2>
          <dl>
            <div>
              <dt>In industry</dt>
              <dd>
                I built and maintained two online clothing stores at Deluxe
                Fashion. Before that, I worked on Java applications and API
                portals for government credit information services at WeCredo.
              </dd>
            </div>
            <div>
              <dt>In the classroom</dt>
              <dd>
                I studied data management and analytics during my master’s at
                the University of Sydney. At Macquarie, I help students use
                Python to explore unstructured data, visualise patterns and
                evaluate models.
              </dd>
            </div>
            <div>
              <dt>In the lab</dt>
              <dd>
                At Macquarie’s Embodied AI and Systems Lab, I’m exploring how
                people can control robots remotely. I’m interested in how
                vision-language-action models could help robots learn from
                fewer demonstrations.
              </dd>
            </div>
          </dl>
        </section>
        <CTA />
      </div>
    </section>
  );
}
