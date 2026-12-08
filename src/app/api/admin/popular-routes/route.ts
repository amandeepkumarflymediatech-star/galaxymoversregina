import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin-auth';
import {
  getPopularRoutesConfig,
  savePopularRoutesConfig,
  type PopularRoutesConfig,
} from '@/lib/popular-routes-store';

export async function GET() {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  const config = await getPopularRoutesConfig();
  return NextResponse.json({ config });
}

export async function PUT(req: NextRequest) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  try {
    const body = (await req.json()) as Partial<PopularRoutesConfig>;
    const saved = await savePopularRoutesConfig(body);
    revalidatePath('/long-distance-moving-and-packing/');
    revalidatePath('/', 'layout');
    return NextResponse.json({ ok: true, config: saved });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Failed to save popular routes configuration.',
      },
      { status: 400 }
    );
  }
}
