import { Link } from "react-router-dom";

export default function ContactCTA() {
  return (
    <section className="site-cta">
      <p>
        Have a project in mind? <br />
        Let’s build something together!
      </p>
      <Link to="/contact" className="signal-action">
        Contact
      </Link>
    </section>
  );
}
