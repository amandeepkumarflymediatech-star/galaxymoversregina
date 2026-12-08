import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin-auth';
import { listLeads, updateLeadStatus } from '@/lib/admin-repository';

export async function GET(req: NextRequest) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  const limit = Number(req.nextUrl.searchParams.get('limit') || 100);
  const data = await listLeads(limit);
  return NextResponse.json(data);
}

export async function PATCH(req: NextRequest) {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  const body = (await req.json()) as {
    id?: number;
    status?: 'new' | 'contacted' | 'booked' | 'archived';
  };
  if (!body.id || !body.status) {
    return NextResponse.json({ error: 'id and status are required.' }, { status: 400 });
  }
  await updateLeadStatus(body.id, body.status);
  return NextResponse.json({ ok: true });
}
