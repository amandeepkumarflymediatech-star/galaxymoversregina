import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin-auth';
import { listBlogPosts, upsertBlogPost, type UpsertBlogInput } from '@/lib/admin-repository';

export async function GET() {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  const blogs = await listBlogPosts();
  return NextResponse.json({ blogs });
}

export async function POST(req: NextRequest) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  try {
    const body = (await req.json()) as UpsertBlogInput;
    if (!body.title || !body.title.trim()) {
      return NextResponse.json({ error: 'Title is required.' }, { status: 400 });
    }
    const saved = await upsertBlogPost(body);
    revalidatePath('/', 'layout');
    revalidatePath('/blog/');
    revalidatePath(`${saved.route}/`);
    revalidatePath('/sitemap.xml');
    revalidatePath('/llms.txt');
    revalidatePath('/llms.text');
    return NextResponse.json({ ok: true, route: saved.route, slug: saved.slug });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save blog post.' },
      { status: 400 }
    );
  }
}
