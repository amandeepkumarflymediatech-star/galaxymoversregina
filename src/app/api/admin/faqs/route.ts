import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin-auth';
import {
  getFaqsStore,
  normalizeFaqRoute,
  saveFaqsStore,
  type FaqItemRecord,
} from '@/lib/faqs-store';

export async function GET(req: NextRequest) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  const routeFilterRaw = req.nextUrl.searchParams.get('route');
  const routeFilter = routeFilterRaw ? normalizeFaqRoute(routeFilterRaw) : null;
  const store = await getFaqsStore();
  const items = routeFilter
    ? store.items.filter((i) => normalizeFaqRoute(i.route) === routeFilter)
    : store.items;

  return NextResponse.json({
    items: [...items].sort((a, b) => a.sortOrder - b.sortOrder),
    seededRoutes: store.seededRoutes || [],
    updatedAt: store.updatedAt || null,
  });
}

export async function POST(req: NextRequest) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  try {
    const body = (await req.json()) as Partial<FaqItemRecord>;
    if (!body.question?.trim() || !body.answer?.trim()) {
      return NextResponse.json(
        { error: 'Question and answer are required.' },
        { status: 400 }
      );
    }

    const store = await getFaqsStore();
    const targetRoute = normalizeFaqRoute(body.route);
    const maxOrder = store.items
      .filter((i) => normalizeFaqRoute(i.route) === targetRoute)
      .reduce((m, i) => Math.max(m, i.sortOrder), 0);

    const created: FaqItemRecord = {
      id: `faq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      route: targetRoute,
      question: body.question.trim(),
      answer: body.answer.trim(),
      sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : maxOrder + 1,
      isActive: body.isActive !== false,
    };

    const next = await saveFaqsStore([...store.items, created], [targetRoute]);
    revalidatePath(targetRoute === '/' ? '/' : `${targetRoute}/`);
    return NextResponse.json({ ok: true, item: created, items: next.items });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create FAQ.' },
      { status: 400 }
    );
  }
}

export async function PUT(req: NextRequest) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  try {
    const body = (await req.json()) as Partial<FaqItemRecord> & { items?: FaqItemRecord[] };
    const store = await getFaqsStore();

    if (Array.isArray(body.items)) {
      const next = await saveFaqsStore(body.items);
      revalidatePath('/', 'layout');
      return NextResponse.json({ ok: true, items: next.items });
    }

    if (!body.id) {
      return NextResponse.json({ error: 'FAQ id is required.' }, { status: 400 });
    }

    const idx = store.items.findIndex((i) => i.id === body.id);
    if (idx === -1) {
      return NextResponse.json({ error: 'FAQ not found.' }, { status: 404 });
    }

    const updated: FaqItemRecord = {
      ...store.items[idx],
      route:
        body.route !== undefined
          ? normalizeFaqRoute(body.route)
          : normalizeFaqRoute(store.items[idx].route),
      question: body.question !== undefined ? body.question.trim() : store.items[idx].question,
      answer: body.answer !== undefined ? body.answer.trim() : store.items[idx].answer,
      sortOrder:
        body.sortOrder !== undefined ? Number(body.sortOrder) : store.items[idx].sortOrder,
      isActive: body.isActive !== undefined ? body.isActive : store.items[idx].isActive,
    };

    const nextItems = [...store.items];
    nextItems[idx] = updated;
    const saved = await saveFaqsStore(nextItems, [updated.route]);
    revalidatePath(updated.route === '/' ? '/' : `${updated.route}/`);
    return NextResponse.json({ ok: true, item: updated, items: saved.items });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update FAQ.' },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  const id = req.nextUrl.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'id query parameter is required.' }, { status: 400 });
  }

  const store = await getFaqsStore();
  const target = store.items.find((i) => i.id === id);
  const nextItems = store.items.filter((i) => i.id !== id);
  await saveFaqsStore(nextItems, target ? [target.route] : []);
  if (target) {
    revalidatePath(target.route === '/' ? '/' : `${target.route}/`);
  }
  return NextResponse.json({ ok: true });
}
