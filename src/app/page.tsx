import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ChristmasOfferSection } from '@/components/ChristmasOffer';
import PageRenderer from '@/components/PageRenderer';
import { applyDynamicFaqsToPage } from '@/lib/faqs-store';
import { buildNextMetadata, getRuntimePageByRoute } from '@/lib/runtime-pages';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const page = await getRuntimePageByRoute('/');
  if (!page) return {};
  return buildNextMetadata(page);
}

export default async function HomePage() {
  const rawPage = await getRuntimePageByRoute('/');
  if (!rawPage) notFound();
  const page = await applyDynamicFaqsToPage(rawPage);
  return (
    <>
      <PageRenderer page={page} />
      <ChristmasOfferSection />
    </>
  );
}
