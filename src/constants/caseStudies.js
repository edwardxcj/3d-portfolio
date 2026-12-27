export const caseStudies = {
  robotics: {
    title: "Keeping the wrist steady during a grasp",
    challenge:
      "Once the arm positions the hand, closing the fingers should leave the palm in place. In an early version of the 3D viewer, the grip control also turned the wrist.",
    approach:
      "I tested coordinated movements on the physical arm and hand using their Python SDKs. In the viewer, I separated finger motion from wrist rotation.",
    outcome:
      "The model now opens and closes its hand without shifting the palm. My research into teleoperation and recording human demonstrations is ongoing.",
  },
  jobwin: {
    title: "Which résumé did I send?",
    challenge:
      "When candidates tailor a résumé for each role, similar filenames can make it hard to find the right version weeks later.",
    approach:
      "I linked each application to a saved résumé using its ID and title. The tracker stores that link alongside the employer, application date, status and notes.",
    outcome:
      "Candidates can open the linked résumé directly from a role and review it before an interview, even after switching between English and Chinese.",
  },
  "star-pavilion": {
    title: "Tracing a reading across two charts",
    challenge:
      "BaZi and Western astrology use different terms and symbols. When a reading draws on both traditions, it can be hard to tell where an interpretation comes from.",
    approach:
      "I paired details from the two charts by topic and added a server check that validates references in AI reports against the selected topic.",
    outcome:
      "Readers can expand “View evidence” to inspect the details from both charts and ask a follow-up question about a specific reference.",
  },
  zeronet: {
    title: "A lighter live feed for the portfolio",
    challenge:
      "The embedded homepage was downloading full-size photos to display them in a small frame. A single image could slow down the whole preview.",
    approach:
      "I cached a small public feed and requested 640-pixel thumbnails for post images in the embedded view. The full site still loads the original photos.",
    outcome:
      "In one test, the first photo dropped from 598 KB to 47 KB, a 92% reduction. Visitors can still open the live homepage from the preview.",
  },
  portfolio: {
    title: "Showing live work across different domains",
    challenge:
      "I wanted visitors to see the latest versions of JobWin and Star Pavilion while keeping control over where each site could be embedded.",
    approach:
      "I built a read-only view on each site and limited embedding to my portfolio domains. The portfolio checks the sending window, origin and project ID before revealing each preview.",
    outcome:
      "Each preview updates with its own site. Visitors can pause it or open the full experience in a new tab.",
  },
  crwn: {
    title: "Keeping the shopping bag intact at sign-in",
    challenge:
      "A shopper might already have items saved to their account when they sign in. If the connection drops halfway through merging the guest bag, a retry could double the quantities.",
    approach:
      "I gave each transfer a unique ID and used a Firestore transaction to record it alongside the updated bag. A retry checks for that ID before adding any items.",
    outcome:
      "Shoppers can retry an interrupted transfer without counting the same items twice. Different sizes of the same garment stay separate.",
  },
};
