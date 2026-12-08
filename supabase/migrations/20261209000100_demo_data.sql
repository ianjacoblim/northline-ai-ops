-- Northline Home Services: demo data (fictional company, people and contact details)

insert into public.services (code, name, description, base_price, price_unit, est_hours) values
  ('plumbing_repair',   'Plumbing repair',        'Leaks, running toilets, clogged drains, faucet and fixture replacement.', 145.00, 'flat + parts', 1.5),
  ('electrical_minor',  'Minor electrical',       'Outlets, switches, light fixtures, ceiling fans. No panel or service upgrades.', 135.00, 'flat + parts', 1.5),
  ('hvac_tuneup',       'HVAC tune-up',           'Seasonal AC or furnace check, filter change, coil cleaning, performance report.', 129.00, 'flat', 1.5),
  ('hvac_repair',       'HVAC diagnosis & repair','No cooling or heating, strange noises, leaks from the unit. Diagnosis fee applies to the repair.', 99.00, 'diagnosis', 2.0),
  ('drywall_paint',     'Drywall & paint patch',  'Holes, cracks, water-stain repair, texture matching and touch-up paint.', 175.00, 'flat per area', 3.0),
  ('appliance_install', 'Appliance install',      'Dishwasher, range hood, washer/dryer, garbage disposal installation.', 160.00, 'flat', 2.0),
  ('carpentry',         'Doors & carpentry',      'Sticking doors, trim, cabinet hinges, small deck board repairs.', 85.00, 'per hour', 2.0),
  ('handyman_hour',     'General handyman',       'Mounting, assembly, caulking, small fixes. Billed hourly, 1-hour minimum.', 75.00, 'per hour', 1.0);

insert into public.service_areas (zip, city, state) values
  ('27601', 'Raleigh', 'NC'), ('27603', 'Raleigh', 'NC'), ('27604', 'Raleigh', 'NC'),
  ('27605', 'Raleigh', 'NC'), ('27606', 'Raleigh', 'NC'), ('27607', 'Raleigh', 'NC'),
  ('27608', 'Raleigh', 'NC'), ('27609', 'Raleigh', 'NC'), ('27612', 'Raleigh', 'NC'),
  ('27615', 'Raleigh', 'NC'), ('27511', 'Cary', 'NC'),    ('27513', 'Cary', 'NC'),
  ('27518', 'Cary', 'NC'),    ('27519', 'Cary', 'NC'),    ('27560', 'Morrisville', 'NC'),
  ('27587', 'Wake Forest', 'NC');

insert into public.technicians (name, phone, skills) values
  ('Marcus Bell',   '(919) 555-0141', array['plumbing_repair', 'appliance_install', 'handyman_hour']),
  ('Dana Ortiz',    '(919) 555-0142', array['electrical_minor', 'hvac_tuneup', 'hvac_repair']),
  ('Sam Whitfield', '(919) 555-0143', array['drywall_paint', 'carpentry', 'handyman_hour']),
  ('Priya Raman',   '(919) 555-0144', array['hvac_repair', 'hvac_tuneup', 'electrical_minor']);

insert into public.knowledge_chunks (title, category, content) values
  ('Pricing and trip fee', 'pricing',
   'Every visit includes a $49 trip fee, which is waived when the customer approves the repair. Flat-rate services are quoted before work starts. Parts are billed at cost plus 15%. Hourly services have a 1-hour minimum and are billed in 30-minute increments after that.'),
  ('Business hours', 'hours',
   'Regular hours are Monday to Friday 8am to 6pm and Saturday 9am to 2pm, Eastern Time. Appointment windows are 8–11am, 11am–2pm and 2–5pm. Same-day appointments are available when a technician is free.'),
  ('Emergency service', 'emergency',
   'Emergency service (active water leaks, no heat below 40°F, no cooling above 90°F, or loss of power to part of the home) is available 7 days a week from 7am to 10pm with a $95 after-hours surcharge. If you smell gas, leave the home and call 911 or your gas utility first; we do not work on gas lines. For sparking outlets or burning smells, switch off the breaker if it is safe and call 911 if there is smoke or fire.'),
  ('Service area', 'service_area',
   'We serve Raleigh, Cary, Morrisville and Wake Forest, North Carolina. Customers outside these ZIP codes can join a waitlist, and we will contact them when we expand to their area.'),
  ('Warranty', 'warranty',
   'Labor is guaranteed for 90 days. If the same issue returns within 90 days, we come back at no labor charge. Parts carry the manufacturer warranty.'),
  ('Cancellation and rescheduling', 'policy',
   'Appointments can be rescheduled or cancelled free of charge up to 2 hours before the arrival window. Later cancellations, or no access to the home at arrival, incur the $49 trip fee.'),
  ('Payment methods', 'billing',
   'We accept all major credit and debit cards, ACH bank transfer and checks. Invoices are emailed after the job is completed and are due within 7 days. We send friendly reminders for unpaid invoices.'),
  ('What we do not do', 'scope',
   'We do not handle gas line work, roofing, foundation repairs, electrical panel replacement or service upgrades, mold remediation, or work that requires a structural permit. We are happy to refer a licensed specialist.'),
  ('Licensing and insurance', 'company',
   'Northline Home Services is a fictional demo company. In the demo story, all technicians are background-checked, and the company carries general liability insurance.'),
  ('What to prepare before a visit', 'visit',
   'Please clear access to the work area, secure pets, and have photos of the problem ready if you can. For leaks, turn off the water supply valve to the fixture or the main shutoff to limit damage.'),
  ('HVAC maintenance plan', 'membership',
   'The Comfort Club plan costs $15 per month and includes two HVAC tune-ups per year, priority scheduling, no trip fees, and 10% off repairs.');

-- Sample customers and jobs across the whole lifecycle, spread over the last 4 weeks.
with c as (
  insert into public.customers (full_name, phone, email, address, zip, created_at) values
    ('Alicia Moreno',   '(919) 555-0101', 'alicia.moreno@example.com',   '412 Oberlin Rd',        '27605', now() - interval '26 days'),
    ('Ben Okafor',      '(919) 555-0102', 'ben.okafor@example.com',      '88 Glenwood Ave',       '27603', now() - interval '24 days'),
    ('Chloe Nguyen',    '(919) 555-0103', 'chloe.nguyen@example.com',    '1500 Kildaire Farm Rd', '27511', now() - interval '21 days'),
    ('David Hartman',   '(919) 555-0104', null,                          '23 Wade Ave',           '27607', now() - interval '18 days'),
    ('Erin Castillo',   '(919) 555-0105', 'erin.castillo@example.com',   '901 Six Forks Rd',      '27609', now() - interval '15 days'),
    ('Farid Haddad',    '(919) 555-0106', 'farid.haddad@example.com',    '77 Chapel Hill Rd',     '27560', now() - interval '12 days'),
    ('Grace Lindqvist', '(919) 555-0107', 'grace.l@example.com',         '310 White St',          '27587', now() - interval '9 days'),
    ('Hector Ruiz',     '(919) 555-0108', 'hector.ruiz@example.com',     '45 Tryon Rd',           '27606', now() - interval '6 days'),
    ('Imani Brooks',    '(919) 555-0109', 'imani.brooks@example.com',    '1220 Lake Boone Trl',   '27608', now() - interval '3 days'),
    ('Jonah Kessler',   '(919) 555-0110', 'jonah.k@example.com',         '64 Harrison Ave',       '27513', now() - interval '1 day')
  returning id, full_name, created_at
)
insert into public.jobs (
  customer_id, service_id, technician_id, title, description, urgency, status,
  preferred_window, scheduled_for, estimated_price, final_price, ai_summary,
  source, utm_source, utm_medium, utm_campaign, gclid, created_at, completed_at
)
select c.id, s.id, t.id, v.title, v.description, v.urgency::public.urgency_level, v.status::public.job_status,
       v.preferred_window, v.scheduled_for, v.estimated_price, v.final_price, v.ai_summary,
       'ai_chat', v.utm_source, v.utm_medium, v.utm_campaign, v.gclid, c.created_at, v.completed_at
from c
join (values
  ('Alicia Moreno', 'plumbing_repair', 'Marcus Bell', 'Kitchen sink leak under cabinet',
   'Slow drip from the P-trap, cabinet floor is getting soft.', 'urgent', 'paid',
   'Morning', now() - interval '25 days', 145.00, 182.50,
   'Active slow leak under kitchen sink at P-trap; possible cabinet water damage. Customer prefers mornings.',
   'google', 'cpc', 'plumbing-raleigh', 'demo-gclid-001', now() - interval '25 days'),
  ('Ben Okafor', 'hvac_repair', 'Dana Ortiz', 'AC blowing warm air',
   'Upstairs unit runs but air is warm. Unit is about 12 years old.', 'urgent', 'paid',
   'Afternoon', now() - interval '23 days', 99.00, 340.00,
   'Upstairs AC running but not cooling; 12-year-old unit. Likely refrigerant or capacitor issue.',
   'google', 'cpc', 'hvac-emergency', 'demo-gclid-002', now() - interval '23 days'),
  ('Chloe Nguyen', 'drywall_paint', 'Sam Whitfield', 'Patch two holes in hallway',
   'Two doorknob-sized holes, needs texture match and paint.', 'low', 'invoiced',
   'Any weekday', now() - interval '19 days', 175.00, 175.00,
   'Two small drywall holes in hallway; texture match and repaint. No urgency.',
   'google', 'organic', null, null, now() - interval '19 days'),
  ('David Hartman', 'electrical_minor', 'Dana Ortiz', 'Replace 3 dead outlets in garage',
   'Outlets stopped working, GFCI reset did not help.', 'normal', 'invoiced',
   'Saturday morning', now() - interval '16 days', 135.00, 210.00,
   'Three garage outlets dead after GFCI reset attempt; check GFCI chain and replace outlets.',
   'referral', null, null, null, now() - interval '16 days'),
  ('Erin Castillo', 'appliance_install', 'Marcus Bell', 'Install new dishwasher',
   'Dishwasher already purchased, old one needs removal.', 'normal', 'in_progress',
   '11am–2pm', now() - interval '2 hours', 160.00, 160.00,
   'Swap old dishwasher for customer-supplied unit; haul away old one.',
   'google', 'cpc', 'appliance-install', 'demo-gclid-003', null),
  ('Farid Haddad', 'hvac_tuneup', 'Priya Raman', 'Furnace tune-up before winter',
   'Wants a check before it gets cold, also asked about the Comfort Club.', 'low', 'scheduled',
   '8–11am', now() + interval '2 days', 129.00, null,
   'Seasonal furnace tune-up; interested in Comfort Club membership (upsell opportunity).',
   'facebook', 'paid_social', 'fall-tuneup', null, null),
  ('Grace Lindqvist', 'carpentry', 'Sam Whitfield', 'Front door sticking',
   'Door drags at the top corner since the weather changed.', 'normal', 'in_progress',
   '2–5pm', now(), 85.00, null,
   'Exterior front door binding at top latch corner; likely hinge adjustment or planing.',
   'google', 'cpc', 'handyman-raleigh', 'demo-gclid-004', null),
  ('Hector Ruiz', 'plumbing_repair', null, 'Toilet keeps running',
   'Upstairs toilet runs every few minutes.', 'normal', 'new',
   'Weekday afternoon', null, 145.00, null,
   'Upstairs toilet cycling every few minutes; probably flapper or fill valve.',
   'google', 'cpc', 'plumbing-raleigh', 'demo-gclid-005', null),
  ('Imani Brooks', 'hvac_repair', null, 'Heat pump making grinding noise',
   'Loud grinding from outdoor unit when it starts.', 'urgent', 'new',
   'ASAP', null, 99.00, null,
   'Outdoor heat pump grinding on startup; possible fan motor bearing failure. Urgent.',
   'google', 'organic', null, null, null),
  ('Jonah Kessler', 'handyman_hour', null, 'Mount TV and two shelves',
   '65-inch TV on drywall, two floating shelves.', 'low', 'new',
   'Saturday', null, 150.00, null,
   'Mount 65" TV on drywall (find studs) plus two floating shelves; ~2 hours.',
   'direct', null, null, null, null)
) as v(customer_name, service_code, tech_name, title, description, urgency, status,
       preferred_window, scheduled_for, estimated_price, final_price, ai_summary,
       utm_source, utm_medium, utm_campaign, gclid, completed_at)
  on v.customer_name = c.full_name
join public.services s on s.code = v.service_code
left join public.technicians t on t.name = v.tech_name;

-- Invoices for finished jobs (inserted directly so the demo has billing history).
insert into public.invoices (job_id, amount, status, issued_at, due_at, paid_at, reminder_count)
select j.id, j.final_price,
       case when j.status = 'paid' then 'paid' else 'unpaid' end,
       j.completed_at, j.completed_at + interval '7 days',
       case when j.status = 'paid' then j.completed_at + interval '3 days' end,
       0
from public.jobs j
where j.status in ('paid', 'invoiced');

insert into public.job_events (job_id, event, detail, actor, created_at)
select j.id, 'created', 'Job created by AI intake agent', 'ai_agent', j.created_at
from public.jobs j;

insert into public.outbox (job_id, kind, recipient, subject, body, status, created_at, sent_at)
select j.id, 'request_received', coalesce(c.email, c.phone),
       'We got your request (Job #' || j.job_number || ')',
       'Hi ' || split_part(c.full_name, ' ', 1) || ', we received your request for "' || j.title
         || '". Track it with code ' || j.tracking_code || '.',
       'simulated', j.created_at, j.created_at
from public.jobs j join public.customers c on c.id = j.customer_id;
