"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type ChatMessage = { role: "user" | "assistant"; text: string };
type CreatedJob = { job_number: number; tracking_code: string; title: string };

const STORAGE_KEY = "northline-chat";
const ATTR_KEY = "northline-attribution";
const ATTR_PARAMS = ["utm_source", "utm_medium", "utm_campaign", "gclid"] as const;

const GREETING: ChatMessage = {
  role: "assistant",
  text: "Hi! I'm Northline's booking assistant. Tell me what's going on at home, and I'll get a technician lined up. What can we help with?",
};

const SUGGESTIONS = [
  "My kitchen sink is leaking under the cabinet",
  "My AC is running but blowing warm air",
  "How much is your trip fee?",
  "Do you serve ZIP 27519?",
];

function readAttribution(): Record<string, string> {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl: Record<string, string> = {};
    ATTR_PARAMS.forEach((p) => {
      const v = params.get(p);
      if (v) fromUrl[p] = v;
    });
    if (Object.keys(fromUrl).length) {
      localStorage.setItem(ATTR_KEY, JSON.stringify(fromUrl));
      return fromUrl;
    }
    return JSON.parse(localStorage.getItem(ATTR_KEY) || "{}");
  } catch {
    return {};
  }
}

export function IntakeChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [job, setJob] = useState<CreatedJob | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  // Restore an in-progress chat in this tab.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");
      if (saved?.messages?.length) {
        setMessages(saved.messages);
        setConversationId(saved.conversationId ?? null);
        setJob(saved.job ?? null);
      }
    } catch {}
    readAttribution();
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ messages, conversationId, job }));
    } catch {}
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, conversationId, job]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setError(null);
    setInput("");
    setMessages((m) => [...m, { role: "user", text: message }]);
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, message, attribution: readAttribution() }),
      });
      const data = await res.json();
      if (data.conversationId) setConversationId(data.conversationId);
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      setMessages((m) => [...m, { role: "assistant", text: data.reply }]);
      if (data.createdJob) setJob(data.createdJob);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setMessages([GREETING]);
    setConversationId(null);
    setJob(null);
    setError(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {}
  }

  return (
    <div className="card flex h-[620px] flex-col overflow-hidden shadow-[0_24px_60px_-30px_rgba(31,77,58,0.45)]">
      <div className="flex items-center justify-between border-b border-line bg-pine px-5 py-3.5 text-white">
        <div>
          <p className="text-sm font-semibold">Book a repair</p>
          <p className="text-xs text-white/70">AI assistant · usually replies in seconds</p>
        </div>
        <button onClick={reset} className="rounded-lg px-2 py-1 text-xs text-white/80 hover:bg-white/10">
          New chat
        </button>
      </div>

      <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto px-4 py-5">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[0.93rem] leading-relaxed ${
                m.role === "user" ? "rounded-br-md bg-pine text-white" : "rounded-bl-md bg-paper text-ink"
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}

        {busy && (
          <div className="flex justify-start">
            <div className="dot-typing rounded-2xl rounded-bl-md bg-paper px-4 py-3">
              <span />
              <span />
              <span />
            </div>
          </div>
        )}

        {job && (
          <div className="rounded-xl border border-pine/30 bg-pine-soft p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-pine">Request booked</p>
            <p className="mt-1 font-semibold">
              Job #{job.job_number}: {job.title}
            </p>
            <p className="mt-1 text-sm text-muted">
              Tracking code <span className="font-mono font-semibold text-ink">{job.tracking_code}</span>
            </p>
            <Link href={`/track/${job.tracking_code}`} className="mt-3 inline-block text-sm font-semibold text-pine underline">
              Check status →
            </Link>
          </div>
        )}

        {messages.length === 1 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => send(s)}
                className="rounded-full border border-line bg-white px-3 py-1.5 text-left text-xs text-ink hover:border-pine"
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && <p className="border-t border-line bg-rust-soft px-4 py-2 text-sm text-rust">{error}</p>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex gap-2 border-t border-line bg-card p-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Describe the problem…"
          maxLength={2000}
          className="input flex-1"
          aria-label="Message"
        />
        <button type="submit" disabled={busy || !input.trim()} className="btn btn-primary">
          Send
        </button>
      </form>
    </div>
  );
}
