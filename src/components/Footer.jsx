import { config } from "../data/config";

export default function Footer() {
  const links = [...config.links];
  if (config.email) links.push({ label: config.email, href: `mailto:${config.email}` });

  return (
    <footer id="contacts" className="footer" data-theme="dark">
      <div className="section-container">
        <span className="eyebrow">Контакты</span>

        <ul className="footer__links">
          {links.map((l) => (
            <li key={l.label}>
              <a href={l.href} target={l.href.startsWith("mailto:") ? undefined : "_blank"} rel="noreferrer">
                <span>{l.label}</span>
                <span className="footer__arrow" aria-hidden="true">↗</span>
              </a>
            </li>
          ))}
        </ul>

        <div className="footer__meta">
          <span>{config.year}</span>
          <span>{config.country}</span>
        </div>
      </div>
    </footer>
  );
}
