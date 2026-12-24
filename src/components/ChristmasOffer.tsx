'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

const OFFER_DISMISSED_KEY = 'gm_xmas_bar_dismissed_v1';
const OPEN_OFFER_EVENT = 'gm-open-christmas-offer';
// Offer valid until end of January 10, 2027 (CST = UTC-6)
const OFFER_EXPIRES_AT_MS = Date.parse('2027-01-11T06:00:00.000Z');
const PROMO_WEBP = '/assets/images/promotions/christmas-new-year-offer-2026.webp';

export function isHolidayOfferActive(): boolean {
  return Date.now() <= OFFER_EXPIRES_AT_MS;
}

export function openChristmasOfferModal() {
  if (typeof window !== 'undefined' && isHolidayOfferActive()) {
    window.dispatchEvent(new CustomEvent(OPEN_OFFER_EVENT));
  }
}

export function ChristmasOfferModal() {
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [barDismissed, setBarDismissed] = useState(false);
  const offerActive = isHolidayOfferActive();

  const openModal = () => {
    setIsOpen(true);
  };

  const closeModal = () => {
    setIsOpen(false);
  };

  const dismissBar = () => {
    setBarDismissed(true);
    try {
      window.sessionStorage.setItem(OFFER_DISMISSED_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(OFFER_DISMISSED_KEY) === '1') {
        setBarDismissed(true);
      }
    } catch {
      // ignore storage errors
    }
    const onOpenEvent = () => openModal();
    window.addEventListener(OPEN_OFFER_EVENT, onOpenEvent);
    return () => window.removeEventListener(OPEN_OFFER_EVENT, onOpenEvent);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        try {
          dialog.showModal();
        } catch {
          dialog.setAttribute('open', '');
        }
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  if (!offerActive || pathname?.startsWith('/admin')) {
    return null;
  }

  return (
    <>
      {!barDismissed && (
        <div className="xmas-slim-bar" role="region" aria-label="Holiday moving discount">
          <div className="site-container xmas-slim-bar__inner">
            <p className="xmas-slim-bar__text">
              <span className="xmas-slim-bar__badge">10% OFF*</span>
              <span>
                Holiday Moving Offer: Moving, Packing &amp; Storage until <strong>Jan 10, 2027</strong>
              </span>
            </p>
            <div className="xmas-slim-bar__actions">
              <button
                type="button"
                className="xmas-slim-bar__link-btn"
                onClick={openModal}
              >
                View Flyer
              </button>
              <Link
                href="/get-a-quote/?offer=christmas-10-off"
                className="xmas-slim-bar__cta"
              >
                Claim 10% OFF &rarr;
              </Link>
              <button
                type="button"
                className="xmas-slim-bar__close"
                onClick={dismissBar}
                aria-label="Dismiss holiday offer bar"
              >
                ×
              </button>
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        className="xmas-offer-fab"
        onClick={openModal}
        aria-label="View Christmas & New Year 10% OFF offer"
      >
        <span className="xmas-offer-fab__badge">10% OFF*</span>
        <span className="xmas-offer-fab__label">Holiday Offer</span>
      </button>

      <dialog
        ref={dialogRef}
        className="xmas-offer-dialog"
        aria-labelledby="xmas-offer-dialog-title"
        onCancel={(e) => {
          e.preventDefault();
          closeModal();
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) {
            closeModal();
          }
        }}
      >
        <div className="xmas-offer-dialog__card">
          <button
            type="button"
            className="xmas-offer-dialog__close"
            onClick={closeModal}
            aria-label="Close holiday offer"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>

          <div className="xmas-offer-dialog__grid">
            <div className="xmas-offer-dialog__media">
              {isOpen && (
                <img
                  src={PROMO_WEBP}
                  alt="Celebrate Christmas & New Year with 10% OFF at Galaxy Movers Regina Ltd. Offer valid until 10th January 2027."
                  loading="lazy"
                  width={720}
                  height={900}
                />
              )}
            </div>

            <div className="xmas-offer-dialog__body">
              <span className="xmas-offer-pill">Christmas &amp; New Year Special</span>
              <h2 id="xmas-offer-dialog-title">
                Celebrate Christmas &amp; New Year with <span>10% OFF!*</span>
              </h2>
              <p className="xmas-offer-dialog__sub">
                Make Your Holiday Move More Affordable. Reliable local and long-distance moving, packing, and storage across Regina &amp; Saskatchewan.
              </p>

              <ul className="xmas-offer-list">
                <li>
                  <span className="xmas-offer-list__dot" aria-hidden="true">✓</span>
                  <span><strong>10% OFF*</strong> residential, commercial &amp; long-distance moves</span>
                </li>
                <li>
                  <span className="xmas-offer-list__dot" aria-hidden="true">✓</span>
                  <span>Moving, professional packing &amp; secure storage included</span>
                </li>
                <li>
                  <span className="xmas-offer-list__dot" aria-hidden="true">✓</span>
                  <span>Offer valid until <strong>10th January 2027</strong></span>
                </li>
              </ul>

              <div className="xmas-offer-dialog__actions">
                <Link
                  href="/get-a-quote/?offer=christmas-10-off"
                  className="xmas-offer-btn xmas-offer-btn--primary"
                  onClick={closeModal}
                >
                  Book Your Move Today &rarr;
                </Link>
                <a
                  href="tel:3064500708"
                  className="xmas-offer-btn xmas-offer-btn--secondary"
                >
                  Call Now (306) 450 0708
                </a>
              </div>

              <p className="xmas-offer-dialog__terms">
                *Valid on bookings confirmed until 10th January 2027. Terms &amp; conditions apply.
              </p>
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}

export function ChristmasOfferSection() {
  if (!isHolidayOfferActive()) return null;

  return (
    <section className="xmas-offer-section" id="holiday-offer" aria-labelledby="holiday-offer-heading">
      <div className="site-container">
        <div className="xmas-offer-showcase">
          <div className="xmas-offer-showcase__media">
            <button
              type="button"
              className="xmas-offer-showcase__poster-btn"
              onClick={openChristmasOfferModal}
              aria-label="Enlarge Christmas & New Year 10% OFF flyer"
            >
              <img
                src={PROMO_WEBP}
                alt="Celebrate Christmas & New Year with 10% OFF at Galaxy Movers Regina Ltd. Offer valid until 10th January 2027."
                loading="lazy"
                width={720}
                height={900}
              />
            </button>
          </div>

          <div className="xmas-offer-showcase__content">
            <span className="xmas-offer-pill">Limited-Time Holiday Offer</span>
            <h2 id="holiday-offer-heading">
              Celebrate Christmas &amp; New Year with <span>10% OFF!*</span>
            </h2>
            <p className="xmas-offer-showcase__lead">
              Make Your Holiday Move More Affordable with Regina&apos;s trusted moving, packing, and storage specialists. Book early to lock in your seasonal savings.
            </p>

            <div className="xmas-offer-meta">
              <div className="xmas-offer-meta__item">
                <small>Discount</small>
                <strong>10% OFF* Your Move</strong>
              </div>
              <div className="xmas-offer-meta__item">
                <small>Services</small>
                <strong>Moving • Packing • Storage</strong>
              </div>
              <div className="xmas-offer-meta__item">
                <small>Valid Until</small>
                <strong>10th January 2027</strong>
              </div>
            </div>

            <div className="xmas-offer-showcase__actions">
              <Link
                href="/get-a-quote/?offer=christmas-10-off"
                className="button button--primary button--glow"
              >
                <span>Book Your Move Today</span>
                <span aria-hidden="true">↗</span>
              </Link>
              <a className="xmas-offer-call-link" href="tel:3064500708">
                <span>Call Now:</span>
                <strong>(306) 450 0708</strong>
              </a>
            </div>

            <p className="xmas-offer-showcase__terms">
              *Offer valid until 10th January 2027 on local and long-distance moving bookings.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
