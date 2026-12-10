import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin-auth';
import {
  deleteDynamicPage,
  listAllPagesSummary,
  updatePageSeo,
  upsertDynamicPage,
  type SeoUpdateInput,
  type UpsertDynamicPageInput,
} from '@/lib/admin-repository';
import { getHeadFaqDataForPath } from '@/lib/faqs-store';
import { getRuntimePageByRoute } from '@/lib/runtime-pages';

export async function GET(req: NextRequest) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  const routeParam = req.nextUrl.searchParams.get('route');
  if (routeParam) {
    const page = await getRuntimePageByRoute(routeParam);
    if (!page) {
      return NextResponse.json({ error: 'Page not found.' }, { status: 404 });
    }
    const faqData = await getHeadFaqDataForPath(page.route);
    return NextResponse.json({
      page: {
        route: page.route,
        slug: page.slug,
        pageType: page.pageType,
        metadata: page.metadata,
        jsonLd: page.jsonLd,
        faqData,
      },
    });
  }

  const pages = await listAllPagesSummary();
  return NextResponse.json({ pages });
}

export async function POST(req: NextRequest) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  try {
    const body = (await req.json()) as Partial<UpsertDynamicPageInput> & {
      route?: string;
      pageType?: string;
      title?: string;
      metaDescription?: string;
      canonical?: string;
      robots?: string;
      ogImage?: string;
      jsonLd?: Record<string, unknown>[];
      contentHtml?: string;
    };

    if (!body.route || !body.route.trim()) {
      return NextResponse.json({ error: 'Route path is required (e.g. /new-page).' }, { status: 400 });
    }

    const saved = await upsertDynamicPage({
      route: body.route.trim(),
      pageType: body.pageType || 'service',
      title: body.title || 'Galaxy Movers Regina',
      metaDescription: body.metaDescription || '',
      canonical: body.canonical,
      robots: body.robots,
      ogTitle: body.ogTitle,
      ogDescription: body.ogDescription,
      ogImage: body.ogImage,
      ogType: body.ogType,
      twitterCard: body.twitterCard,
      twitterTitle: body.twitterTitle,
      twitterDescription: body.twitterDescription,
      twitterImage: body.twitterImage,
      jsonLd: body.jsonLd,
      contentHtml:
        body.contentHtml ||
        `<main class="premium-service-page"><section class="section-padding"><div class="container"><h1>${(
          body.title || body.route
        ).replace(/</g, '&lt;')}</h1><p>${(body.metaDescription || '').replace(/</g, '&lt;')}</p></div></section></main>`,
    });

    revalidatePath('/', 'layout');
    revalidatePath(saved.route === '/' ? '/' : `${saved.route}/`);
    revalidatePath('/sitemap.xml');
    revalidatePath('/llms.txt');
    revalidatePath('/llms.text');
    return NextResponse.json({ ok: true, route: saved.route, slug: saved.slug });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create SEO page.' },
      { status: 400 }
    );
  }
}

export async function PUT(req: NextRequest) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  try {
    const body = (await req.json()) as { route?: string; seo?: SeoUpdateInput };
    if (!body.route || !body.seo) {
      return NextResponse.json({ error: 'route and seo payload are required.' }, { status: 400 });
    }
    const updated = await updatePageSeo(body.route, body.seo);
    if (!updated) {
      return NextResponse.json({ error: 'Page not found.' }, { status: 404 });
    }
    revalidatePath('/', 'layout');
    revalidatePath(updated.route === '/' ? '/' : `${updated.route}/`);
    revalidatePath('/sitemap.xml');
    revalidatePath('/llms.txt');
    revalidatePath('/llms.text');
    return NextResponse.json({ ok: true, route: updated.route });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update SEO data.' },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  try {
    const body = (await req.json()) as { route?: string; robots?: string };
    if (!body.route || !body.robots) {
      return NextResponse.json({ error: 'route and robots are required.' }, { status: 400 });
    }
    const existing = await getRuntimePageByRoute(body.route);
    if (!existing) {
      return NextResponse.json({ error: 'Page not found.' }, { status: 404 });
    }
    const updated = await updatePageSeo(existing.route, {
      title: existing.metadata?.title || 'Galaxy Movers Regina',
      metaDescription: existing.metadata?.description || '',
      canonical: existing.metadata?.alternates?.canonical || '',
      robots: body.robots.trim(),
    });
    if (!updated) {
      return NextResponse.json({ error: 'Page not found.' }, { status: 404 });
    }
    revalidatePath('/', 'layout');
    revalidatePath(updated.route === '/' ? '/' : `${updated.route}/`);
    revalidatePath('/sitemap.xml');
    revalidatePath('/llms.txt');
    revalidatePath('/llms.text');
    return NextResponse.json({ ok: true, route: updated.route, robots: updated.metadata?.robots });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update robots directive.' },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  try {
    const route = req.nextUrl.searchParams.get('route');
    if (!route) {
      return NextResponse.json({ error: 'route query parameter is required.' }, { status: 400 });
    }
    await deleteDynamicPage(route);
    revalidatePath('/', 'layout');
    revalidatePath(`${route}/`);
    revalidatePath('/sitemap.xml');
    revalidatePath('/llms.txt');
    revalidatePath('/llms.text');
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete SEO page.' },
      { status: 400 }
    );
  }
}
