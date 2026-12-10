import { BottomNav, Sidebar } from "@/components/layout/app-nav";
import { TimezoneSync } from "@/components/layout/timezone-sync";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="min-h-dvh md:pl-60">
      <TimezoneSync serverTimezone={user.timezone} />
      <Sidebar displayName={user.displayName} />
      <main className="mx-auto w-full max-w-5xl px-4 pt-5 pb-28 sm:px-6 md:px-8 md:pt-8 md:pb-12">{children}</main>
      <BottomNav />
    </div>
  );
}
