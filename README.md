# Northline: AI intake & job management for home services

A working prototype of the operations platform a home-services company needs: an AI
agent that books jobs from a chat, a staff dashboard for dispatch, automated invoicing,
collections and follow-ups, and reporting with Google Ads attribution. Think of it as
a lean, AI-first take on tools like Jobber.

**Northline Home Services is a fictional company.** All customer data is demo data.

## What it does

| Area | What's built |
|---|---|
| **AI intake agent** | Claude with tool calling. It asks dispatcher-style follow-up questions, checks the service area, answers pricing and policy questions from a knowledge base (retrieval), confirms a summary, then creates the customer and job. Gives safety guidance for gas, fire and leaks. |
| **Retrieval (RAG)** | Policies live in Postgres with full-text search; the agent must call `search_knowledge` before answering policy/pricing questions, so answers stay grounded. |
| **Customer portal** | `/track/<code>` status page backed by a locked-down Postgres function that returns only non-sensitive fields. |
| **Staff dashboard** | Supabase Auth login, KPIs, jobs board with filters, job detail with AI dispatch summary and full conversation transcript, technician assignment with skill matching, scheduling, pricing. |
| **Automation** | Event-driven (Postgres triggers): confirmation on scheduling, auto-invoice + review request on completion. Scheduled (Vercel Cron): overdue-invoice reminders, 24h unscheduled-lead follow-ups, outbox delivery via Resend (or simulated). |
| **Reporting** | Revenue by week, requests by lead source / service / status, average ticket, request-to-appointment time. |
| **Lead attribution** | The chat captures `utm_*` and `gclid` from the landing URL, so every job is tied to its marketing source (Google Ads, organic, Meta, referral). |

## Architecture

```
Browser ── chat ──▶ /api/chat (Next.js, server) ──▶ Claude (tool use loop)
                         │                              │
                         │   tools: search_knowledge, list_services,
                         │          check_service_area, create_job, lookup_job
                         ▼
                   Supabase Postgres  ◀── staff dashboard (RLS as signed-in user)
                         │
          triggers: status → outbox / invoices        Vercel Cron → /api/cron/automations
```

- **Next.js 15** (App Router, server actions) + **Tailwind CSS 4**
- **Supabase**: Postgres, Auth, Row Level Security
- **Claude API** (`@anthropic-ai/sdk`) with tool/function calling
- **Vercel** hosting + Cron

## Security decisions

- **Row Level Security on every table.** Staff access requires an approved role
  (`admin`/`staff`); new sign-ups land as `pending` with zero data access. The first
  account becomes admin.
- **Server-held transcripts.** The browser sends only the new message; the full
  conversation (including tool calls) is stored server-side, so a client can't inject
  fake assistant or tool messages.
- **Validated tools.** The agent can't create jobs outside the service area, can only
  create one job per conversation, and all inputs are trimmed and length-limited.
- **Least privilege.** The secret key is used only in the agent route and the cron job;
  dashboard actions run as the signed-in user, so RLS applies.
- **Abuse limits** on the public chat: per-IP rate limit, message length cap, and a
  turn cap per conversation.
- The public status lookup is a `security definer` function that exposes only
  non-sensitive fields for an exact tracking code.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in the values
npm run dev
```

Database: run the two files in `supabase/migrations/` (schema, then demo data) in the
Supabase SQL editor, then create a user in Supabase Auth.

## Project layout

```
src/app/page.tsx                 Public site + chat
src/app/api/chat/route.ts        Agent endpoint
src/lib/agent/                   Prompt, tool definitions, tool-use loop
src/lib/automations.ts           Scheduled automations
src/app/api/cron/automations/    Cron endpoint
src/app/dashboard/               Staff dashboard pages and server actions
src/app/track/                   Customer status lookup
supabase/migrations/             Schema, RLS, triggers, demo data
```
