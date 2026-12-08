import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge, UrgencyLabel } from "@/components/badges";
import { DispatchForm } from "@/components/dispatch-form";
import { requireStaff } from "@/lib/auth";
import { leadSource, money, shortDate } from "@/lib/site";
import { markInvoicePaid } from "../../actions";

type Block = { type: string; text?: string; name?: string; input?: Record<string, unknown> };
type Msg = { role: "user" | "assistant"; content: string | Block[] };

function Transcript({ messages }: { messages: Msg[] }) {
  const items: { kind: "user" | "assistant" | "tool"; text: string }[] = [];
  for (const m of messages) {
    if (typeof m.content === "string") {
      items.push({ kind: m.role, text: m.content });
      continue;
    }
    for (const b of m.content) {
      if (b.type === "text" && b.text) items.push({ kind: m.role, text: b.text });
      if (b.type === "tool_use") {
        const arg = b.input ? Object.values(b.input).filter((v) => typeof v === "string").slice(0, 1).join("") : "";
        items.push({ kind: "tool", text: `${b.name}${arg ? `: ${arg.slice(0, 60)}` : ""}` });
      }
    }
  }
  if (!items.length) return <p className="text-sm text-muted">No conversation stored for this job.</p>;
  return (
    <div className="space-y-2.5">
      {items.map((it, i) =>
        it.kind === "tool" ? (
          <p key={i} className="font-mono text-[11px] text-muted">⚙ tool call · {it.text}</p>
        ) : (
          <div key={i} className={`flex ${it.kind === "user" ? "justify-end" : ""}`}>
            <p
              className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm ${
                it.kind === "user" ? "bg-pine text-white" : "bg-paper"
              }`}
            >
              {it.text}
            </p>
          </div>
        ),
      )}
    </div>
  );
}

export default async function JobDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireStaff();

  const { data: job } = await supabase
    .from("jobs")
    .select("*, customers(*), services(code, name), technicians(name)")
    .eq("id", id)
    .maybeSingle();
  if (!job) notFound();

  const [{ data: technicians }, { data: events }, { data: convo }, { data: invoice }, { data: outbox }] = await Promise.all([
    supabase.from("technicians").select("id, name, skills").eq("active", true).order("name"),
    supabase.from("job_events").select("*").eq("job_id", id).order("created_at"),
    supabase.from("conversations").select("transcript").eq("job_id", id).maybeSingle(),
    supabase.from("invoices").select("*").eq("job_id", id).maybeSingle(),
    supabase.from("outbox").select("*").eq("job_id", id).order("created_at"),
  ]);

  const c = job.customers;
  const overdue = invoice && invoice.status === "unpaid" && new Date(invoice.due_at) < new Date();

  return (
    <div className="space-y-6">
      <Link href="/dashboard/jobs" className="text-sm text-muted hover:text-ink">← All jobs</Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-muted">JOB #{job.job_number} · TRACKING {job.tracking_code}</p>
          <h1 className="font-display mt-1 text-3xl font-semibold">{job.title}</h1>
          <div className="mt-2 flex items-center gap-3">
            <StatusBadge status={job.status} />
            <UrgencyLabel urgency={job.urgency} />
            <span className="text-sm text-muted">· {job.services?.name ?? "Unclassified"}</span>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {job.ai_summary && (
            <section className="rounded-2xl border border-amber/40 bg-amber-soft p-5">
              <p className="label !text-[#8a5a12]">AI dispatch summary</p>
              <p className="text-[0.95rem] leading-relaxed">{job.ai_summary}</p>
            </section>
          )}

          <section className="card grid gap-5 p-5 sm:grid-cols-2">
            <div>
              <p className="label">Customer</p>
              <p className="font-semibold">{c?.full_name}</p>
              <p className="text-sm">{c?.phone}</p>
              {c?.email && <p className="text-sm">{c.email}</p>}
              <p className="mt-1 text-sm text-muted">{c?.address}, {c?.zip}</p>
            </div>
            <div>
              <p className="label">Request</p>
              <p className="text-sm">{job.description || "—"}</p>
              <p className="mt-2 text-sm"><span className="text-muted">Preferred:</span> {job.preferred_window || "—"}</p>
              <p className="text-sm"><span className="text-muted">Estimate:</span> {job.estimated_price ? money(job.estimated_price) : "—"}</p>
              <p className="text-sm">
                <span className="text-muted">Lead source:</span> {leadSource(job)}
                {job.utm_campaign && <span className="text-muted"> · {job.utm_campaign}</span>}
              </p>
            </div>
          </section>

          <section className="card p-5">
            <h2 className="mb-4 font-semibold">Intake conversation</h2>
            <Transcript messages={(convo?.transcript ?? []) as Msg[]} />
          </section>

          <section className="card p-5">
            <h2 className="mb-4 font-semibold">Messages sent by automation</h2>
            {outbox?.length ? (
              <ul className="space-y-3">
                {outbox.map((o) => (
                  <li key={o.id} className="border-l-2 border-line pl-3 text-sm">
                    <p className="font-semibold">{o.subject}</p>
                    <p className="text-muted">{o.body}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted">
                      {o.kind} → {o.recipient} · {o.status} · {shortDate(o.created_at)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">None yet.</p>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <section className="card p-5">
            <h2 className="mb-4 font-semibold">Dispatch</h2>
            <DispatchForm job={job} technicians={technicians ?? []} serviceCode={job.services?.code ?? null} />
          </section>

          {invoice && (
            <section className="card p-5">
              <h2 className="font-semibold">Invoice #{invoice.invoice_number}</h2>
              <p className="font-display mt-2 text-3xl font-semibold">{money(invoice.amount)}</p>
              <p className={`mt-1 text-sm ${overdue ? "font-semibold text-rust" : "text-muted"}`}>
                {invoice.status === "paid"
                  ? `Paid ${shortDate(invoice.paid_at)}`
                  : `${overdue ? "Overdue · " : ""}Due ${shortDate(invoice.due_at)}`}
              </p>
              {invoice.reminder_count > 0 && (
                <p className="text-xs text-muted">{invoice.reminder_count} automated reminder(s) sent</p>
              )}
              {invoice.status === "unpaid" && (
                <form action={markInvoicePaid} className="mt-4">
                  <input type="hidden" name="invoice_id" value={invoice.id} />
                  <button className="btn btn-ghost w-full">Mark as paid</button>
                </form>
              )}
            </section>
          )}

          <section className="card p-5">
            <h2 className="mb-4 font-semibold">Activity</h2>
            <ol className="space-y-3">
              {(events ?? []).map((e) => (
                <li key={e.id} className="text-sm">
                  <p>{e.detail ?? e.event}</p>
                  <p className="text-xs text-muted">{shortDate(e.created_at)} · {e.actor}</p>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}
