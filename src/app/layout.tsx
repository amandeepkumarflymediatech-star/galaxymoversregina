import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Script from 'next/script';
import GlobalBodyScripts from '@/components/GlobalBodyScripts';
import GlobalScriptsHead from '@/components/GlobalScriptsHead';
import SiteChrome from '@/components/SiteChrome';
import { getHeadJsonLdForPath } from '@/lib/faqs-store';
import { getGlobalScripts } from '@/lib/global-scripts';
import { getSiteGlobalsAsync } from '@/lib/global-settings';
import './globals.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  metadataBase: new URL('https://galaxymoversregina.ca'),
  title: {
    default: 'Movers in Regina, SK | Galaxy Movers Regina',
    template: '%s',
  },
  description:
    'Are you looking for the best moving company in Regina? Galaxy Movers offers professional packers & movers services, including house or office moving with care.',
  icons: {
    icon: '/assets/images/common/galaxy-movers-regina-logo.png',
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const gaId = process.env.NEXT_PUBLIC_GA_ID || 'G-4EYNH2W5T4';
  const envTsKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const tsSiteKey =
    envTsKey === 'disabled' || envTsKey === 'none'
      ? ''
      : envTsKey || '0x4AAAAAAGhDFeKEsUoPWhNj';
  const reqHeaders = await headers();
  const currentPathname = reqHeaders.get('x-current-pathname') || '';
  const isAdminRoute = currentPathname.startsWith('/admin');
  const [globalScripts, siteGlobals, headJsonLd] = await Promise.all([
    getGlobalScripts(),
    getSiteGlobalsAsync(),
    currentPathname ? getHeadJsonLdForPath(currentPathname) : Promise.resolve([]),
  ]);

  return (
    <html lang="en" className={isAdminRoute ? undefined : 'christmas-theme'}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          id="galaxy-google-fonts"
          rel="stylesheet"
          media="print"
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,400&family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@500;600;700&display=swap"
        />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "var gf=document.getElementById('galaxy-google-fonts');if(gf){if(gf.sheet){gf.media='all';}else{gf.addEventListener('load',function(){gf.media='all';});}}",
          }}
        />
        <noscript>
          <link
            rel="stylesheet"
            href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,400&family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@500;600;700&display=swap"
          />
        </noscript>
        {headJsonLd.map((schema, idx) => (
          <script
            key={`head-jsonld-${idx}`}
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(schema).replace(/</g, '\\u003c'),
            }}
          />
        ))}
        {tsSiteKey && (
          <script
            dangerouslySetInnerHTML={{
              __html:
                'window.galaxyOnTurnstileLoad=window.galaxyOnTurnstileLoad||function(){window.__galaxyTsLoaded=true;};',
            }}
          />
        )}
        <GlobalScriptsHead html={globalScripts.headScripts} />
      </head>
      <body>
        <GlobalBodyScripts id="global-body-top-scripts" html={globalScripts.bodyTopScripts} />
        <SiteChrome siteGlobals={siteGlobals}>{children}</SiteChrome>
        <GlobalBodyScripts id="global-footer-scripts" html={globalScripts.footerScripts} />

        {gaId && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
              strategy="afterInteractive"
            />
            <Script id="google-analytics" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${gaId}');`}
            </Script>
          </>
        )}
      </body>
    </html>
  );
}
