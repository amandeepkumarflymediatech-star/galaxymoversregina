'use client';

import Link from 'next/link';
import type { SiteGlobalsConfig } from '@/lib/global-settings';

function scrollPageToTop(href: string) {
  if (typeof window === 'undefined' || href.includes('#')) return;
  window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
}

export default function SiteFooter({ siteGlobals }: { siteGlobals: SiteGlobalsConfig }) {
  const { topbar, footer } = siteGlobals;
  const brandCol = footer.columns[0];
  const hasPrivacyLink = footer.columns.some((col) =>
    col.links?.some((l) => l.href.replace(/\/+$/, '') === '/privacy-policy')
  );
  const linkCols = footer.columns
    .filter((c) => c.title && c.className !== 'footer-column footer-contact')
    .map((col, idx) => {
      if (idx === 0 && !hasPrivacyLink) {
        return {
          ...col,
          links: [...col.links, { label: 'Privacy Policy', href: '/privacy-policy/' }],
        };
      }
      return col;
    });

  return (
    <footer className="site-footer">
      <div className="site-container footer-grid">
        <section className="footer-column footer-brand">
          <Link
            className="site-logo site-logo--footer"
            href="/"
            aria-label="Galaxy Movers Regina home"
            onClick={() => scrollPageToTop('/')}
            style={{
              display: 'inline-block',
              background: 'transparent',
              padding: 0,
              border: 'none',
              boxShadow: 'none',
            }}
          >
            <span
              className="site-logo__image-wrap"
              style={{
                display: 'block',
                width: '200px',
                minHeight: 'auto',
                background: 'transparent',
                padding: 0,
                borderRadius: 0,
                boxShadow: 'none',
              }}
            >
              <img
                className="site-logo__image"
                src={topbar.logo.localPublicPath || topbar.logo.src}
                alt="Galaxy Movers Regina"
                width={200}
                height={59}
                style={{
                  width: '200px',
                  maxWidth: '100%',
                  height: 'auto',
                  display: 'block',
                  background: 'transparent',
                }}
              />
            </span>
          </Link>
          <p>{brandCol?.description || 'Reliable moving services in Regina and surrounding areas.'}</p>
          <div className="footer-holiday-badge">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
              <path d="M12 2.5 16.5 9h-2.4l3.4 5h-2.6l3.6 5.5H5.5L9.1 14H6.5l3.4-5H7.5L12 2.5Z" fill="#22c55e" stroke="#fde68a" strokeWidth="1.2" strokeLinejoin="round" />
              <rect x="10.8" y="19.5" width="2.4" height="2.5" fill="#d97706" />
            </svg>
            <span>Merry Christmas &amp; Happy Holidays from Regina&apos;s Moving Team</span>
          </div>
          <div className="social-links social-links--footer" role="group" aria-label="Social media" style={{ marginTop: '18px' }}>
            <a
              href="https://www.facebook.com/galaxymoversregina/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M14 8h2V4.5c-.4-.1-1.6-.2-3-.2-3 0-5 1.8-5 5.1V12H5v3.8h3V24h3.8v-8.2H15l.5-3.8h-3.7V9.7c0-1.1.3-1.7 2.2-1.7Z"
                  fill="currentColor"
                />
              </svg>
            </a>
            <a
              href="https://www.instagram.com/galaxy_movers_regina/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect
                  x="3.2"
                  y="3.2"
                  width="17.6"
                  height="17.6"
                  rx="5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />
                <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <circle cx="17.6" cy="6.5" r="1.1" fill="currentColor" />
              </svg>
            </a>
            <a
              href="https://www.youtube.com/@GALAXYMOVERSREGINA"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="YouTube"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M21 8.1a2.6 2.6 0 0 0-1.8-1.9C17.6 5.8 12 5.8 12 5.8s-5.6 0-7.2.4A2.6 2.6 0 0 0 3 8.1a27 27 0 0 0-.4 3.9 27 27 0 0 0 .4 3.9 2.6 2.6 0 0 0 1.8 1.9c1.6.4 7.2.4 7.2.4s5.6 0 7.2-.4a2.6 2.6 0 0 0 1.8-1.9 27 27 0 0 0 .4-3.9 27 27 0 0 0-.4-3.9Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                />
                <path d="m10 9.5 5 2.5-5 2.5v-5Z" fill="currentColor" />
              </svg>
            </a>
          </div>
        </section>

        {linkCols.map((col) => (
          <section key={col.title} className={col.className || 'footer-column'}>
            <h2>{col.title}</h2>
            <ul className="footer-links">
              {col.links.map((l) => (
                <li key={l.href + l.label}>
                  <Link href={l.href} onClick={() => scrollPageToTop(l.href)}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section className="footer-column footer-contact">
          <h2>Contact</h2>
          <ul className="footer-contact__list">
            <li>
              <a href={topbar.phoneHref}>
                <span className="contact-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path
                      d="M6.6 2.9 9.2 2.3c.6-.1 1.2.2 1.4.8l1.2 3.1c.2.5.1 1.1-.3 1.5L10 9.2c1 2.1 2.7 3.8 4.8 4.8l1.5-1.5c.4-.4 1-.5 1.5-.3l3.1 1.2c.6.2.9.8.8 1.4l-.6 2.6c-.1.6-.7 1-1.3 1C11.1 18.4 5.6 12.9 5.6 6.2c0-.6.4-1.2 1-1.3Z"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <span>{topbar.phone}</span>
              </a>
            </li>
            <li>
              <a href={topbar.emailHref}>
                <span className="contact-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.7" />
                    <path
                      d="m4 7 8 6 8-6"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <span className="contact-email">{topbar.email}</span>
              </a>
            </li>
            <li>
              <a href={topbar.addressMapUrl} target="_blank" rel="noopener noreferrer">
                <span className="contact-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path
                      d="M20 10.2c0 5.1-8 10.8-8 10.8S4 15.3 4 10.2a8 8 0 1 1 16 0Z"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinejoin="round"
                    />
                    <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.7" />
                  </svg>
                </span>
                <span>{topbar.address}</span>
              </a>
            </li>
          </ul>
        </section>
      </div>

      <div className="footer-bottom">
        <div className="site-container footer-bottom__inner">
          <p>{footer.copyright}</p>
          <p className="footer-bottom__credit">
            Designed &amp; Marketed by{' '}
            <a
              href="https://flymediatech.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="footer-bottom__brand-link"
            >
              Flymedia Technology
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
