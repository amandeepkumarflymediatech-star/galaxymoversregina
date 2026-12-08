import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin-auth';
import { getSiteGlobalsAsync, saveSiteGlobals, type SiteGlobalsConfig } from '@/lib/global-settings';

export async function GET() {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  const globals = await getSiteGlobalsAsync();
  return NextResponse.json({ globals });
}

export async function PUT(req: NextRequest) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  try {
    const body = (await req.json()) as SiteGlobalsConfig;
    const saved = await saveSiteGlobals(body);
    revalidatePath('/', 'layout');
    return NextResponse.json({ ok: true, globals: saved });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save site globals.' },
      { status: 400 }
    );
  }
}
