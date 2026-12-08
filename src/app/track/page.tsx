import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/badges";

async function go(formData: FormData) {
  "use server";
  const code = String(formData.get("code") ?? "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code) redirect(`/track/${code}`);
}

export default function TrackPage() {
  return (
    <main className="mx-auto max-w-md px-5 py-10">
      <Link href="/">
        <Logo />
      </Link>
      <div className="card mt-10 p-6">
        <h1 className="font-display text-2xl font-semibold">Track your job</h1>
        <p className="mt-1 text-sm text-muted">Enter the 8-character code from your booking confirmation.</p>
        <form action={go} className="mt-5 flex gap-2">
          <input name="code" placeholder="e.g. 7F3A92C1" className="input font-mono uppercase" maxLength={12} required />
          <button className="btn btn-primary">Track</button>
        </form>
      </div>
    </main>
  );
}
