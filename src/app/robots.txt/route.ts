import { NextResponse } from 'next/server';
import { getSeoFilesConfig } from '@/lib/seo-files';

export const dynamic = 'force-dynamic';

export async function GET() {
  const config = await getSeoFilesConfig();
  return new NextResponse(config.robotsTxt, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}
