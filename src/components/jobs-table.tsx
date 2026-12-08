import Link from "next/link";
import { StatusBadge, UrgencyLabel } from "@/components/badges";
import { leadSource, shortDate } from "@/lib/site";

export type JobRow = {
  id: string;
  job_number: number;
  title: string;
  status: string;
  urgency: string;
  created_at: string;
  scheduled_for: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  gclid: string | null;
  source: string | null;
  customers: { full_name: string; zip: string | null } | null;
  technicians: { name: string } | null;
};

export const JOB_SELECT =
  "id, job_number, title, status, urgency, created_at, scheduled_for, utm_source, utm_medium, gclid, source, customers(full_name, zip), technicians(name)";

export function JobsTable({ jobs, empty = "No jobs yet." }: { jobs: JobRow[]; empty?: string }) {
  if (!jobs.length) return <p className="card p-6 text-sm text-muted">{empty}</p>;
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-line text-xs uppercase tracking-wider text-muted">
          <tr>
            <th className="px-4 py-3 font-semibold">Job</th>
            <th className="px-4 py-3 font-semibold">Customer</th>
            <th className="px-4 py-3 font-semibold">Urgency</th>
            <th className="px-4 py-3 font-semibold">Status</th>
            <th className="px-4 py-3 font-semibold">Technician</th>
            <th className="px-4 py-3 font-semibold">Source</th>
            <th className="px-4 py-3 font-semibold">Requested</th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((j) => (
            <tr key={j.id} className="border-b border-line last:border-0 hover:bg-paper/60">
              <td className="px-4 py-3">
                <Link href={`/dashboard/jobs/${j.id}`} className="font-semibold hover:underline">
                  {j.title}
                </Link>
                <p className="font-mono text-xs text-muted">#{j.job_number}</p>
              </td>
              <td className="px-4 py-3">
                {j.customers?.full_name}
                <p className="text-xs text-muted">{j.customers?.zip}</p>
              </td>
              <td className="px-4 py-3"><UrgencyLabel urgency={j.urgency} /></td>
              <td className="px-4 py-3"><StatusBadge status={j.status} /></td>
              <td className="px-4 py-3">{j.technicians?.name ?? <span className="text-muted">Unassigned</span>}</td>
              <td className="px-4 py-3 text-muted">{leadSource(j)}</td>
              <td className="px-4 py-3 text-muted">{shortDate(j.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
