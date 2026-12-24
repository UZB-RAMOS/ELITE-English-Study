import { AppShell } from '@/components/shell/app-shell';
import { PublicFrame } from '@/components/shell/public-frame';
import { currentUser } from '@/lib/session';

/** Pages that everyone may read. Signed-in readers keep the full shell around them. */
export default async function OpenLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  return user ? <AppShell user={user}>{children}</AppShell> : <PublicFrame>{children}</PublicFrame>;
}
