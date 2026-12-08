import type { SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

export type AutomationReport = {
  paymentReminders: number;
  staleLeadFollowUps: number;
  delivered: number;
  simulated: number;
  failed: number;
};

const DAY = 24 * 60 * 60 * 1000;
const MAX_REMINDERS = 3;

/**
 * Scheduled automations (status-driven ones live in Postgres triggers):
 *  1. Collections: remind customers about overdue invoices (max 3, 3 days apart).
 *  2. Lead follow-up: nudge new requests that nobody has scheduled after 24h.
 *  3. Delivery: send queued outbox messages (Resend if configured, else simulated).
 */
export async function runAutomations(db: SupabaseClient): Promise<AutomationReport> {
  const report: AutomationReport = { paymentReminders: 0, staleLeadFollowUps: 0, delivered: 0, simulated: 0, failed: 0 };
  const now = Date.now();

  // 1. Overdue invoices
  const { data: overdue } = await db
    .from("invoices")
    .select("id, job_id, amount, due_at, reminder_count, last_reminder_at, jobs(job_number, title, customers(full_name, email, phone))")
    .eq("status", "unpaid")
    .lt("due_at", new Date(now).toISOString())
    .lt("reminder_count", MAX_REMINDERS);

  for (const inv of overdue ?? []) {
    if (inv.last_reminder_at && now - new Date(inv.last_reminder_at).getTime() < 3 * DAY) continue;
    const job = inv.jobs as unknown as { job_number: number; title: string; customers: { full_name: string; email: string | null; phone: string } };
    const first = job.customers.full_name.split(" ")[0];
    const daysLate = Math.floor((now - new Date(inv.due_at).getTime()) / DAY);
    const n = inv.reminder_count + 1;

    await db.from("outbox").insert({
      job_id: inv.job_id,
      invoice_id: inv.id,
      kind: "payment_reminder",
      recipient: job.customers.email ?? job.customers.phone,
      subject: `Reminder ${n} of ${MAX_REMINDERS}: invoice for Job #${job.job_number}`,
      body: `Hi ${first}, a friendly reminder that $${Number(inv.amount).toFixed(2)} for "${job.title}" is ${daysLate} day${daysLate === 1 ? "" : "s"} past due. Reply to this message if you have any questions.`,
    });
    await db
      .from("invoices")
      .update({ reminder_count: n, last_reminder_at: new Date(now).toISOString() })
      .eq("id", inv.id);
    await db.from("job_events").insert({
      job_id: inv.job_id,
      event: "payment_reminder",
      detail: `Automated payment reminder ${n} sent (${daysLate} days overdue)`,
    });
    report.paymentReminders++;
  }

  // 2. New requests nobody has scheduled within 24h
  const { data: stale } = await db
    .from("jobs")
    .select("id, job_number, title, tracking_code, customers(full_name, email, phone), outbox(kind)")
    .eq("status", "new")
    .lt("created_at", new Date(now - DAY).toISOString());

  for (const job of stale ?? []) {
    const kinds = (job.outbox as { kind: string }[] | null)?.map((o) => o.kind) ?? [];
    if (kinds.includes("stale_lead_follow_up")) continue;
    const c = job.customers as unknown as { full_name: string; email: string | null; phone: string };

    await db.from("outbox").insert([
      {
        job_id: job.id,
        kind: "stale_lead_follow_up",
        recipient: c.email ?? c.phone,
        subject: `Still need help with "${job.title}"?`,
        body: `Hi ${c.full_name.split(" ")[0]}, we haven't locked in a time for your request yet. Reply with a window that works and we'll confirm it today. Your tracking code is ${job.tracking_code}.`,
      },
      {
        job_id: job.id,
        kind: "staff_alert",
        recipient: "dispatch",
        subject: `Unscheduled for 24h+: Job #${job.job_number}`,
        body: `"${job.title}" for ${c.full_name} has no appointment yet. Customer was sent a follow-up.`,
      },
    ]);
    await db.from("job_events").insert({
      job_id: job.id,
      event: "follow_up",
      detail: "Automated follow-up: request unscheduled for more than 24 hours",
    });
    report.staleLeadFollowUps++;
  }

  // 3. Deliver the outbox
  const { data: queued } = await db.from("outbox").select("*").eq("status", "queued").order("created_at").limit(50);
  const resendKey = env.resendKey();

  for (const msg of queued ?? []) {
    const canEmail = resendKey && msg.channel === "email" && typeof msg.recipient === "string" && msg.recipient.includes("@");
    if (!canEmail) {
      await db.from("outbox").update({ status: "simulated", sent_at: new Date().toISOString() }).eq("id", msg.id);
      report.simulated++;
      continue;
    }
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: env.emailFrom(), to: msg.recipient, subject: msg.subject, text: msg.body }),
      });
      if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
      await db.from("outbox").update({ status: "sent", sent_at: new Date().toISOString() }).eq("id", msg.id);
      report.delivered++;
    } catch (e) {
      await db
        .from("outbox")
        .update({ status: "failed", error: e instanceof Error ? e.message : String(e) })
        .eq("id", msg.id);
      report.failed++;
    }
  }

  return report;
}
