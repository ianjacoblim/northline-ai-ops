import Link from "next/link";
import { Logo } from "@/components/badges";
import { DashNav } from "@/components/dash-nav";
import { requireStaff, isApproved } from "@/lib/auth";
import { signOut } from "./actions";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { profile, user } = await requireStaff();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[232px_1fr]">
      <aside className="border-b border-line bg-pine text-white lg:sticky lg:top-0 lg:h-screen lg:border-b-0">
        <div className="flex items-center justify-between px-5 py-5 lg:block">
          <Link href="/dashboard">
            <Logo light />
          </Link>
          <p className="text-xs text-white/60 lg:mt-1">Operations</p>
        </div>
        {isApproved(profile) && <DashNav />}
        <div className="hidden px-5 pb-6 lg:absolute lg:bottom-0 lg:block">
          <p className="truncate text-xs text-white/70">{user.email}</p>
          <p className="text-[11px] uppercase tracking-wider text-white/50">{profile?.role ?? "no profile"}</p>
          <div className="mt-3 flex gap-3 text-xs">
            <Link href="/" className="text-white/80 underline">Public site</Link>
            <form action={signOut}>
              <button className="text-white/80 underline">Sign out</button>
            </form>
          </div>
        </div>
      </aside>

      <main className="px-5 py-8 lg:px-10">
        {isApproved(profile) ? (
          children
        ) : (
          <div className="card mx-auto mt-10 max-w-lg p-6">
            <h1 className="font-display text-2xl font-semibold">Waiting for approval</h1>
            <p className="mt-2 text-sm text-muted">
              Your account ({user.email}) exists but hasn&apos;t been given staff access yet. An admin can approve it
              in Supabase. See KEYS-AND-SETUP.md.
            </p>
            <form action={signOut} className="mt-5">
              <button className="btn btn-ghost">Sign out</button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
