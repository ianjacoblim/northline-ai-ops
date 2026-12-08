"use client";

import { useState, useTransition } from "react";
import { runAutomationsNow } from "@/app/dashboard/actions";

export function RunAutomationsButton() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<string | null>(null);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        className="btn btn-primary"
        disabled={pending}
        onClick={() =>
          start(async () => {
            try {
              const r = await runAutomationsNow();
              setResult(
                `${r.paymentReminders} payment reminder(s), ${r.staleLeadFollowUps} lead follow-up(s), ` +
                  `${r.delivered + r.simulated} message(s) delivered${r.failed ? `, ${r.failed} failed` : ""}.`,
              );
            } catch {
              setResult("Couldn't run automations.");
            }
          })
        }
      >
        {pending ? "Running…" : "Run automations now"}
      </button>
      {result && <span className="text-sm text-muted">{result}</span>}
    </div>
  );
}
