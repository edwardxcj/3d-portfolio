import backdrop from "../assets/lab/room.jpg";
import emailjs from "@emailjs/browser";
import { lazy, useState } from "react";

import Alert from "../components/Alert";
import OptionalScene from "../components/OptionalScene";
import ProfileLink from "../components/ProfileLink";
import useAlert from "../hooks/useAlert";

const ContactScene = lazy(() => import("../components/ContactScene"));

const contactEmail = "edwardxcj@gmail.com";
const emptyForm = { name: "", email: "", message: "" };
const serviceId = import.meta.env.VITE_APP_EMAILJS_SERVICE_ID?.trim();
const templateId = import.meta.env.VITE_APP_EMAILJS_TEMPLATE_ID?.trim();
const publicKey = import.meta.env.VITE_APP_EMAILJS_PUBLIC_KEY?.trim();

const Contact = () => {
  const [form, setForm] = useState(emptyForm);
  const { alert, showAlert, hideAlert } = useAlert();
  const [loading, setLoading] = useState(false);
  const [currentAnimation, setCurrentAnimation] = useState("idle");

  const handleChange = ({ target: { name, value } }) => {
    setForm((previousForm) => ({ ...previousForm, [name]: value }));
    if (alert.show) hideAlert();
  };

  const handleFocus = () => setCurrentAnimation("walk");
  const handleBlur = () => setCurrentAnimation("idle");

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;

    const name = form.name.trim();
    const email = form.email.trim();
    const message = form.message.trim();
    if (!name || !email || !message) {
      showAlert({ text: "Please enter your name, email, and message." });
      return;
    }

    if (import.meta.env.MODE === "preview") {
      showAlert({ text: "No message was sent.", type: "preview" });
      return;
    }

    if (!serviceId || !templateId || !publicKey) {
      showAlert({
        text: "The contact form is unavailable. Please email me directly.",
      });
      return;
    }

    hideAlert();
    setLoading(true);
    setCurrentAnimation("hit");

    try {
      await emailjs.send(
        serviceId,
        templateId,
        {
          from_name: name,
          to_name: "Changjian Xiong",
          from_email: email,
          to_email: contactEmail,
          message,
        },
        publicKey,
      );

      setForm(emptyForm);
      showAlert({ text: "Thanks for your message!", type: "success" });
    } catch (error) {
      console.error(
        "EmailJS contact send failed",
        error?.status,
        error?.text ?? error?.message,
      );
      showAlert({
        text: "Your message couldn't be sent. Please try again or email me directly.",
      });
    } finally {
      setLoading(false);
      setCurrentAnimation("idle");
    }
  };

  return (
    <section className="inquiry-page">
      <div className="inquiry-copy">
        <h1>Get in Touch</h1>
        <div className="signal-rule" />

        <form
          onSubmit={handleSubmit}
          aria-busy={loading}
          className="inquiry-form"
        >
          <label>
            Name
            <input
              type="text"
              name="name"
              placeholder="John"
              required
              readOnly={loading}
              value={form.name}
              onChange={handleChange}
              onFocus={handleFocus}
              onBlur={handleBlur}
            />
          </label>
          <label>
            Email
            <input
              type="email"
              name="email"
              placeholder="John@gmail.com"
              required
              readOnly={loading}
              value={form.email}
              onChange={handleChange}
              onFocus={handleFocus}
              onBlur={handleBlur}
            />
          </label>
          <label>
            Your Message
            <textarea
              name="message"
              rows="4"
              placeholder="Write your thoughts here..."
              required
              readOnly={loading}
              value={form.message}
              onChange={handleChange}
              onFocus={handleFocus}
              onBlur={handleBlur}
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="signal-action"
            onFocus={handleFocus}
            onBlur={handleBlur}
          >
            {loading ? "Sending..." : "Submit"}
          </button>
        </form>
        {alert.show && <Alert {...alert} />}
        <div className="direct">
          <a href={`mailto:${contactEmail}`} className="direct-email">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="2" y="4.5" width="20" height="15" rx="2" />
              <path d="m3 6 9 7 9-7" />
            </svg>
            Email me
          </a>
          <ProfileLink network="LinkedIn">LinkedIn</ProfileLink>
          <ProfileLink network="GitHub">GitHub</ProfileLink>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="signal-fox"
        style={{ "--scene-image": "url(" + backdrop + ")" }}
      >
        <div className="projector" />
        <OptionalScene>
          <ContactScene currentAnimation={currentAnimation} />
        </OptionalScene>
      </div>
    </section>
  );
};

export default Contact;
