'use client';

import { usePathname } from 'next/navigation';
import { Suspense } from 'react';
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

  if (isAdmin) {
    return <>{children}</>;
  }

  return (
    <>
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
