import { Link } from "react-router-dom";
import ProfileLink from "../components/ProfileLink";
import ResumeDownload from "../components/ResumeDownload";
import { education, experiences, skills } from "../constants";
import "./Resume.css";

const selectedWork = [
  {
    id: "jobwin",
    title: "JobWin",
    overview:
      "Built an interactive job map and tools to match résumés to openings, track applications and practise interviews in English and Chinese.",
  },
  {
    id: "zeronet",
    title: "ZeroNet",
    overview:
      "Developed a photo and video sharing app that saves drafts locally. Used TanStack Query to paginate the feed and restore the scroll position when readers return from a post.",
  },
  {
    id: "robotics",
    title: "Robotic manipulation",
    overview:
      "Connected an xArm 7 to an XHAND 1 using their Python SDKs and tested coordinated arm and finger movements. Current work at Macquarie University’s Embodied AI and Systems Lab focuses on teleoperation.",
  },
];

export default function Resume() {
  return (
    <section className="resume-page" aria-labelledby="resume-name">
      <header className="resume-heading">
        <div>
          <span>Résumé</span>
          <h1 id="resume-name">Changjian (Edward) Xiong</h1>
          <p>
            Software Developer &amp; Teaching Assistant
            <span>Sydney, Australia</span>
          </p>
        </div>
        <address>
          <a href="mailto:edwardxcj@gmail.com">edwardxcj@gmail.com</a>
          <ProfileLink network="LinkedIn">LinkedIn</ProfileLink>
          <ProfileLink network="GitHub">GitHub</ProfileLink>
        </address>
        <ResumeDownload />
      </header>

      <section>
        <h2>Experience</h2>
        <ol>
          {experiences.map(({ organisation, date, title, points }) => (
            <li key={organisation}>
              <div className="resume-entry">
                <h3>{title}</h3>
                <span>{date}</span>
              </div>
              <p>{organisation}</p>
              <ul>
                {points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2>Selected projects and research</h2>
        <ul>
          {selectedWork.map(({ id, title, overview }) => (
            <li key={id}>
              <h3>
                <Link to={`/projects#${id}`}>
                  {title} <span aria-hidden="true">→</span>
                </Link>
              </h3>
              <p>{overview}</p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Technical skills</h2>
        <dl>
          {skills.map(({ name, technologies }) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{technologies}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2>Education</h2>
        <ul>
          {education.map(({ degree, institution, date, focus }) => (
            <li key={institution}>
              <div className="resume-entry">
                <h3>{degree}</h3>
                <span>{date}</span>
              </div>
              <p>{institution}</p>
              <p>{focus}</p>
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}
