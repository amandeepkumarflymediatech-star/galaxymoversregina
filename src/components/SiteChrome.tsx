'use client';

import { usePathname } from 'next/navigation';
import { Suspense, useEffect } from 'react';
import { ChristmasOfferModal } from '@/components/ChristmasOffer';
import { ChristmasSnowfall, ChristmasTree } from '@/components/ChristmasTheme';
import FloatingWhatsApp from '@/components/FloatingWhatsApp';
import InteractiveEnhancements from '@/components/InteractiveEnhancements';
import SiteFooter from '@/components/SiteFooter';
import SiteHeader from '@/components/SiteHeader';
import type { SiteGlobalsConfig } from '@/lib/global-settings';

export default function SiteChrome({
  children,
  siteGlobals,
}: {
  children: React.ReactNode;
  siteGlobals: SiteGlobalsConfig;
}) {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith('/admin');

  useEffect(() => {
    document.documentElement.classList.toggle('christmas-theme', !isAdmin);
  }, [isAdmin]);

  if (isAdmin) {
    return <>{children}</>;
  }

  return (
    <>
      <link rel="stylesheet" href="/assets/css/christmas-theme.css?v=1.1" precedence="christmas" />
      <ChristmasSnowfall />
      <ChristmasTree />
      <ChristmasOfferModal />
      <SiteHeader siteGlobals={siteGlobals} />
      {children}
      <SiteFooter siteGlobals={siteGlobals} />
      <FloatingWhatsApp floatingWhatsapp={siteGlobals.floatingWhatsapp} />
      <Suspense fallback={null}>
        <InteractiveEnhancements />
      </Suspense>
    </>
  );
}
