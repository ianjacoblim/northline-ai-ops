"use client";

import { useMemo } from "react";
import { updateJob } from "@/app/dashboard/actions";
import { STATUS_LABELS, STATUS_ORDER } from "@/lib/site";

type Props = {
  job: { id: string; status: string; technician_id: string | null; scheduled_for: string | null; final_price: number | null; estimated_price: number | null };
  technicians: { id: string; name: string; skills: string[] }[];
  serviceCode: string | null;
};

function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function browserOffset() {
  const m = -new Date().getTimezoneOffset();
  const sign = m >= 0 ? "+" : "-";
  const abs = Math.abs(m);
  return `${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
}

export function DispatchForm({ job, technicians, serviceCode }: Props) {
  const tz = useMemo(() => (typeof window === "undefined" ? "+00:00" : browserOffset()), []);
  const sorted = [...technicians].sort(
    (a, b) => Number(b.skills.includes(serviceCode ?? "")) - Number(a.skills.includes(serviceCode ?? "")),
  );

  return (
    <form action={updateJob} className="space-y-4">
      <input type="hidden" name="id" value={job.id} />
      <input type="hidden" name="tz_offset" value={tz} suppressHydrationWarning />
      <div>
        <label className="label" htmlFor="status">Status</label>
        <select id="status" name="status" defaultValue={job.status} className="input">
          {STATUS_ORDER.map((s) => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
        </select>
        <p className="mt-1 text-xs text-muted">Setting “Completed” auto-creates the invoice and review request.</p>
      </div>
      <div>
        <label className="label" htmlFor="technician_id">Technician</label>
        <select id="technician_id" name="technician_id" defaultValue={job.technician_id ?? ""} className="input">
          <option value="">Unassigned</option>
          {sorted.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}{t.skills.includes(serviceCode ?? "") ? " ✓ skill match" : ""}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="scheduled_for">Appointment</label>
        <input
          id="scheduled_for"
          name="scheduled_for"
          type="datetime-local"
          defaultValue={toLocalInput(job.scheduled_for)}
          className="input"
          suppressHydrationWarning
        />
      </div>
      <div>
        <label className="label" htmlFor="final_price">Final price (USD)</label>
        <input
          id="final_price"
          name="final_price"
          type="number"
          step="0.01"
          min="0"
          defaultValue={job.final_price ?? ""}
          placeholder={job.estimated_price ? `Estimate ${job.estimated_price}` : ""}
          className="input"
        />
      </div>
      <button className="btn btn-primary w-full">Save changes</button>
    </form>
  );
}
