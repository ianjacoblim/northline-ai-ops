import Link from "next/link";
import { Logo, StatusBadge } from "@/components/badges";
import { createSupabasePublicClient } from "@/lib/supabase/server";
import { shortDate } from "@/lib/site";

export const dynamic = "force-dynamic";

type JobStatus = {
  job_number: number;
  title: string;
  status: string;
  urgency: string;
  preferred_window: string | null;
  scheduled_for: string | null;
  technician_first_name: string | null;
  created_at: string;
  updated_at: string;
};

const STEPS = [
  { key: "new", label: "Request received" },
  { key: "scheduled", label: "Technician scheduled" },
  { key: "in_progress", label: "Work in progress" },
  { key: "completed", label: "Job completed" },
  { key: "paid", label: "Paid & closed" },
];
const RANK: Record<string, number> = { new: 0, scheduled: 1, in_progress: 2, completed: 3, invoiced: 3, paid: 4 };

export default async function TrackCodePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const { data } = await createSupabasePublicClient().rpc("get_job_status", { code });
  const job = (data?.[0] ?? null) as JobStatus | null;

  return (
    <main className="mx-auto max-w-lg px-5 py-10">
      <Link href="/">
        <Logo />
      </Link>

      {!job ? (
        <div className="card mt-10 p-6">
          <h1 className="font-display text-2xl font-semibold">We couldn&apos;t find that code</h1>
          <p className="mt-2 text-sm text-muted">
            Check the code <span className="font-mono">{code.toUpperCase()}</span> and try again.
          </p>
          <Link href="/track" className="btn btn-ghost mt-5">
            Try another code
          </Link>
        </div>
      ) : (
        <div className="card mt-10 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-xs text-muted">JOB #{job.job_number}</p>
              <h1 className="font-display mt-1 text-2xl font-semibold">{job.title}</h1>
            </div>
            <StatusBadge status={job.status} />
          </div>

          {job.status === "cancelled" ? (
            <p className="mt-6 text-sm text-muted">This job was cancelled. Chat with us any time to rebook.</p>
          ) : (
            <ol className="mt-8 space-y-4">
              {STEPS.map((s, i) => {
                const done = (RANK[job.status] ?? 0) >= i;
                return (
                  <li key={s.key} className="flex items-center gap-3">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                        done ? "bg-pine text-white" : "border border-line bg-white text-muted"
                      }`}
                    >
                      {done ? "✓" : i + 1}
                    </span>
                    <span className={done ? "font-semibold" : "text-muted"}>{s.label}</span>
                  </li>
                );
              })}
            </ol>
          )}

          <dl className="mt-8 grid grid-cols-2 gap-4 border-t border-line pt-5 text-sm">
            <div>
              <dt className="label">Requested</dt>
              <dd>{shortDate(job.created_at)}</dd>
            </div>
            <div>
              <dt className="label">Preferred window</dt>
              <dd>{job.preferred_window || "—"}</dd>
            </div>
            <div>
              <dt className="label">Scheduled for</dt>
              <dd>{job.scheduled_for ? shortDate(job.scheduled_for) : "Being arranged"}</dd>
            </div>
            <div>
              <dt className="label">Technician</dt>
              <dd>{job.technician_first_name || "To be assigned"}</dd>
            </div>
          </dl>
        </div>
      )}
    </main>
  );
}
