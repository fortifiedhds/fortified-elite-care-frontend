import terms from "./website-terms.json";
import privacy from "./privacy-notice.json";
export function LegalDocument({ kind }: { kind: "terms" | "privacy" }) {
  const document = kind === "terms" ? terms : privacy;
  return (
    <div className="legal-layout">
      <nav className="legal-contents" aria-label={`${document.title} contents`}>
        <details open>
          <summary>On this page</summary>
          <ol>
            {document.sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`}>
                  {section.heading.replace(/^\d+\.\s*/, "")}
                </a>
              </li>
            ))}
          </ol>
        </details>
      </nav>
      <article className="legal-prose" aria-label={document.title}>
        <p className="legal-organisation">{document.organisation}</p>
        <p className="muted">{document.subtitle}</p>
        {document.sections.map((section) => (
          <section id={section.id} key={section.id}>
            <h2>{section.heading}</h2>
            {section.paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </section>
        ))}
      </article>
    </div>
  );
}
