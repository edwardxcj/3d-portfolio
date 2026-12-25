import PropTypes from "prop-types";

import { socialLinks } from "../constants";
import "./ProfileLink.css";

const icons = {
  GitHub: (
    <path d="M9 21.5v-3.1c-3 .9-4.1-.4-4.8-1.8-.4-.8-1-1.2-1.7-1.5M15 21.5v-3.4c0-1.1-.3-1.9-.9-2.4 3.2-.4 6.5-1.6 6.5-6.5 0-1.4-.5-2.7-1.6-3.7.2-.5.5-1.9-.2-3.5 0 0-1.2-.4-3.9 1.4a13.7 13.7 0 0 0-5.8 0C6.4 1.6 5.2 2 5.2 2c-.7 1.6-.4 3-.2 3.5a5 5 0 0 0-1.6 3.7c0 4.9 3.3 6.1 6.5 6.5-.6.5-.9 1.3-.9 2.4v.3" />
  ),
  LinkedIn: (
    <>
      <rect x="2.5" y="2.5" width="19" height="19" rx="2.5" />
      <circle cx="7.2" cy="7.4" r="1.2" fill="currentColor" stroke="none" />
      <path d="M7.2 11v6.2M11.5 17.2V11m0 2.8a2.8 2.8 0 0 1 5.6 0v3.4" />
    </>
  ),
};

export default function ProfileLink({ network, children }) {
  const profile = socialLinks.find(({ name }) => name === network);
  return (
    <a
      className="profile-link"
      href={profile.link}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={children ? undefined : network}
      title={children ? undefined : network}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {icons[network]}
      </svg>
      {children}
    </a>
  );
}

ProfileLink.propTypes = {
  network: PropTypes.oneOf(Object.keys(icons)).isRequired,
  children: PropTypes.node,
};
