import backdrop from "../assets/lab/room.jpg";
import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import ResumeDownload from "../components/ResumeDownload";
import CTA from "../components/CTA";
import ProfileLink from "../components/ProfileLink";
import { education, experiences, skills } from "../constants";
import { mountGlobe } from "../robotics/globe";

const symbols = [
  <path key="code" d="M10 8 3 15l7 7m12-14 7 7-7 7M19 4l-6 22" />,
  <g key="data">
    <ellipse cx="16" cy="7" rx="11" ry="4" />
    <path d="M5 7v17c0 5.4 22 5.4 22 0V7M5 15.5c0 5.4 22 5.4 22 0" />
  </g>,
  <g key="arm">
    <path d="M3 28h17M6 28l1-4h9l1 4m-8-4 3-10m3 10 1-10M18 9l6-4 3 4-7 5m6-6 2 6m-3 5 1-4 4-1 1 3M9 12 4 9" />
    <circle cx="14" cy="11" r="4" />
  </g>,
];

export default function About() {
  const globe = useRef(null);
  useEffect(() => mountGlobe(globe.current), []);
  return (
    <section className="profile-page">
      <div className="profile-intro">
        <div className="profile-copy">
          <h1>
            <span>Hello, I’m </span>Changjian (Edward) Xiong
          </h1>
          <div className="signal-rule" />
          <p>
            I’m a Sydney-based software developer and Teaching Assistant at
            Macquarie University, where I teach data science and unstructured
            data mining. My professional work spans e-commerce websites, Java
            applications and data systems.
          </p>
          <p>
            At Macquarie’s Embodied AI and Systems Lab, I work on robotic
            manipulation. I’m interested in vision-language-action models and
            how robots can learn from fewer demonstrations.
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
          <canvas
            ref={globe}
            tabIndex={0}
            role="img"
            aria-label="Interactive globe centred on Sydney. Drag or use arrow keys to rotate. Double-click or press Home to return to Sydney."
            aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Home"
          />
        </div>
      </div>
      <div className="page-inset">
        <section className="skills-block">
          <h2 className="section-title">Technical Skills</h2>
          <div className="skills-list">
            {skills.map((skill, index) => (
              <section key={skill.name}>
                <svg
                  viewBox="0 0 32 32"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.55"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                >
                  {symbols[index]}
                </svg>
                <h3>{skill.name}</h3>
                <p>{skill.technologies}</p>
              </section>
            ))}
          </div>
        </section>
        <section className="history">
          <h2 className="section-title">Work and Teaching Experience</h2>
          <ol>
            {experiences.map((experience) => (
              <li key={experience.organisation}>
                <p className="period">{experience.date}</p>
                <div className="appointment">
                  <h3>{experience.title}</h3>
                  <p>{experience.organisation}</p>
                  <ul>
                    {experience.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                </div>
              </li>
            ))}
          </ol>
        </section>
        <section className="education">
          <h2 className="section-title">Education</h2>
          <ul>
            {education.map((entry) => (
              <li key={entry.institution}>
                <h3>{entry.degree}</h3>
                <p>
                  {entry.institution} · {entry.date}
                </p>
                <p>{entry.focus}</p>
              </li>
            ))}
          </ul>
        </section>
        <CTA />
      </div>
    </section>
  );
}
