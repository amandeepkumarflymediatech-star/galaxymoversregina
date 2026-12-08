import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin-auth';
import { getGlobalScripts, saveGlobalScripts, type GlobalScriptsConfig } from '@/lib/global-scripts';

export async function GET() {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  const scripts = await getGlobalScripts();
  return NextResponse.json({ scripts });
}

export async function PUT(req: NextRequest) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  try {
    const body = (await req.json()) as Partial<GlobalScriptsConfig>;
    const saved = await saveGlobalScripts(body);
    revalidatePath('/', 'layout');
    return NextResponse.json({ ok: true, scripts: saved });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save global scripts.' },
      { status: 500 }
    );
  }
}
