import { redirect } from 'next/navigation';

/**
 * /admin — redirects to the main admin dashboard (Balance Management).
 * All admin functionality lives at /admin/balance and its sibling routes.
 */
export default function AdminRootPage() {
  redirect('/admin/balance');
}
