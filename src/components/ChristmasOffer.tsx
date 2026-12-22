'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

const OFFER_SEEN_KEY = 'gm_xmas_offer_seen_v1';
const OPEN_OFFER_EVENT = 'gm-open-christmas-offer';

export function openChristmasOfferModal() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_OFFER_EVENT));
  }
}

export function ChristmasOfferModal() {
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const openModal = () => {
    setIsOpen(true);
    try {
      window.sessionStorage.setItem(OFFER_SEEN_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const closeModal = () => {
    setIsOpen(false);
    try {
      window.sessionStorage.setItem(OFFER_SEEN_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    const onOpenEvent = () => openModal();
    window.addEventListener(OPEN_OFFER_EVENT, onOpenEvent);
    return () => window.removeEventListener(OPEN_OFFER_EVENT, onOpenEvent);
  }, []);

  useEffect(() => {
    if (pathname?.startsWith('/admin') || pathname?.startsWith('/get-a-quote')) {
      return;
    }
    try {
      if (window.sessionStorage.getItem(OFFER_SEEN_KEY) === '1') {
        return;
      }
    } catch {
      // ignore storage errors
    }

    const timer = window.setTimeout(() => {
      openModal();
    }, 950);

    return () => window.clearTimeout(timer);
  }, [pathname]);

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

  return (
    <>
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
              <img
                src="/assets/images/promotions/christmas-new-year-offer-2026.jpg"
                alt="Celebrate Christmas & New Year with 10% OFF at Galaxy Movers Regina Ltd. Offer valid until 10th January 2027."
              />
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
                src="/assets/images/promotions/christmas-new-year-offer-2026.jpg"
                alt="Celebrate Christmas & New Year with 10% OFF at Galaxy Movers Regina Ltd. Offer valid until 10th January 2027."
                loading="lazy"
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
