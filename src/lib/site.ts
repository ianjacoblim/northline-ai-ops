export const site = {
  name: "Northline Home Services",
  short: "Northline",
  phone: "(919) 555-0100",
  // Shown in the footer of the public page. Change to your name and links.
  builtBy: "Ian",
  builtByUrl: "https://helloandbuild.com",
};

export const STATUS_LABELS: Record<string, string> = {
  new: "New",
  scheduled: "Scheduled",
  in_progress: "In progress",
  completed: "Completed",
  invoiced: "Invoiced",
  paid: "Paid",
  cancelled: "Cancelled",
};

export const STATUS_ORDER = ["new", "scheduled", "in_progress", "completed", "invoiced", "paid", "cancelled"];

export const URGENCY_LABELS: Record<string, string> = {
  low: "Low",
  normal: "Normal",
  urgent: "Urgent",
  emergency: "Emergency",
};

export function money(v: number | string | null | undefined) {
  const n = Number(v ?? 0);
  return n.toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function shortDate(v: string | null | undefined) {
  if (!v) return "—";
  return new Date(v).toLocaleString("en-US", {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Maps a job's attribution to a readable lead source. */
export function leadSource(j: { utm_source?: string | null; utm_medium?: string | null; gclid?: string | null; source?: string | null }) {
  if (j.gclid || (j.utm_source === "google" && j.utm_medium === "cpc")) return "Google Ads";
  if (j.utm_source === "google") return "Google organic";
  if (j.utm_source === "facebook") return "Meta ads";
  if (j.utm_source === "referral") return "Referral";
  if (j.utm_source) return j.utm_source;
  return "Direct";
}
