"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff, isApproved } from "@/lib/auth";
import { runAutomations, type AutomationReport } from "@/lib/automations";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";

const STATUSES = ["new", "scheduled", "in_progress", "completed", "invoiced", "paid", "cancelled"];

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}

/** Dispatch update. Runs as the signed-in user, so RLS decides what is allowed. */
export async function updateJob(formData: FormData) {
  const { supabase, profile } = await requireStaff();
  if (!isApproved(profile)) throw new Error("Not authorized");

  const id = String(formData.get("id"));
  const status = String(formData.get("status"));
  const technicianId = String(formData.get("technician_id") || "") || null;
  const scheduledRaw = String(formData.get("scheduled_for") || "");
  const priceRaw = String(formData.get("final_price") || "");
  if (!STATUSES.includes(status)) throw new Error("Invalid status");

  const { data: before } = await supabase.from("jobs").select("technician_id, scheduled_for, status").eq("id", id).single();

  // datetime-local has no timezone; the form posts the browser's offset alongside it.
  const offset = String(formData.get("tz_offset") || "");
  const scheduledFor = scheduledRaw ? new Date(`${scheduledRaw}:00${offset}`).toISOString() : null;

  const { error } = await supabase
    .from("jobs")
    .update({
      status,
      technician_id: technicianId,
      scheduled_for: scheduledFor,
      final_price: priceRaw ? Number(priceRaw) : null,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);

  const notes: string[] = [];
  if (before && before.technician_id !== technicianId) notes.push(technicianId ? "Technician assigned" : "Technician removed");
  if (before && (before.scheduled_for ?? null) !== scheduledFor && scheduledFor) notes.push("Appointment time set");
  if (notes.length) {
    await supabase.from("job_events").insert({ job_id: id, event: "dispatch", detail: notes.join(", "), actor: profile!.email });
  }

  revalidatePath(`/dashboard/jobs/${id}`);
  revalidatePath("/dashboard");
}

export async function markInvoicePaid(formData: FormData) {
  const { supabase, profile } = await requireStaff();
  if (!isApproved(profile)) throw new Error("Not authorized");
  const invoiceId = String(formData.get("invoice_id"));

  const { data: inv, error } = await supabase
    .from("invoices")
    .update({ status: "paid", paid_at: new Date().toISOString() })
    .eq("id", invoiceId)
    .select("job_id")
    .single();
  if (error || !inv) throw new Error(error?.message ?? "Invoice not found");

  await supabase.from("jobs").update({ status: "paid" }).eq("id", inv.job_id);
  await supabase.from("job_events").insert({ job_id: inv.job_id, event: "payment", detail: "Invoice marked paid", actor: profile!.email });

  revalidatePath("/dashboard", "layout");
}

export async function runAutomationsNow(): Promise<AutomationReport> {
  const { profile } = await requireStaff();
  if (!isApproved(profile)) throw new Error("Not authorized");
  const report = await runAutomations(createSupabaseAdminClient());
  revalidatePath("/dashboard", "layout");
  return report;
}
