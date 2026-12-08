import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin-auth';
import {
  deleteBlogPost,
  getBlogPostBySlug,
  upsertBlogPost,
  type UpsertBlogInput,
} from '@/lib/admin-repository';

interface Params {
  params: Promise<{ slug: string }>;
}

export async function GET(_req: NextRequest, { params }: Params) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  const { slug } = await params;
  const blog = await getBlogPostBySlug(slug);
  if (!blog) {
    return NextResponse.json({ error: 'Blog post not found.' }, { status: 404 });
  }
  return NextResponse.json({ blog });
}

export async function PUT(req: NextRequest, { params }: Params) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  try {
    const { slug } = await params;
    const body = (await req.json()) as UpsertBlogInput;
    const saved = await upsertBlogPost({ ...body, originalSlug: slug });
    revalidatePath('/', 'layout');
    revalidatePath('/blog/');
    revalidatePath(`${saved.route}/`);
    revalidatePath('/sitemap.xml');
    revalidatePath('/llms.txt');
    revalidatePath('/llms.text');
    return NextResponse.json({ ok: true, route: saved.route, slug: saved.slug });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update blog post.' },
      { status: 400 }
    );
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  const { slug } = await params;
  await deleteBlogPost(slug);
  revalidatePath('/', 'layout');
  revalidatePath('/blog/');
  revalidatePath(`/${slug}/`);
  revalidatePath('/sitemap.xml');
  revalidatePath('/llms.txt');
  revalidatePath('/llms.text');
  return NextResponse.json({ ok: true });
}
