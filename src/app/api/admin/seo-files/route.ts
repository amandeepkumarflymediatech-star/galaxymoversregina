import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin-auth';
import {
  generateDynamicLlmsTxt,
  getSeoFilesConfig,
  saveSeoFilesConfig,
  type SeoFilesConfig,
} from '@/lib/seo-files';

export async function GET() {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  const config = await getSeoFilesConfig();
  const autoPreview = await generateDynamicLlmsTxt({ ...config, llmsMode: 'auto' });
  return NextResponse.json({ config, autoPreview });
}

export async function PUT(req: NextRequest) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  try {
    const body = (await req.json()) as Partial<SeoFilesConfig>;
    const saved = await saveSeoFilesConfig(body);
    const autoPreview = await generateDynamicLlmsTxt({ ...saved, llmsMode: 'auto' });
    revalidatePath('/robots.txt');
    revalidatePath('/llms.txt');
    revalidatePath('/llms.text');
    revalidatePath('/sitemap.xml');
    return NextResponse.json({ ok: true, config: saved, autoPreview });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save SEO files config.' },
      { status: 400 }
    );
  }
}
