import { NextRequest, NextResponse } from 'next/server';
import { getSingleBlogViewCount, recordBlogView } from '@/lib/blog-views';

interface Params {
  params: Promise<{ slug: string }>;
}

export async function GET(_req: NextRequest, { params }: Params) {
  const { slug } = await params;
  const views = await getSingleBlogViewCount(slug);
  return NextResponse.json({ slug, views });
}

export async function POST(_req: NextRequest, { params }: Params) {
  const { slug } = await params;
  const views = await recordBlogView(slug);
  return NextResponse.json({ slug, views });
}
