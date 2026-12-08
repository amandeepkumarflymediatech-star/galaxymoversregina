import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin-auth';
import { listAllPagesSummary, listLeads, listMediaAssets } from '@/lib/admin-repository';
import { getBlogViewCounts } from '@/lib/blog-views';
import { getPool, isMySqlConfigured } from '@/lib/db';
import { getGlobalScripts } from '@/lib/global-scripts';

export async function GET() {
  const authErr = await requireAdminApi();
  if (authErr) return authErr;

  const [pages, scripts, leadsData, viewCounts] = await Promise.all([
    listAllPagesSummary(),
    getGlobalScripts(),
    listLeads(10),
    getBlogViewCounts(),
  ]);
  const media = listMediaAssets();

  const countsByType: Record<string, number> = {};
  for (const p of pages) {
    countsByType[p.pageType] = (countsByType[p.pageType] || 0) + 1;
  }

  const totalBlogViews = Object.values(viewCounts).reduce((sum, n) => sum + (Number(n) || 0), 0);

  let mysqlStatus: 'connected' | 'not_configured' | 'error' = 'not_configured';
  if (isMySqlConfigured()) {
    try {
      await getPool().query('SELECT 1');
      mysqlStatus = 'connected';
    } catch {
      mysqlStatus = 'error';
    }
  }

  return NextResponse.json({
    totalPages: pages.length,
    countsByType,
    totalMedia: media.length,
    totalBlogViews,
    mysqlStatus,
    hasHeadScripts: Boolean(scripts.headScripts.trim()),
    hasFooterScripts: Boolean(scripts.footerScripts.trim()),
    recentLeads: leadsData.leads,
  });
}
