-- Northline Home Services: core schema
-- Field-service operations: AI intake -> jobs -> scheduling -> invoicing -> follow-ups

-- ─────────────────────────────────────────────────────────────
-- Types
-- ─────────────────────────────────────────────────────────────
create type public.job_status as enum (
  'new', 'scheduled', 'in_progress', 'completed', 'invoiced', 'paid', 'cancelled'
);
create type public.urgency_level as enum ('low', 'normal', 'urgent', 'emergency');

-- ─────────────────────────────────────────────────────────────
-- Staff accounts (linked to Supabase Auth)
-- ─────────────────────────────────────────────────────────────
create table public.staff_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  role text not null default 'pending' check (role in ('admin', 'staff', 'pending')),
  created_at timestamptz not null default now()
);

-- The first account ever created becomes admin; later accounts start as
-- 'pending' and get no data access until an admin promotes them.
create or replace function public.handle_new_staff_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.staff_profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    case when exists (select 1 from public.staff_profiles) then 'pending' else 'admin' end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_staff_user();

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.staff_profiles
    where id = auth.uid() and role in ('admin', 'staff')
  );
$$;

-- ─────────────────────────────────────────────────────────────
-- Reference data
-- ─────────────────────────────────────────────────────────────
create table public.services (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text not null,
  base_price numeric(10, 2) not null,
  price_unit text not null default 'flat',
  est_hours numeric(4, 1),
  active boolean not null default true
);

create table public.service_areas (
  zip text primary key,
  city text not null,
  state text not null,
  active boolean not null default true
);

create table public.technicians (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  skills text[] not null default '{}',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- Customers, jobs, conversations
-- ─────────────────────────────────────────────────────────────
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text,
  address text,
  zip text,
  created_at timestamptz not null default now()
);
create index customers_phone_idx on public.customers (phone);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  job_number bigint generated always as identity (start with 1001),
  tracking_code text not null unique
    default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  customer_id uuid not null references public.customers (id) on delete cascade,
  service_id uuid references public.services (id),
  technician_id uuid references public.technicians (id),
  title text not null,
  description text,
  urgency public.urgency_level not null default 'normal',
  status public.job_status not null default 'new',
  preferred_window text,
  scheduled_for timestamptz,
  estimated_price numeric(10, 2),
  final_price numeric(10, 2),
  ai_summary text,
  source text not null default 'ai_chat',
  utm_source text,
  utm_medium text,
  utm_campaign text,
  gclid text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);
create index jobs_status_idx on public.jobs (status);
create index jobs_created_idx on public.jobs (created_at desc);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references public.jobs (id) on delete set null,
  transcript jsonb not null default '[]'::jsonb,
  attribution jsonb not null default '{}'::jsonb,
  message_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index conversations_job_idx on public.conversations (job_id);

-- ─────────────────────────────────────────────────────────────
-- Billing and automation
-- ─────────────────────────────────────────────────────────────
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number bigint generated always as identity (start with 5001),
  job_id uuid not null unique references public.jobs (id) on delete cascade,
  amount numeric(10, 2) not null,
  status text not null default 'unpaid' check (status in ('unpaid', 'paid', 'void')),
  issued_at timestamptz not null default now(),
  due_at timestamptz not null default now() + interval '7 days',
  paid_at timestamptz,
  reminder_count int not null default 0,
  last_reminder_at timestamptz
);

create table public.outbox (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references public.jobs (id) on delete cascade,
  invoice_id uuid references public.invoices (id) on delete cascade,
  kind text not null check (kind in (
    'request_received', 'confirmation', 'invoice', 'payment_reminder',
    'review_request', 'stale_lead_follow_up', 'staff_alert'
  )),
  channel text not null default 'email' check (channel in ('email', 'sms')),
  recipient text,
  subject text not null,
  body text not null,
  status text not null default 'queued' check (status in ('queued', 'sent', 'simulated', 'failed')),
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index outbox_status_idx on public.outbox (status);

create table public.job_events (
  id bigint generated always as identity primary key,
  job_id uuid not null references public.jobs (id) on delete cascade,
  event text not null,
  detail text,
  actor text not null default 'system',
  created_at timestamptz not null default now()
);
create index job_events_job_idx on public.job_events (job_id, created_at);

-- ─────────────────────────────────────────────────────────────
-- Knowledge base for the AI agent (full-text retrieval)
-- ─────────────────────────────────────────────────────────────
create table public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  content text not null,
  fts tsvector generated always as (
    to_tsvector('english', title || ' ' || category || ' ' || content)
  ) stored
);
create index knowledge_fts_idx on public.knowledge_chunks using gin (fts);

-- Ranked keyword retrieval. Words are OR-ed so conversational questions still match.
create or replace function public.search_knowledge(query text, match_count int default 4)
returns table (id uuid, title text, category text, content text, rank real)
language sql
stable
set search_path = public
as $$
  with q as (
    select array_to_string(
      array(select distinct lexeme from unnest(to_tsvector('english', coalesce(query, '')))),
      ' | '
    ) as terms
  )
  select k.id, k.title, k.category, k.content, ts_rank(k.fts, to_tsquery('english', q.terms)) as rank
  from public.knowledge_chunks k, q
  where q.terms <> '' and k.fts @@ to_tsquery('english', q.terms)
  order by rank desc
  limit greatest(1, least(match_count, 8));
$$;

-- Public, read-only job status lookup for customers (no account needed).
-- Returns only non-sensitive fields, and only for an exact tracking code.
create or replace function public.get_job_status(code text)
returns table (
  job_number bigint, title text, status public.job_status, urgency public.urgency_level,
  preferred_window text, scheduled_for timestamptz, technician_first_name text,
  created_at timestamptz, updated_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select j.job_number, j.title, j.status, j.urgency, j.preferred_window, j.scheduled_for,
         split_part(t.name, ' ', 1), j.created_at, j.updated_at
  from public.jobs j
  left join public.technicians t on t.id = j.technician_id
  where j.tracking_code = upper(trim(code));
$$;

-- ─────────────────────────────────────────────────────────────
-- Event-driven automation (runs inside the database on status changes)
-- ─────────────────────────────────────────────────────────────
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger jobs_touch_updated_at
  before update on public.jobs
  for each row execute function public.touch_updated_at();

create or replace function public.on_job_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.customers%rowtype;
  inv_id uuid;
  amount numeric(10, 2);
begin
  if new.status = old.status then
    return new;
  end if;

  select * into c from public.customers where id = new.customer_id;

  insert into public.job_events (job_id, event, detail)
  values (new.id, 'status_changed', old.status || ' → ' || new.status);

  if new.status = 'scheduled' then
    insert into public.outbox (job_id, kind, recipient, subject, body)
    values (
      new.id, 'confirmation', coalesce(c.email, c.phone),
      'Your Northline visit is scheduled (Job #' || new.job_number || ')',
      'Hi ' || split_part(c.full_name, ' ', 1) || ', your visit for "' || new.title || '" is scheduled'
        || coalesce(' for ' || to_char(new.scheduled_for at time zone 'America/New_York', 'Dy Mon DD, HH12:MI AM'), '')
        || '. Track it any time with code ' || new.tracking_code || '.'
    );

  elsif new.status = 'completed' then
    new.completed_at := coalesce(new.completed_at, now());
    amount := coalesce(new.final_price, new.estimated_price, 0);

    insert into public.invoices (job_id, amount)
    values (new.id, amount)
    on conflict (job_id) do nothing
    returning id into inv_id;

    if inv_id is not null then
      new.status := 'invoiced';
      insert into public.outbox (job_id, invoice_id, kind, recipient, subject, body)
      values (
        new.id, inv_id, 'invoice', coalesce(c.email, c.phone),
        'Invoice for Job #' || new.job_number,
        'Hi ' || split_part(c.full_name, ' ', 1) || ', thanks for choosing Northline. Your invoice for "'
          || new.title || '" is $' || to_char(amount, 'FM999,990.00') || ', due within 7 days.'
      );
      insert into public.outbox (job_id, kind, recipient, subject, body)
      values (
        new.id, 'review_request', coalesce(c.email, c.phone),
        'How did we do?',
        'Hi ' || split_part(c.full_name, ' ', 1) || ', how was your Northline visit? Reply with a 1–5 rating, it helps our quality team.'
      );
      insert into public.job_events (job_id, event, detail)
      values (new.id, 'invoice_created', 'Invoice auto-generated for $' || to_char(amount, 'FM999,990.00'));
    end if;
  end if;

  return new;
end;
$$;

create trigger jobs_status_change
  before update of status on public.jobs
  for each row execute function public.on_job_status_change();

-- ─────────────────────────────────────────────────────────────
-- Row Level Security
-- Staff (admin/staff role) get full access; the public gets only reference data.
-- The AI agent writes through the server with the service role key.
-- ─────────────────────────────────────────────────────────────
alter table public.staff_profiles enable row level security;
alter table public.services enable row level security;
alter table public.service_areas enable row level security;
alter table public.technicians enable row level security;
alter table public.customers enable row level security;
alter table public.jobs enable row level security;
alter table public.conversations enable row level security;
alter table public.invoices enable row level security;
alter table public.outbox enable row level security;
alter table public.job_events enable row level security;
alter table public.knowledge_chunks enable row level security;

create policy "staff read own profile" on public.staff_profiles
  for select to authenticated using (id = auth.uid() or public.is_staff());

create policy "public read services" on public.services
  for select to anon, authenticated using (active);
create policy "staff manage services" on public.services
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "public read service areas" on public.service_areas
  for select to anon, authenticated using (true);
create policy "staff manage service areas" on public.service_areas
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "public read knowledge" on public.knowledge_chunks
  for select to anon, authenticated using (true);
create policy "staff manage knowledge" on public.knowledge_chunks
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "staff manage technicians" on public.technicians
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff manage customers" on public.customers
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff manage jobs" on public.jobs
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff manage conversations" on public.conversations
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff manage invoices" on public.invoices
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff manage outbox" on public.outbox
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff manage job events" on public.job_events
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

revoke execute on function public.get_job_status(text) from public;
grant execute on function public.get_job_status(text) to anon, authenticated;
grant execute on function public.search_knowledge(text, int) to anon, authenticated, service_role;
