import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { money, shortDate } from "@/lib/site";
import { markInvoicePaid } from "../actions";

export default async function InvoicesPage() {
  const { supabase } = await requireStaff();
  const { data } = await supabase
    .from("invoices")
    .select("*, jobs(id, job_number, title, customers(full_name))")
    .order("issued_at", { ascending: false });

  const now = new Date();
  const rows = (data ?? []).map((i) => ({ ...i, overdue: i.status === "unpaid" && new Date(i.due_at) < now }));
  const sum = (f: (r: (typeof rows)[number]) => boolean) => rows.filter(f).reduce((s, r) => s + Number(r.amount), 0);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-semibold">Invoices</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-5"><p className="label">Unpaid</p><p className="font-display text-2xl font-semibold">{money(sum((r) => r.status === "unpaid"))}</p></div>
        <div className="card p-5"><p className="label">Overdue</p><p className="font-display text-2xl font-semibold text-rust">{money(sum((r) => r.overdue))}</p></div>
        <div className="card p-5"><p className="label">Collected (all time)</p><p className="font-display text-2xl font-semibold text-pine">{money(sum((r) => r.status === "paid"))}</p></div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3">Invoice</th>
              <th className="px-4 py-3">Job</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Due</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3 font-mono">#{r.invoice_number}</td>
                <td className="px-4 py-3">
                  <Link href={`/dashboard/jobs/${r.jobs?.id}`} className="hover:underline">{r.jobs?.title}</Link>
                </td>
                <td className="px-4 py-3">{r.jobs?.customers?.full_name}</td>
                <td className="px-4 py-3 font-semibold">{money(r.amount)}</td>
                <td className="px-4 py-3 text-muted">{shortDate(r.due_at)}</td>
                <td className="px-4 py-3">
                  {r.status === "paid" ? (
                    <span className="text-pine">Paid</span>
                  ) : r.overdue ? (
                    <span className="font-semibold text-rust">Overdue{r.reminder_count ? ` · ${r.reminder_count} reminder(s)` : ""}</span>
                  ) : (
                    <span>Unpaid</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {r.status === "unpaid" && (
                    <form action={markInvoicePaid}>
                      <input type="hidden" name="invoice_id" value={r.id} />
                      <button className="btn btn-ghost !py-1 text-xs">Mark paid</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="p-6 text-sm text-muted">No invoices yet. They appear when a job is marked completed.</p>}
      </div>
    </div>
  );
}
