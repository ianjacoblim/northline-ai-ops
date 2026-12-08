import Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { systemPrompt } from "./prompt";
import { runTool, toolDefinitions, type Attribution, type ToolOutcome } from "./tools";

const MAX_TOOL_ROUNDS = 6;

export type AgentTurnResult = {
  reply: string;
  transcript: Anthropic.Messages.MessageParam[];
  createdJob?: ToolOutcome["createdJob"];
  toolsUsed: string[];
};

/**
 * One customer turn: append the message, let Claude call tools until it has
 * a reply for the customer, and return the updated transcript.
 */
export async function runAgentTurn(params: {
  db: SupabaseClient;
  conversationId: string;
  attribution: Attribution;
  transcript: Anthropic.Messages.MessageParam[];
  userMessage: string;
}): Promise<AgentTurnResult> {
  const apiKey = env.anthropicKey();
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");

  const client = new Anthropic({ apiKey });
  const messages: Anthropic.Messages.MessageParam[] = [
    ...params.transcript,
    { role: "user", content: params.userMessage },
  ];

  let createdJob: ToolOutcome["createdJob"];
  const toolsUsed: string[] = [];
  let reply = "";

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const response = await client.messages.create({
      model: env.anthropicModel(),
      max_tokens: 1024,
      system: systemPrompt(new Date()),
      tools: toolDefinitions,
      messages,
    });

    messages.push({ role: "assistant", content: response.content as Anthropic.Messages.ContentBlockParam[] });

    const toolCalls = response.content.filter(
      (b): b is Anthropic.Messages.ToolUseBlock => b.type === "tool_use",
    );

    if (response.stop_reason !== "tool_use" || toolCalls.length === 0) {
      reply = response.content
        .filter((b): b is Anthropic.Messages.TextBlock => b.type === "text")
        .map((b) => b.text)
        .join("\n")
        .trim();
      break;
    }

    const results: Anthropic.Messages.ToolResultBlockParam[] = [];
    for (const call of toolCalls) {
      toolsUsed.push(call.name);
      const outcome = await runTool(call.name, (call.input ?? {}) as Record<string, unknown>, {
        db: params.db,
        conversationId: params.conversationId,
        attribution: params.attribution,
      });
      if (outcome.createdJob) createdJob = outcome.createdJob;
      results.push({ type: "tool_result", tool_use_id: call.id, content: JSON.stringify(outcome.result) });
    }
    messages.push({ role: "user", content: results });
  }

  if (!reply) {
    reply = "Sorry, I got stuck on that one. Could you rephrase, or call us and we'll take it from there?";
  }

  return { reply, transcript: messages, createdJob, toolsUsed };
}
