import Link from "next/link";
import { RunAutomationsButton } from "@/components/run-automations-button";
import { requireStaff } from "@/lib/auth";
import { shortDate } from "@/lib/site";

const RULES = [
  { trigger: "Customer finishes chat", action: "AI agent creates the job, sends a “request received” message with tracking code, and alerts dispatch if urgent.", where: "AI agent tool call" },
  { trigger: "Job set to Scheduled", action: "Confirmation with appointment time and tracking code.", where: "Postgres trigger" },
  { trigger: "Job set to Completed", action: "Invoice auto-created, status moves to Invoiced, invoice email and review request queued.", where: "Postgres trigger" },
  { trigger: "Invoice overdue", action: "Payment reminders, up to 3, at least 3 days apart.", where: "Daily cron" },
  { trigger: "Request unscheduled for 24h", action: "Follow-up to the customer plus a dispatch alert.", where: "Daily cron" },
  { trigger: "Messages queued", action: "Delivered by email through Resend when configured, otherwise logged as simulated.", where: "Daily cron" },
];

const statusTone: Record<string, string> = {
  queued: "text-[#8a5a12]",
  sent: "text-pine",
  simulated: "text-sky",
  failed: "text-rust",
};

export default async function AutomationsPage() {
  const { supabase } = await requireStaff();
  const { data: outbox } = await supabase
    .from("outbox")
    .select("id, kind, recipient, subject, status, created_at, job_id")
    .order("created_at", { ascending: false })
    .limit(60);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Automations</h1>
          <p className="mt-1 text-sm text-muted">Runs daily on a schedule. Run it now to see reminders and follow-ups fire.</p>
        </div>
        <RunAutomationsButton />
      </div>

      <section className="card overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3">When</th>
              <th className="px-4 py-3">What happens</th>
              <th className="hidden px-4 py-3 md:table-cell">Runs in</th>
            </tr>
          </thead>
          <tbody>
            {RULES.map((r) => (
              <tr key={r.trigger} className="border-b border-line last:border-0 align-top">
                <td className="px-4 py-3 font-semibold">{r.trigger}</td>
                <td className="px-4 py-3">{r.action}</td>
                <td className="hidden px-4 py-3 font-mono text-xs text-muted md:table-cell">{r.where}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Message log</h2>
        <div className="card divide-y divide-line">
          {(outbox ?? []).map((o) => (
            <div key={o.id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 text-sm">
              <div>
                <Link href={`/dashboard/jobs/${o.job_id}`} className="font-semibold hover:underline">{o.subject}</Link>
                <p className="font-mono text-[11px] text-muted">{o.kind} → {o.recipient}</p>
              </div>
              <p className="text-xs">
                <span className={`font-semibold ${statusTone[o.status] ?? ""}`}>{o.status}</span>
                <span className="text-muted"> · {shortDate(o.created_at)}</span>
              </p>
            </div>
          ))}
          {!outbox?.length && <p className="p-6 text-sm text-muted">No messages yet.</p>}
        </div>
      </section>
    </div>
  );
}
