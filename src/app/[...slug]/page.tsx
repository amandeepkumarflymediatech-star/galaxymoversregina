import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ChristmasOfferSection } from '@/components/ChristmasOffer';
import PageRenderer from '@/components/PageRenderer';
import { applyDynamicBlogViews } from '@/lib/blog-views';
import { applyDynamicFaqsToPage } from '@/lib/faqs-store';
import { applyDynamicPopularRoutesToPage } from '@/lib/popular-routes-store';
import { buildNextMetadata, getAllRoutes, getRuntimePageByRoute } from '@/lib/runtime-pages';

interface DynamicPageProps {
  params: Promise<{ slug: string[] }>;
}

export const dynamic = 'force-dynamic';
export const dynamicParams = true;

export async function generateStaticParams() {
  const routes = await getAllRoutes();
  return routes
    .filter((r) => r.route !== '/' && r.route !== '/blog' && !r.route.startsWith('/blog?'))
    .map((r) => ({
      slug: r.route.replace(/^\/+/, '').split('/'),
    }));
}

function isSystemOrAssetPath(slug: string[]): boolean {
  const first = slug[0] || '';
  if (first === '_next' || first === 'api' || first === 'assets' || first === 'favicon.ico') {
    return true;
  }
  const last = slug[slug.length - 1] || '';
  return /\.(js|css|map|png|jpg|jpeg|webp|gif|svg|ico|woff2?|ttf|php|xml|html|txt|asp|aspx)$/i.test(last);
}

export async function generateMetadata({ params }: DynamicPageProps): Promise<Metadata> {
  const { slug } = await params;
  if (isSystemOrAssetPath(slug)) return {};
  const route = `/${slug.join('/')}`;
  const page = await getRuntimePageByRoute(route);
  if (!page) return {};
  return buildNextMetadata(page);
}

export default async function DynamicPage({ params }: DynamicPageProps) {
  const { slug } = await params;
  if (isSystemOrAssetPath(slug)) notFound();
  const route = `/${slug.join('/')}`;
  const rawPage = await getRuntimePageByRoute(route);
  if (!rawPage) notFound();
  const withFaqs = await applyDynamicFaqsToPage(rawPage);
  const withViews = await applyDynamicBlogViews(withFaqs);
  const page = await applyDynamicPopularRoutesToPage(withViews);
  return (
    <>
      <PageRenderer page={page} />
      {page.route === '/get-a-quote' ? <ChristmasOfferSection /> : null}
    </>
  );
}
