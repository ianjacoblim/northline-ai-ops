import { STATUS_LABELS, URGENCY_LABELS } from "@/lib/site";

const statusStyles: Record<string, string> = {
  new: "bg-amber-soft text-[#8a5a12]",
  scheduled: "bg-sky-soft text-sky",
  in_progress: "bg-sky-soft text-sky",
  completed: "bg-pine-soft text-pine",
  invoiced: "bg-pine-soft text-pine",
  paid: "bg-pine text-white",
  cancelled: "bg-line text-muted",
};

const urgencyStyles: Record<string, string> = {
  low: "text-muted",
  normal: "text-ink",
  urgent: "text-[#8a5a12] font-semibold",
  emergency: "text-rust font-semibold",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusStyles[status] ?? ""}`}>
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function UrgencyLabel({ urgency }: { urgency: string }) {
  return (
    <span className={`text-sm ${urgencyStyles[urgency] ?? ""}`}>
      {urgency === "emergency" || urgency === "urgent" ? "● " : ""}
      {URGENCY_LABELS[urgency] ?? urgency}
    </span>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden>
        <rect width="26" height="26" rx="7" fill={light ? "#fff" : "var(--color-pine)"} />
        <path
          d="M6 18V9.5L13 6l7 3.5V18"
          fill="none"
          stroke={light ? "var(--color-pine)" : "#fff"}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M10.5 18v-5h5v5" fill="none" stroke="var(--color-amber)" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      <span className={`font-display text-lg font-semibold ${light ? "text-white" : "text-ink"}`}>Northline</span>
    </span>
  );
}
