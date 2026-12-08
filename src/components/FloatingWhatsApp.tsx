import type { SiteGlobalsConfig } from '@/lib/global-settings';

export default function FloatingWhatsApp({
  floatingWhatsapp,
}: {
  floatingWhatsapp: SiteGlobalsConfig['floatingWhatsapp'];
}) {
  if (!floatingWhatsapp?.href) return null;

  return (
    <div className="floating-whatsapp-container">
      <a
        href={floatingWhatsapp.href}
        className="floating-whatsapp-btn"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with Galaxy Movers on WhatsApp"
        title={floatingWhatsapp.title || 'Chat on WhatsApp'}
      >
        <span className="floating-whatsapp-pulse"></span>
        <svg viewBox="0 0 32 32" className="floating-whatsapp-icon" aria-hidden="true">
          <path
            fill="currentColor"
            d="M16 .5C7.4.5.5 7.4.5 16c0 2.8.7 5.4 2.1 7.7L.6 31.4l7.9-2c2.2 1.2 4.8 1.9 7.5 1.9 8.6 0 15.5-6.9 15.5-15.5S24.6.5 16 .5zm0 28.3c-2.4 0-4.7-.6-6.7-1.8l-.5-.3-4.7 1.2 1.3-4.6-.3-.5c-1.3-2.1-2-4.5-2-7 0-7.2 5.9-13.1 13.1-13.1 7.2 0 13.1 5.9 13.1 13.1-.1 7.2-6 13-13.3 13zm7.2-9.8c-.4-.2-2.3-1.1-2.7-1.3-.4-.2-.6-.2-.9.2-.3.4-1 1.3-1.2 1.5-.2.2-.5.3-.9.1-.4-.2-1.8-.7-3.4-2.1-1.3-1.1-2.1-2.5-2.4-3-.3-.4 0-.7.2-.9.2-.2.4-.5.6-.7.2-.2.3-.4.4-.7.1-.2.1-.5 0-.7-.1-.2-.9-2.2-1.3-3-.3-.8-.7-.7-1-.7h-.8c-.3 0-.8.1-1.2.6-.4.5-1.6 1.6-1.6 3.8s1.7 4.4 1.9 4.7c.2.3 3.3 5 8 7.1 1.1.5 2 .8 2.7 1 1.1.4 2.2.3 3 .2 1-.1 2.3-1 2.7-1.9.3-.9.3-1.7.2-1.9-.1-.3-.4-.4-.8-.6z"
          />
        </svg>
        <span className="floating-whatsapp-tooltip">Chat with us</span>
      </a>
    </div>
  );
}
