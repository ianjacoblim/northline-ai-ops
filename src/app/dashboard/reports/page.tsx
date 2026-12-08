import { requireStaff } from "@/lib/auth";
import { STATUS_LABELS, STATUS_ORDER, leadSource, money } from "@/lib/site";

function Bars({ rows, format = (n: number) => String(n), tone = "bg-pine" }: { rows: [string, number][]; format?: (n: number) => string; tone?: string }) {
  const max = Math.max(1, ...rows.map(([, v]) => v));
  return (
    <ul className="space-y-2.5">
      {rows.map(([label, value]) => (
        <li key={label} className="grid grid-cols-[120px_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate text-muted">{label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-paper">
            <span className={`block h-full rounded-full ${tone}`} style={{ width: `${(value / max) * 100}%` }} />
          </span>
          <span className="w-20 text-right font-mono text-xs">{format(value)}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function ReportsPage() {
  const { supabase } = await requireStaff();
  const since = new Date(Date.now() - 56 * 864e5);

  const [{ data: jobs }, { data: invoices }] = await Promise.all([
    supabase.from("jobs").select("status, created_at, scheduled_for, utm_source, utm_medium, gclid, source, services(name)").gte("created_at", since.toISOString()),
    supabase.from("invoices").select("amount, status, paid_at, issued_at"),
  ]);
  const j = jobs ?? [];
  const inv = invoices ?? [];

  const count = <T,>(items: T[], key: (t: T) => string) => {
    const m = new Map<string, number>();
    items.forEach((i) => m.set(key(i), (m.get(key(i)) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };

  const byStatus = STATUS_ORDER.map((s) => [STATUS_LABELS[s], j.filter((x) => x.status === s).length] as [string, number]).filter(([, v]) => v > 0);
  const bySource = count(j, (x) => leadSource(x));
  const byService = count(j, (x) => (x.services as unknown as { name: string } | null)?.name ?? "Unclassified");

  // Revenue collected per week, last 8 weeks
  const weeks: [string, number][] = [];
  for (let w = 7; w >= 0; w--) {
    const start = new Date(Date.now() - (w + 1) * 7 * 864e5);
    const end = new Date(Date.now() - w * 7 * 864e5);
    const total = inv
      .filter((i) => i.status === "paid" && i.paid_at && new Date(i.paid_at) >= start && new Date(i.paid_at) < end)
      .reduce((s, i) => s + Number(i.amount), 0);
    weeks.push([start.toLocaleDateString("en-US", { month: "short", day: "numeric" }), total]);
  }

  const scheduled = j.filter((x) => x.scheduled_for);
  const avgHoursToSchedule = scheduled.length
    ? scheduled.reduce((s, x) => s + Math.max(0, new Date(x.scheduled_for!).getTime() - new Date(x.created_at).getTime()), 0) /
      scheduled.length / 36e5
    : 0;
  const adsLeads = j.filter((x) => leadSource(x) === "Google Ads").length;
  const billed = inv.reduce((s, i) => s + Number(i.amount), 0);
  const avgTicket = inv.length ? billed / inv.length : 0;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-semibold">Reports</h1>
        <p className="mt-1 text-sm text-muted">Last 8 weeks. Lead source comes from UTM tags and Google Ads click IDs captured by the chat.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card p-5"><p className="label">Requests</p><p className="font-display text-3xl font-semibold">{j.length}</p></div>
        <div className="card p-5"><p className="label">From Google Ads</p><p className="font-display text-3xl font-semibold">{j.length ? Math.round((adsLeads / j.length) * 100) : 0}%</p></div>
        <div className="card p-5"><p className="label">Avg ticket</p><p className="font-display text-3xl font-semibold">{money(avgTicket)}</p></div>
        <div className="card p-5"><p className="label">Request → appointment</p><p className="font-display text-3xl font-semibold">{avgHoursToSchedule.toFixed(1)}h</p></div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5"><h2 className="mb-4 font-semibold">Revenue collected by week</h2><Bars rows={weeks} format={money} tone="bg-amber" /></section>
        <section className="card p-5"><h2 className="mb-4 font-semibold">Requests by lead source</h2><Bars rows={bySource} /></section>
        <section className="card p-5"><h2 className="mb-4 font-semibold">Requests by service</h2><Bars rows={byService} tone="bg-sky" /></section>
        <section className="card p-5"><h2 className="mb-4 font-semibold">Pipeline by status</h2><Bars rows={byStatus} /></section>
      </div>
    </div>
  );
}
