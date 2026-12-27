// Keep the visible outcome and the summary in shared links in sync.
export const projectHighlights = {
  robotics: {
    alt: "An xArm 7 fitted with an XHAND 1 dexterous hand.",
    title: "xArm 7 & XHAND 1 — Robotic manipulation",
    lead: "The wrist stays steady as the fingers close.",
    detail: "I separated finger movement from wrist rotation in the 3D viewer. Drag the arm into position and try Grip.",
  },
  jobwin: {
    alt: "JobWin’s global job map with highlighted cities.",
    title: "JobWin — Bilingual job search",
    lead: "Every application keeps a link to the résumé you sent.",
    detail: "You can reopen it before an interview, even after switching languages.",
  },
  "star-pavilion": {
    alt: "Star Pavilion’s Vermilion Night theme with a red planet and gold orbits.",
    title: "Star Pavilion — Interactive astrology and the I Ching",
    lead: "Readers can trace an AI interpretation back to both charts.",
    detail: "My server checks that each chart reference matches the reader’s chosen topic.",
  },
  zeronet: {
    alt: "ZeroNet’s neon cityscape reflected in a rain-soaked street.",
    title: "ZeroNet — Photo and video sharing",
    lead: "The first preview image was 92% smaller in one test.",
    detail: "Using a thumbnail cut it from 598 KB to 47 KB. The full site still shows the original photo.",
  },
  portfolio: {
    alt: "An interactive robotic arm in the portfolio’s dark lab.",
    title: "3D Developer Portfolio — Live project previews",
    lead: "Live previews stay in sync with each site.",
    detail: "I built read-only views for JobWin and Star Pavilion so visitors can see both without leaving this page.",
  },
  crwn: {
    alt: "CRWN Clothing’s AFTERHOURS collection in an urban courtyard.",
    title: "CRWN Clothing — A connected storefront",
    lead: "Shoppers keep the right quantities when they sign in.",
    detail: "I used Firestore transactions so retrying an interrupted bag transfer won’t add the same items twice.",
  },
};
