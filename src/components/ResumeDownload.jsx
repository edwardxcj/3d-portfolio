export default function ResumeDownload() {
  return (
    <a
      className="resume-download"
      href="/Changjian-Xiong-Resume.pdf"
      download
      aria-label="Download résumé as PDF"
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="M10 2v11m-5-5 5 5 5-5M2 13v4h16v-4" />
      </svg>
      Download PDF
    </a>
  );
}
