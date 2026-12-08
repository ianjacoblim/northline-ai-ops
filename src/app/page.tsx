import Link from "next/link";
import { IntakeChat } from "@/components/intake-chat";
import { Logo } from "@/components/badges";
import { createSupabasePublicClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { money, site } from "@/lib/site";

export const revalidate = 300;

type Service = { code: string; name: string; description: string; base_price: number; price_unit: string };

async function getServices(): Promise<Service[]> {
  if (!isSupabaseConfigured()) return [];
  const { data } = await createSupabasePublicClient()
    .from("services")
    .select("code, name, description, base_price, price_unit")
    .eq("active", true)
    .order("base_price");
  return data ?? [];
}

const STEPS = [
  { title: "Describe it", body: "Chat with the assistant. It asks what a good dispatcher would ask." },
  { title: "It's booked", body: "You get a job number and tracking code the moment details are confirmed." },
  { title: "We show up", body: "Dispatch assigns a technician. Invoice and follow-up arrive automatically." },
];

export default async function Home() {
  const services = await getServices();

  return (
    <div>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-1 text-sm">
          <Link href="/track" className="rounded-lg px-3 py-2 text-muted hover:text-ink">
            Track a job
          </Link>
          <Link href="/dashboard" className="btn btn-ghost">
            Staff login
          </Link>
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl gap-10 px-5 pb-16 pt-6 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:pt-12">
        <div>
          <p className="inline-flex rounded-full bg-amber-soft px-3 py-1 text-xs font-semibold text-[#8a5a12]">
            Raleigh · Cary · Morrisville · Wake Forest
          </p>
          <h1 className="font-display mt-5 text-4xl font-semibold leading-[1.1] sm:text-5xl lg:text-6xl">
            Home repairs, booked in one conversation.
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">
            Tell our assistant what&apos;s broken. It checks your area, explains pricing from our actual
            policies, and books the job straight into dispatch, day or night.
          </p>
          <ol className="mt-8 grid gap-4 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="border-l-2 border-pine pl-3">
                <p className="font-mono text-xs text-muted">0{i + 1}</p>
                <p className="mt-0.5 font-semibold">{s.title}</p>
                <p className="mt-1 text-sm leading-snug text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-sm text-muted">
            Gas smell, smoke or sparks? Leave the home and call <strong className="text-ink">911</strong> first.
          </p>
        </div>

        <IntakeChat />
      </section>

      {services.length > 0 && (
        <section className="border-t border-line bg-card">
          <div className="mx-auto max-w-6xl px-5 py-14">
            <h2 className="font-display text-3xl font-semibold">What we fix</h2>
            <p className="mt-2 text-muted">Starting prices. Your technician confirms the final price before work begins.</p>
            <div className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
              {services.map((s) => (
                <div key={s.code} className="bg-card p-5">
                  <p className="font-semibold">{s.name}</p>
                  <p className="mt-1.5 text-sm leading-snug text-muted">{s.description}</p>
                  <p className="mt-4 font-mono text-sm">
                    <span className="font-semibold text-pine">{money(s.base_price)}</span>{" "}
                    <span className="text-muted">{s.price_unit}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-8 text-xs text-muted">
        <p>
          {site.name} is a fictional company. This is a portfolio demo of an AI intake and job-management system.
        </p>
        <p>
          Built by{" "}
          <a href={site.builtByUrl} className="font-semibold text-ink underline">
            {site.builtBy}
          </a>
        </p>
      </footer>
    </div>
  );
}
