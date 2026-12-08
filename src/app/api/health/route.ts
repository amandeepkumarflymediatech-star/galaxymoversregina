import { NextResponse } from 'next/server';
import { getPool, isMySqlConfigured } from '@/lib/db';

export async function GET() {
  if (!isMySqlConfigured()) {
    return NextResponse.json({
      ok: true,
      mysql: 'not_configured',
    });
  }

  try {
    const pool = getPool();
    await pool.query('SELECT 1');
    return NextResponse.json({
      ok: true,
      mysql: 'connected',
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        mysql: 'error',
        message: err instanceof Error ? err.message : 'Database connection failed',
      },
      { status: 500 }
    );
  }
}
