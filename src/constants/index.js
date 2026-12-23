import { contact, github, linkedin } from "../assets/icons";
import zeroNetSignIn from "../assets/projects/zeronet-preview.svg";
import jobWinPreview from "../assets/projects/jobwin-preview.svg";
import starPavilionPreview from "../assets/projects/star-pavilion-preview.svg";
import vermilionNightPreview from "../assets/projects/vermilion-night-preview.svg";
import crownPreview from "../assets/projects/crown-preview.svg";
import portfolioPreview from "../assets/projects/portfolio-preview.svg";

export const skills = [
  {
    name: "Web development",
    technologies: "TypeScript, JavaScript, React, Node.js, Java, Spring Boot",
  },
  {
    name: "Data and machine learning",
    technologies: "Python, PyTorch, SQL, MySQL, PostgreSQL, MongoDB",
  },
  {
    name: "Robotics",
    technologies: "xArm and XHAND Python SDKs, Ubuntu, hardware integration",
  },
];

export const experiences = [
  {
    title: "Teaching Assistant",
    organisation: "Macquarie University",
    date: "February 2026 – Present",
    colour: "#bfdbfe",
    points: [
      "Guide undergraduate and postgraduate students through Python analysis, visualisation and model evaluation in Data Science (COMP2200 / COMP6200).",
      "Facilitated postgraduate workshops on extracting, transforming and analysing unstructured data in Mining Unstructured Data (COMP8230).",
    ],
  },
  {
    title: "Web Developer",
    organisation: "Deluxe Fashion International Pty Ltd",
    date: "May 2024 – September 2025",
    colour: "#c4b5fd",
    points: [
      "Built and maintained two clothing e-commerce websites using WordPress, WooCommerce, HTML and CSS.",
      "Managed site updates and day-to-day administration for both storefronts.",
    ],
  },
  {
    title: "Software Engineer",
    organisation: "WeCredo Information Service Company",
    date: "January 2022 – December 2022",
    colour: "#a7f3d0",
    points: [
      "Developed API portals and maintained Java and Spring applications that supported government credit information services.",
      "Maintained MySQL databases and documented application changes for the development team.",
    ],
  },
  {
    title: "Web Developer Intern",
    organisation: "Alegre Pty Ltd",
    date: "March 2018 – June 2018",
    colour: "#fed7aa",
    points: [
      "Helped develop and maintain an internal warehouse management application using ASP.NET and Visual Studio.",
      "Worked with the Oracle database that supported the application.",
    ],
  },
];

export const education = [
  {
    institution: "University of Sydney",
    degree: "Master of Information Technology",
    focus: "Data Management and Analytics",
    date: "2020–2022",
  },
  {
    institution: "University of South Australia",
    degree: "Bachelor of Information Technology",
    focus: "Software Development",
    date: "2014–2017",
  },
];

export const socialLinks = [
  {
    name: "Contact",
    iconUrl: contact,
    link: "/contact",
  },
  {
    name: "GitHub",
    iconUrl: github,
    link: "https://github.com/edwardxcj",
  },
  {
    name: "LinkedIn",
    iconUrl: linkedin,
    link: "https://www.linkedin.com/in/changjian-xiong/",
  },
];

const portfolioRepo = "https://github.com/edwardxcj/3d-portfolio";
const crownSite = "https://crownclothings.com/";

export const projects = [
  {
    id: "robotics",
    name: "Robotic Arm and Dexterous Hand Manipulation",
    status: "Ongoing research",
    description:
      "At Macquarie University’s Embodied AI and Systems Lab, I paired an xArm 7 with an XHAND 1 to study how the arm and fingers move together.",
    contribution:
      "Drag the arm to position the hand, then switch between an open palm, a pinch and a full grip.",
    technologies: ["Python", "xArm 7", "XHAND 1", "Teleoperation"],
    milestones: [
      {
        label: "Arm and hand integration",
        description:
          "I connected the arm and hand through their Python SDKs and tested coordinated movements on the hardware.",
      },
      {
        label: "Teleoperation",
        description:
          "I’m exploring how to control the system remotely and record human demonstrations for future experiments.",
      },
    ],
    repository: `${portfolioRepo}/tree/main/src/robotics`,
  },
  {
    id: "jobwin",
    name: "JobWin",
    status: "Bilingual career platform",
    description:
      "JobWin brings job search, résumé writing and interview practice together in English and Chinese.",
    contribution:
      "I built an interactive job map and tools to match résumés to openings, track applications and practice interview answers.",
    technologies: ["JavaScript", "Python", "Netlify Functions", "Netlify Blobs"],
    repository: "https://github.com/edwardxcj/JobWinGlobal",
    // JobWin blocks embedding. Link its screenshot directly.
    preview: {
      siteUrl: "https://www.jobwinglobal.com/",
      source: jobWinPreview,
      alt: "JobWin’s world map links to jobs by city, with interview practice for global and Chinese companies below.",
      width: 1512,
      height: 861,
    },
  },
  {
    id: "star-pavilion",
    name: "Star Pavilion",
    status: "Astrology & I Ching",
    description:
      "Spin a 3D orrery, cast an I Ching hexagram or compare Chinese BaZi and Western birth charts in English or Chinese.",
    contribution:
      "I built the orrery in Three.js and linked each AI reading to the chart details behind it, so readers can check the interpretation.",
    technologies: ["JavaScript", "Three.js", "WebLLM", "Netlify Functions"],
    repository: "https://github.com/edwardxcj/guanxingge-ai",
    // The site disallows framing, so open it from the screenshot.
    preview: {
      siteUrl: "https://guanxingge-ai.netlify.app/",
      source: starPavilionPreview,
      alt: "Star Pavilion’s brass orrery surrounding a black globe marked with constellations",
      width: 1440,
      height: 810,
    },
    listingPreview: {
      siteUrl: "https://guanxingge-ai.netlify.app/?edition=lacquer#home",
      source: vermilionNightPreview,
      alt: "Star Pavilion’s Vermilion Night theme with a red sphere encircled by gold brushstrokes",
      width: 1440,
      height: 810,
    },
  },
  {
    id: "zeronet",
    name: "ZeroNet",
    status: "Photo and video sharing",
    description:
      "A ZeroNet post can hold six photos or a minute of video. Creators can reorder photos and save drafts on their device.",
    contribution:
      "I used TanStack Query to paginate the feed and keep readers in place when they return from a post.",
    technologies: ["React", "TypeScript", "Appwrite", "TanStack Query"],
    repository: "https://github.com/edwardxcj/zeronet",
    preview: {
      url: "https://zeronet.vercel.app/sign-in",
      siteUrl: "https://zeronet.vercel.app/",
      source: zeroNetSignIn,
      alt: "ZeroNet’s sign-in form against a rain-soaked neon street",
      width: 1280,
      height: 720,
    },
  },
  {
    id: "portfolio",
    name: "3D Developer Portfolio",
    status: "Interactive 3D portfolio",
    description:
      "I turned my robotics work into an interactive homepage. Move the pointer to guide the arm, drag a joint to reposition it or hold to grip.",
    contribution:
      "The controls let you adjust all seven arm joints and each finger independently. The About page adds a globe you can spin and reset to Sydney.",
    technologies: ["React", "Three.js", "React Three Fiber", "EmailJS"],
    repository: portfolioRepo,
    preview: {
      url: "/",
      siteUrl: "/",
      source: portfolioPreview,
      alt: "The portfolio homepage with an interactive xArm 7 and XHAND 1",
      width: 1512,
      height: 861,
      waitForScene: true,
    },
  },
  {
    id: "crwn",
    name: "CRWN Clothing",
    status: "E-commerce storefront",
    description:
      "I built a storefront where shoppers can share a filtered collection and continue shopping on another device after signing in.",
    contribution:
      "The AFTERHOURS design pairs monochrome photography with acid-green accents. A simulated checkout lets visitors explore orders and returns.",
    technologies: ["React", "Firebase Auth", "Firestore", "Sass"],
    repository: "https://github.com/edwardxcj/CRWN-CLOTHING",
    preview: {
      url: crownSite,
      siteUrl: crownSite,
      source: crownPreview,
      alt: "CRWN Clothing’s black-and-white AFTERHOURS campaign with an acid-green shopping link",
      width: 1280,
      height: 720,
    },
  },
];
