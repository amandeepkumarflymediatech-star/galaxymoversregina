'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { openChristmasOfferModal } from '@/components/ChristmasOffer';
import { ChristmasLights, useChristmasSnowPreference } from '@/components/ChristmasTheme';
import type { SiteGlobalsConfig } from '@/lib/global-settings';

function slugifySubmenuId(label: string) {
  return (
    'submenu-' +
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  );
}

export default function SiteHeader({ siteGlobals }: { siteGlobals: SiteGlobalsConfig }) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openSubmenu, setOpenSubmenu] = useState<string | null>(null);
  const [dismissedSubmenu, setDismissedSubmenu] = useState<string | null>(null);

  useEffect(() => {
    setMenuOpen(false);
    setOpenSubmenu(null);
    document.body.classList.remove('nav-open');
  }, [pathname]);

  useEffect(() => {
    if (menuOpen) {
      document.body.classList.add('nav-open');
    } else {
      document.body.classList.remove('nav-open');
    }
  }, [menuOpen]);

  useEffect(() => {
    const mobileBp = window.matchMedia('(max-width: 920px)');

    const blurActiveNavControl = () => {
      const active = document.activeElement as HTMLElement | null;
      if (active && navRef.current?.contains(active)) {
        active.blur();
      }
    };

    const handleDocClick = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
        setOpenSubmenu(null);
        setDismissedSubmenu(null);
        blurActiveNavControl();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setOpenSubmenu(null);
        setDismissedSubmenu(null);
        blurActiveNavControl();
      }
    };

    const handleResize = () => {
      if (!mobileBp.matches) {
        setMenuOpen(false);
        setOpenSubmenu(null);
      }
    };

    document.addEventListener('click', handleDocClick);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);
    return () => {
      document.removeEventListener('click', handleDocClick);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const { topbar, navigation } = siteGlobals;
  const { snowEnabled, reducedMotion, toggleSnow } = useChristmasSnowPreference();

  return (
    <header className="site-header">
      <div className="xmas-ribbon" role="region" aria-label="Holiday announcement">
        <div className="site-container xmas-ribbon__inner">
          <div className="xmas-ribbon__message">
            <span className="xmas-ribbon__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93 4.93 19.07" />
              </svg>
            </span>
            <span>
              <strong>Merry Christmas &amp; New Year: 10% OFF*</strong> holiday moves — Valid until Jan 10, 2027.
            </span>
          </div>
          <div className="xmas-ribbon__actions">
            <button
              type="button"
              className="xmas-ribbon__offer-btn"
              onClick={openChristmasOfferModal}
            >
              View Offer
            </button>
            {!reducedMotion && (
              <button
                type="button"
                className="xmas-snow-toggle"
                aria-pressed={snowEnabled}
                onClick={toggleSnow}
                title={snowEnabled ? 'Turn off snowfall effect' : 'Turn on snowfall effect'}
              >
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93 4.93 19.07" />
                </svg>
                <span>{snowEnabled ? 'Snow: On' : 'Snow: Off'}</span>
              </button>
            )}
            <Link className="xmas-ribbon__cta" href="/get-a-quote/?offer=christmas-10-off">
              Claim 10% OFF &rarr;
            </Link>
          </div>
        </div>
      </div>

      <div className="topbar">
        <div className="site-container topbar__inner">
          <Link className="site-logo" href="/" aria-label="Galaxy Movers Regina home">
            <span className="site-logo__image-wrap">
              <img
                className="site-logo__image"
                src={topbar.logo.localPublicPath || topbar.logo.src}
                alt={topbar.logo.alt}
                width={288}
                height={85}
              />
              <svg className="xmas-logo-holly" viewBox="0 0 32 32" aria-hidden="true">
                <path d="M16 14c-3-6-11-6-13-1 3 2 5 5 5 9 4-2 7-4 8-8Z" fill="#15803d" stroke="#064e3b" strokeWidth="1" />
                <path d="M16 14c5-5 12-3 13 3-4 1-6 4-7 7-3-3-5-6-6-10Z" fill="#166534" stroke="#064e3b" strokeWidth="1" />
                <circle cx="16" cy="14" r="3" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.9" />
                <circle cx="12.5" cy="16.5" r="2.5" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="0.9" />
                <circle cx="19.5" cy="16.5" r="2.5" fill="#ef4444" stroke="#7f1d1d" strokeWidth="0.9" />
              </svg>
            </span>
          </Link>

          <div className="topbar__contacts">
            <a className="contact-link" href={topbar.phoneHref}>
              <svg className="contact-link__icon" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M6.6 3.2 9.1 2l2.1 5.1-2 1.5a15.7 15.7 0 0 0 6.2 6.2l1.5-2 5.1 2.1-1.2 2.5c-.5 1-1.5 1.6-2.6 1.5C10.7 18.2 5.8 13.3 4.1 5.8c-.2-1.1.5-2.1 1.5-2.6Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>{topbar.phone}</span>
            </a>

            <a className="contact-link contact-link--email" href={topbar.emailHref}>
              <svg className="contact-link__icon" viewBox="0 0 24 24" aria-hidden="true">
                <rect
                  x="3"
                  y="5"
                  width="18"
                  height="14"
                  rx="2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                />
                <path
                  d="m4 7 8 6 8-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>{topbar.email}</span>
            </a>

            <a
              className="contact-link contact-link--address"
              href={topbar.addressMapUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg className="contact-link__icon" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M19 10c0 4.5-7 10-7 10s-7-5.5-7-10a7 7 0 1 1 14 0Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                />
                <circle cx="12" cy="10" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.7" />
              </svg>
              <span>{topbar.address}</span>
            </a>
          </div>

          <div className="social-links" role="group" aria-label="Social media">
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
        </div>
      </div>

      <nav className="main-nav" data-nav ref={navRef}>
        <div className="site-container main-nav__inner">
          <button
            className="nav-toggle"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="primary-menu"
            data-menu-toggle
            onClick={() => {
              setMenuOpen((prev) => {
                if (prev) setOpenSubmenu(null);
                return !prev;
              });
            }}
          >
            <span className="nav-toggle__label">Menu</span>
            <span className="nav-toggle__icon" aria-hidden="true">
              <span></span>
              <span></span>
              <span></span>
            </span>
          </button>

          <div className={`nav-menu${menuOpen ? ' is-open' : ''}`} id="primary-menu" data-menu>
            {navigation.map((item) => {
              const handleNavLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
                setOpenSubmenu(null);
                setMenuOpen(false);
                e.currentTarget.blur();
              };

              if (!item.children || item.children.length === 0) {
                return (
                  <Link
                    key={item.href + item.label}
                    className={item.className || 'nav-link'}
                    href={item.href}
                    onClick={handleNavLinkClick}
                  >
                    {item.label}
                  </Link>
                );
              }

              const submenuId = slugifySubmenuId(item.label);
              const isOpen = openSubmenu === submenuId;
              const isDismissed = dismissedSubmenu === submenuId;

              const handleChildLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
                setOpenSubmenu(null);
                setMenuOpen(false);
                setDismissedSubmenu(submenuId);
                e.currentTarget.blur();
              };

              return (
                <div
                  key={item.label}
                  className={`nav-item nav-item--has-children${isDismissed ? ' submenu-dismissed' : ''}`}
                  onMouseLeave={(e) => {
                    if (!window.matchMedia('(max-width: 920px)').matches) {
                      if (openSubmenu === submenuId) setOpenSubmenu(null);
                      const active = document.activeElement as HTMLElement | null;
                      if (active && e.currentTarget.contains(active)) {
                        active.blur();
                      }
                    }
                  }}
                >
                  <div
                    className="nav-parent"
                    onMouseEnter={() => {
                      if (dismissedSubmenu === submenuId) {
                        setDismissedSubmenu(null);
                      }
                    }}
                  >
                    <Link
                      className={item.className || 'nav-link'}
                      href={item.href}
                      onClick={handleChildLinkClick}
                    >
                      {item.label}
                    </Link>
                    <button
                      className="submenu-toggle"
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={submenuId}
                      data-submenu-toggle
                      onClick={(e) => {
                        setDismissedSubmenu(null);
                        const nextOpen = isOpen ? null : submenuId;
                        setOpenSubmenu(nextOpen);
                        if (!nextOpen) {
                          setDismissedSubmenu(submenuId);
                          e.currentTarget.blur();
                        }
                      }}
                    >
                      <span className="sr-only">Toggle {item.label} menu</span>
                      <span aria-hidden="true"></span>
                    </button>
                  </div>
                  <div className={`submenu${isOpen ? ' is-open' : ''}`} id={submenuId} data-submenu>
                    <ul className="submenu__list">
                      {item.children.map((child) => (
                        <li key={child.href}>
                          <Link href={child.href} onClick={handleChildLinkClick}>
                            {child.href.replace(/\/+$/, '') === '/licensee' && child.label === 'Licensee'
                              ? 'Careers'
                              : child.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </nav>
      <ChristmasLights />
    </header>
  );
}
