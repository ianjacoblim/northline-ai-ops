import Link from "next/link";
import { JobsTable, JOB_SELECT, type JobRow } from "@/components/jobs-table";
import { RunAutomationsButton } from "@/components/run-automations-button";
import { requireStaff } from "@/lib/auth";
import { money } from "@/lib/site";

export default async function Overview() {
  const { supabase } = await requireStaff();
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const [{ data: open }, { data: invoices }, { data: today }] = await Promise.all([
    supabase.from("jobs").select(JOB_SELECT).in("status", ["new", "scheduled", "in_progress"]).order("created_at", { ascending: false }),
    supabase.from("invoices").select("amount, status, due_at, paid_at"),
    supabase.from("jobs").select("id").gte("created_at", new Date(Date.now() - 7 * 864e5).toISOString()),
  ]);

  const openJobs = (open ?? []) as unknown as JobRow[];
  const needsDispatch = openJobs.filter((j) => j.status === "new");
  const urgent = openJobs.filter((j) => j.urgency === "urgent" || j.urgency === "emergency");
  const inv = invoices ?? [];
  const collected = inv
    .filter((i) => i.status === "paid" && i.paid_at && new Date(i.paid_at) >= monthStart)
    .reduce((s, i) => s + Number(i.amount), 0);
  const outstanding = inv.filter((i) => i.status === "unpaid");
  const overdue = outstanding.filter((i) => new Date(i.due_at) < new Date());

  const tiles = [
    { label: "Needs dispatch", value: needsDispatch.length, note: "new requests, unscheduled", href: "/dashboard/jobs?status=new" },
    { label: "Urgent open jobs", value: urgent.length, note: "urgent or emergency", href: "/dashboard/jobs" },
    { label: "Collected this month", value: money(collected), note: "paid invoices", href: "/dashboard/reports" },
    {
      label: "Outstanding",
      value: money(outstanding.reduce((s, i) => s + Number(i.amount), 0)),
      note: `${overdue.length} overdue`,
      href: "/dashboard/invoices",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Overview</h1>
          <p className="mt-1 text-sm text-muted">{(today ?? []).length} requests came in over the last 7 days.</p>
        </div>
        <RunAutomationsButton />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="card p-5 hover:border-pine">
            <p className="label">{t.label}</p>
            <p className="font-display mt-1 text-3xl font-semibold">{t.value}</p>
            <p className="mt-1 text-xs text-muted">{t.note}</p>
          </Link>
        ))}
      </div>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Needs dispatch</h2>
        <JobsTable jobs={needsDispatch} empty="Nothing waiting. Every request has been scheduled." />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">All open jobs</h2>
        <JobsTable jobs={openJobs} />
      </section>
    </div>
  );
}
