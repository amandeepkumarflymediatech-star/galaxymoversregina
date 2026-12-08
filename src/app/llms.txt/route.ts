import { NextResponse } from 'next/server';
import { generateDynamicLlmsTxt } from '@/lib/seo-files';

export const dynamic = 'force-dynamic';

export async function GET() {
  const body = await generateDynamicLlmsTxt();
  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}
