import type Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";

export type Attribution = {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  gclid?: string;
};

export type ToolContext = {
  db: SupabaseClient;
  conversationId: string;
  attribution: Attribution;
};

export type ToolOutcome = {
  result: unknown;
  /** Set when the tool created a job, so the chat UI can show a confirmation card. */
  createdJob?: { job_number: number; tracking_code: string; title: string };
};

// ─────────────────────────────────────────────────────────────
// Tool definitions the model sees
// ─────────────────────────────────────────────────────────────
export const toolDefinitions: Anthropic.Messages.Tool[] = [
  {
    name: "search_knowledge",
    description:
      "Search Northline's knowledge base (pricing rules, trip fee, hours, emergency policy, warranty, cancellation, payment, what we don't do, membership). Always call this before answering any question about policy or pricing, and answer only from what it returns.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "The customer's question in plain words." },
      },
      required: ["query"],
    },
  },
  {
    name: "list_services",
    description:
      "List the services Northline offers with their codes, base prices and price units. Use it to pick the right service_code for a job and to quote starting prices.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "check_service_area",
    description: "Check whether a 5-digit US ZIP code is inside Northline's service area.",
    input_schema: {
      type: "object",
      properties: { zip: { type: "string", description: "5-digit ZIP code" } },
      required: ["zip"],
    },
  },
  {
    name: "create_job",
    description:
      "Create the customer record and the service job once you have every required detail AND the customer has confirmed your summary. Only call this once per conversation.",
    input_schema: {
      type: "object",
      properties: {
        full_name: { type: "string" },
        phone: { type: "string", description: "Customer phone number" },
        email: { type: "string", description: "Optional email address" },
        address: { type: "string", description: "Street address" },
        zip: { type: "string", description: "5-digit ZIP code (must be in the service area)" },
        service_code: { type: "string", description: "Best matching code from list_services" },
        title: { type: "string", description: "Short job title, e.g. 'Kitchen sink leak'" },
        description: { type: "string", description: "The problem in the customer's own words" },
        urgency: { type: "string", enum: ["low", "normal", "urgent", "emergency"] },
        preferred_window: { type: "string", description: "Customer's preferred day/time window" },
        ai_summary: {
          type: "string",
          description: "One or two sentences for the dispatcher: likely cause, risks, anything to bring.",
        },
      },
      required: [
        "full_name", "phone", "address", "zip", "service_code",
        "title", "description", "urgency", "preferred_window", "ai_summary",
      ],
    },
  },
  {
    name: "lookup_job",
    description: "Look up the status of an existing job by its 8-character tracking code.",
    input_schema: {
      type: "object",
      properties: { tracking_code: { type: "string" } },
      required: ["tracking_code"],
    },
  },
];

// ─────────────────────────────────────────────────────────────
// Tool implementations (server-side, validated)
// ─────────────────────────────────────────────────────────────
const clean = (v: unknown, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const zipOk = (zip: string) => /^\d{5}$/.test(zip);

export async function runTool(
  name: string,
  input: Record<string, unknown>,
  ctx: ToolContext,
): Promise<ToolOutcome> {
  const { db } = ctx;

  switch (name) {
    case "search_knowledge": {
      const { data, error } = await db.rpc("search_knowledge", { query: clean(input.query), match_count: 3 });
      if (error) return { result: { error: "Knowledge search failed." } };
      if (!data?.length) return { result: { matches: [], note: "No matching policy found. Say you will check with the team." } };
      return {
        result: {
          matches: data.map((d: { title: string; content: string }) => ({ title: d.title, content: d.content })),
        },
      };
    }

    case "list_services": {
      const { data, error } = await db
        .from("services")
        .select("code, name, description, base_price, price_unit")
        .eq("active", true)
        .order("name");
      if (error) return { result: { error: "Could not load services." } };
      return { result: { services: data } };
    }

    case "check_service_area": {
      const zip = clean(input.zip, 10);
      if (!zipOk(zip)) return { result: { in_area: false, reason: "Not a valid 5-digit ZIP." } };
      const { data } = await db.from("service_areas").select("city, state").eq("zip", zip).eq("active", true).maybeSingle();
      return { result: data ? { in_area: true, city: data.city, state: data.state } : { in_area: false } };
    }

    case "create_job": {
      const zip = clean(input.zip, 10);
      const phone = clean(input.phone, 40);
      const fullName = clean(input.full_name, 120);
      if (!fullName || !phone) return { result: { error: "Name and phone are required." } };
      if (!zipOk(zip)) return { result: { error: "Invalid ZIP code." } };

      const { data: area } = await db.from("service_areas").select("zip").eq("zip", zip).eq("active", true).maybeSingle();
      if (!area) return { result: { error: "ZIP is outside the service area. Do not create the job." } };

      // One job per conversation: protects against duplicate tool calls.
      const { data: convo } = await db.from("conversations").select("job_id").eq("id", ctx.conversationId).single();
      if (convo?.job_id) return { result: { error: "A job was already created in this conversation." } };

      const { data: service } = await db
        .from("services")
        .select("id, base_price")
        .eq("code", clean(input.service_code, 60))
        .maybeSingle();

      // Reuse the customer if this phone number has booked before.
      const { data: existing } = await db.from("customers").select("id").eq("phone", phone).limit(1).maybeSingle();
      let customerId = existing?.id as string | undefined;
      if (!customerId) {
        const { data: created, error } = await db
          .from("customers")
          .insert({ full_name: fullName, phone, email: clean(input.email, 160) || null, address: clean(input.address, 200), zip })
          .select("id")
          .single();
        if (error || !created) return { result: { error: "Could not save customer." } };
        customerId = created.id;
      }

      const urgency = ["low", "normal", "urgent", "emergency"].includes(String(input.urgency))
        ? String(input.urgency)
        : "normal";

      const { data: job, error: jobError } = await db
        .from("jobs")
        .insert({
          customer_id: customerId,
          service_id: service?.id ?? null,
          title: clean(input.title, 120) || "Service request",
          description: clean(input.description, 2000),
          urgency,
          preferred_window: clean(input.preferred_window, 120),
          estimated_price: service?.base_price ?? null,
          ai_summary: clean(input.ai_summary, 1000),
          source: "ai_chat",
          utm_source: ctx.attribution.utm_source ?? null,
          utm_medium: ctx.attribution.utm_medium ?? null,
          utm_campaign: ctx.attribution.utm_campaign ?? null,
          gclid: ctx.attribution.gclid ?? null,
        })
        .select("id, job_number, tracking_code, title")
        .single();
      if (jobError || !job) return { result: { error: "Could not create the job." } };

      await Promise.all([
        db.from("conversations").update({ job_id: job.id }).eq("id", ctx.conversationId),
        db.from("job_events").insert({
          job_id: job.id,
          event: "created",
          detail: `Job created by AI intake agent (urgency: ${urgency})`,
          actor: "ai_agent",
        }),
        db.from("outbox").insert({
          job_id: job.id,
          kind: "request_received",
          recipient: clean(input.email, 160) || phone,
          subject: `We got your request (Job #${job.job_number})`,
          body: `Hi ${fullName.split(" ")[0]}, we received your request for "${job.title}". Track it with code ${job.tracking_code}.`,
        }),
        urgency === "emergency" || urgency === "urgent"
          ? db.from("outbox").insert({
              job_id: job.id,
              kind: "staff_alert",
              recipient: "dispatch",
              subject: `${urgency.toUpperCase()}: ${job.title} (Job #${job.job_number})`,
              body: `New ${urgency} job from ${fullName}, ${phone}. ${clean(input.ai_summary, 500)}`,
            })
          : Promise.resolve(),
      ]);

      return {
        result: { ok: true, job_number: job.job_number, tracking_code: job.tracking_code },
        createdJob: { job_number: job.job_number, tracking_code: job.tracking_code, title: job.title },
      };
    }

    case "lookup_job": {
      const { data } = await db.rpc("get_job_status", { code: clean(input.tracking_code, 20) });
      if (!data?.length) return { result: { found: false } };
      return { result: { found: true, job: data[0] } };
    }

    default:
      return { result: { error: `Unknown tool ${name}` } };
  }
}
