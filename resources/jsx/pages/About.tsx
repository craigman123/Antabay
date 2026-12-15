import { Head } from '@inertiajs/react';
import { aboutDisclaimer, aboutSections } from '../../ts/aboutContent';

export default function About() {
  return (
    <main className="about-page page">
      <Head title="About" />
      <header className="about-header">
        <h1>About Antabay</h1>
        <p className="about-disclaimer">{aboutDisclaimer}</p>
      </header>

      <div className="about-grid">
        {aboutSections.map((section) => (
          <section className="about-card glass" key={section.title} aria-labelledby={`about-${section.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
            <h2 id={`about-${section.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>{section.title}</h2>
            {section.paragraphs?.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {section.bullets && (
              <ul>
                {section.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            )}
            {section.links && (
              <p className="about-links">
                {section.links.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {link.label}
                  </a>
                ))}
              </p>
            )}
          </section>
        ))}
      </div>
    </main>
  );
}
