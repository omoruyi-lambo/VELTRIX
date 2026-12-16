import { redirect } from 'next/navigation';

/**
 * /admin — redirects to the database-backed operations overview.
 */
export default function AdminRootPage() {
  redirect('/admin/overview');
}
