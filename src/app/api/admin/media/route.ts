import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin-auth';
import { listMediaAssets } from '@/lib/admin-repository';

export async function GET() {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  const assets = listMediaAssets();
  return NextResponse.json({ assets });
}
