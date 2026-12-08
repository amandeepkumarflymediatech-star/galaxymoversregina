import Link from 'next/link';

export default function NotFound() {
  return (
    <>
      <link rel="stylesheet" href="/assets/css/style.css?v=2.5" precedence="default" />
      <link rel="stylesheet" href="/assets/css/header.css?v=2.5" precedence="default" />
      <link rel="stylesheet" href="/assets/css/footer.css?v=2.5" precedence="default" />
      <link rel="stylesheet" href="/assets/css/responsive.css?v=2.5" precedence="default" />
      <main
        style={{
          minHeight: '60vh',
          display: 'grid',
          placeItems: 'center',
          padding: '4rem 1.5rem',
          textAlign: 'center',
        }}
      >
        <div style={{ maxWidth: '540px' }}>
          <p
            style={{
              fontSize: '0.85rem',
              fontWeight: 700,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: '#c93632',
              marginBottom: '0.75rem',
            }}
          >
            404 — Page Not Found
          </p>
          <h1
            style={{
              fontFamily: '"Cormorant Garamond", serif',
              fontSize: 'clamp(2.2rem, 5vw, 3.2rem)',
              marginBottom: '1rem',
            }}
          >
            We couldn&apos;t find that page.
          </h1>
          <p style={{ color: '#655f59', marginBottom: '2rem', lineHeight: 1.6 }}>
            The page you requested may have moved or is no longer available. Explore our moving
            services or request a free quote below.
          </p>
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link
              href="/"
              style={{
                background: '#c93632',
                color: '#fff',
                padding: '0.85rem 1.5rem',
                borderRadius: '8px',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              Back to Home
            </Link>
            <Link
              href="/get-a-quote/"
              style={{
                border: '1px solid #d4ccc3',
                color: '#1b1816',
                padding: '0.85rem 1.5rem',
                borderRadius: '8px',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              Get a Free Quote
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}
