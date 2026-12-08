import type { Metadata } from 'next';
import AdminDashboard from '@/components/admin/AdminDashboard';
import { getAdminSession, isAdminPasswordConfigured } from '@/lib/admin-auth';
import './admin.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin Panel | Galaxy Movers Regina',
  robots: 'noindex, nofollow',
};

export default async function AdminPage() {
  const configured = isAdminPasswordConfigured();
  const session = await getAdminSession();

  return (
    <AdminDashboard
      initialAuth={{
        configured,
        authenticated: session.authenticated,
        username: session.username || null,
      }}
    />
  );
}
