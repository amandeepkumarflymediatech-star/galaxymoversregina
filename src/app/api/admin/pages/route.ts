import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin-auth';
import {
  deleteDynamicPage,
  getFullPageForEdit,
  listAllPagesSummary,
  upsertDynamicPage,
  type UpsertDynamicPageInput,
} from '@/lib/admin-repository';

export async function GET(req: NextRequest) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  const routeParam = req.nextUrl.searchParams.get('route');
  if (routeParam) {
    const page = await getFullPageForEdit(routeParam);
    if (!page) {
      return NextResponse.json({ error: 'Page not found.' }, { status: 404 });
    }
    return NextResponse.json({ page });
  }

  const pages = await listAllPagesSummary();
  return NextResponse.json({ pages });
}

export async function POST(req: NextRequest) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  try {
    const body = (await req.json()) as UpsertDynamicPageInput;
    const saved = await upsertDynamicPage(body);
    revalidatePath('/', 'layout');
    revalidatePath(saved.route === '/' ? '/' : `${saved.route}/`);
    revalidatePath('/sitemap.xml');
    return NextResponse.json({ ok: true, route: saved.route, slug: saved.slug });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create page.' },
      { status: 400 }
    );
  }
}

export async function PUT(req: NextRequest) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  try {
    const body = (await req.json()) as UpsertDynamicPageInput;
    const saved = await upsertDynamicPage(body);
    revalidatePath('/', 'layout');
    revalidatePath(saved.route === '/' ? '/' : `${saved.route}/`);
    revalidatePath('/sitemap.xml');
    return NextResponse.json({ ok: true, route: saved.route, slug: saved.slug });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update page.' },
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
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete page.' },
      { status: 400 }
    );
  }
}
