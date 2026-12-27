import { projectHighlights } from "./constants/projectHighlights.js";

const origin = "https://changjianxiong.com";

export const pages = {
  "/": {
    title: "Changjian Xiong | Software Developer & Teaching Assistant",
    description:
      "Explore Changjian Xiong’s web applications, interactive 3D projects and work teaching data science at Macquarie University in Sydney.",
  },
  "/about": {
    title: "About Changjian Xiong | Software Development & Teaching",
    description:
      "Meet Changjian Xiong, a Sydney-based software developer and teaching assistant. Read about his work in e-commerce, data science and robotics.",
  },
  "/projects": {
    title: "Projects & Research | Changjian Xiong",
    description:
      "Try live demos and read technical case studies on JobWin, ZeroNet, interactive 3D experiences and robotics research at Macquarie University.",
  },
  "/resume": {
    title: "Résumé | Changjian Xiong",
    description:
      "Read or download Changjian Xiong’s résumé, covering software development, university teaching, technical skills and education.",
  },
  "/contact": {
    title: "Contact Changjian Xiong | Sydney, Australia",
    description:
      "Get in touch with Changjian Xiong about software development, teaching or research. Send a message or connect on LinkedIn.",
  },
  "/island": {
    title: "Original Island | Changjian Xiong",
    description: "Explore the original interactive island from Changjian Xiong’s 3D portfolio.",
    hidden: true,
  },
};

for (const [id, project] of Object.entries(projectHighlights)) {
  pages["/projects/" + id] = {
    title: project.title + " | Changjian Xiong",
    description: project.lead + " " + project.detail,
    image: "/share/" + id + ".jpg",
    alt: project.alt,
  };
}

export function metadata(pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  const {
    title, description, hidden,
    image = "/portfolio-social.jpg",
    alt = "Changjian Xiong’s software portfolio with an interactive robotic arm",
  } = pages[path] || pages["/"];
  const canonical = origin + (pages[path] ? path : "/");
  return {
    title,
    canonical,
    tags: {
      description,
      robots: hidden ? "noindex, follow" : "index, follow, max-image-preview:large",
      "og:title": title,
      "og:description": description,
      "og:url": canonical,
      "og:image": origin + image,
      "og:image:alt": alt,
      "twitter:image": origin + image,
      "twitter:image:alt": alt,
      "twitter:title": title,
      "twitter:description": description,
    },
  };
}

export function updateMetadata(pathname, doc = document) {
  const { title, canonical, tags } = metadata(pathname);
  doc.title = title;
  doc.head.querySelector('link[rel="canonical"]').href = canonical;
  for (const [key, value] of Object.entries(tags)) {
    const attr = key.startsWith("og:") ? "property" : "name";
    doc.head.querySelector(`meta[${attr}="${key}"]`).content = value;
  }
}
