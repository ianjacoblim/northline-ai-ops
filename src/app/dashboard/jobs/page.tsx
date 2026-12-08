import Link from "next/link";
import { JobsTable, JOB_SELECT, type JobRow } from "@/components/jobs-table";
import { requireStaff } from "@/lib/auth";
import { STATUS_LABELS, STATUS_ORDER } from "@/lib/site";

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const { status, q } = await searchParams;
  const { supabase } = await requireStaff();

  let query = supabase.from("jobs").select(JOB_SELECT).order("created_at", { ascending: false }).limit(200);
  if (status && STATUS_ORDER.includes(status)) query = query.eq("status", status);
  if (q) query = query.ilike("title", `%${q.replace(/[%_]/g, "")}%`);
  const { data } = await query;

  const tabs = [{ key: "", label: "All" }, ...STATUS_ORDER.map((s) => ({ key: s, label: STATUS_LABELS[s] }))];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-3xl font-semibold">Jobs</h1>
        <form className="flex gap-2">
          {status && <input type="hidden" name="status" value={status} />}
          <input name="q" defaultValue={q} placeholder="Search titles…" className="input w-56" />
          <button className="btn btn-ghost">Search</button>
        </form>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((t) => {
          const active = (status ?? "") === t.key;
          return (
            <Link
              key={t.key || "all"}
              href={t.key ? `/dashboard/jobs?status=${t.key}` : "/dashboard/jobs"}
              className={`rounded-full px-3 py-1.5 text-sm ${active ? "bg-pine text-white" : "border border-line bg-card hover:border-pine"}`}
            >
              {t.label}
            </Link>
          );
        })}
      </div>
      <JobsTable jobs={(data ?? []) as unknown as JobRow[]} empty="No jobs match this filter." />
    </div>
  );
}
