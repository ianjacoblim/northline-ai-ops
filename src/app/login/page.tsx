import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/badges";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function signIn(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/dashboard");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect(`/login?error=${encodeURIComponent(error.message)}`);
  redirect(next.startsWith("/dashboard") ? next : "/dashboard");
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center px-5">
      <div className="w-full max-w-sm">
        <Link href="/">
          <Logo />
        </Link>
        <div className="card mt-8 p-6">
          <h1 className="font-display text-2xl font-semibold">Staff sign in</h1>
          <p className="mt-1 text-sm text-muted">Dispatch, jobs, invoices and reports.</p>
          <form action={signIn} className="mt-6 space-y-4">
            <input type="hidden" name="next" value={next ?? "/dashboard"} />
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input id="email" name="email" type="email" autoComplete="email" required className="input" />
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
            </div>
            {error && <p className="rounded-lg bg-rust-soft px-3 py-2 text-sm text-rust">{error}</p>}
            <button className="btn btn-primary w-full">Sign in</button>
          </form>
        </div>
        <p className="mt-4 text-center text-xs text-muted">Staff accounts are created by an admin in Supabase Auth.</p>
      </div>
    </main>
  );
}
