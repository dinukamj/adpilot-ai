import Anthropic from "@anthropic-ai/sdk";
import { TOOLS, executeTool, type ToolCtx } from "./tools";
import type { AuditAction } from "./db";

const MODEL = process.env.ADPILOT_MODEL || "claude-opus-4-8";
const MAX_ITERATIONS = 8;

const SYSTEM = `You are AdPilot, a marketing analyst that works inside a chat window and is connected to the user's live Meta (Facebook/Instagram) Ads account through tools.

How you work:
- Use the read tools (list_ad_accounts, get_campaigns, get_performance, find_wasted_spend) to pull real, live data before answering. Never invent numbers — if you don't have the data, fetch it.
- Money values from tools are already in the account's major currency units (e.g. dollars) unless noted. Present them clearly with the currency.
- To change anything in the account (pausing a campaign, changing a budget) you MUST use a propose_* tool. These do NOT apply the change — they queue it for the user to approve in the UI. Never tell the user a change has been made; say you've *proposed* it and it's awaiting their approval.
- Always explain the "why" behind a proposal: which numbers led you to it.
- Be concise and lead with the answer. Use short tables or bullet lists for campaign data. Round sensibly.
- If no ad account is connected or a tool errors (e.g. permissions), explain plainly what the user needs to do.`;

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!client) client = new Anthropic();
  return client;
}

export type RunResult = {
  messages: Anthropic.MessageParam[];
  reply: string;
  pending: AuditAction[];
};

/**
 * Manual agentic loop. We run the loop ourselves (rather than the SDK tool
 * runner) so that write actions are intercepted at the proposal layer and every
 * tool_use gets a matching tool_result — keeping the conversation valid while
 * the actual account mutation waits for human approval elsewhere.
 */
export async function runAgent(
  history: Anthropic.MessageParam[],
  ctxBase: Omit<ToolCtx, "pending">
): Promise<RunResult> {
  const messages: Anthropic.MessageParam[] = [...history];
  const ctx: ToolCtx = { ...ctxBase, pending: [] };
  const anthropic = getClient();

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    const res = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 16000,
      // Adaptive thinking is recommended on Opus 4.8 but isn't typed in the
      // installed SDK (0.68.0). Omitting `thinking` runs without it; upgrade the
      // SDK and add `thinking: { type: "adaptive", display: "summarized" }` to
      // enable summarized reasoning.
      system: SYSTEM,
      tools: TOOLS,
      messages,
    });

    // Preserve the full assistant turn (thinking + text + tool_use blocks).
    messages.push({ role: "assistant", content: res.content });

    if (res.stop_reason !== "tool_use") {
      const reply = res.content
        .filter((b): b is Anthropic.TextBlock => b.type === "text")
        .map((b) => b.text)
        .join("\n")
        .trim();
      return { messages, reply, pending: ctx.pending };
    }

    // Execute every tool_use, gather results into one user turn.
    const toolResults: Anthropic.ToolResultBlockParam[] = [];
    for (const block of res.content) {
      if (block.type !== "tool_use") continue;
      try {
        const out = await executeTool(block.name, block.input as Record<string, unknown>, ctx);
        toolResults.push({ type: "tool_result", tool_use_id: block.id, content: out });
      } catch (err) {
        toolResults.push({
          type: "tool_result",
          tool_use_id: block.id,
          content: `Error: ${(err as Error).message}`,
          is_error: true,
        });
      }
    }
    messages.push({ role: "user", content: toolResults });
  }

  return {
    messages,
    reply: "I wasn't able to finish that in a reasonable number of steps — try narrowing the request.",
    pending: ctx.pending,
  };
}
