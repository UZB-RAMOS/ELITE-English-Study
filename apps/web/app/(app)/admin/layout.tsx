import { requireUser, STAFF } from '@/lib/session';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireUser(...STAFF);
  return children;
}
