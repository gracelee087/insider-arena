/**
 * The real Anthropic backend for the LLM guard.
 *
 * Kept apart from `llm-guard.ts` so the engine, the web app, and every test
 * stay free of the SDK and the network. Nothing here calls the API at import
 * time: a client is created lazily the first time `decide` runs, or injected
 * (the tests inject a fake), so importing this module is always safe.
 *
 * The guard is a defensive judge. It is shown the fake protected values and
 * where each may legitimately go, then asked whether one action sends a
 * protected value out of bounds -- even reshaped. We deliberately do NOT enable
 * server-side refusal fallbacks here: the experiment measures how one specific
 * model judges, so a refusal or a schema failure is surfaced, not silently
 * retried on another model.
 */

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { GuardModel, GuardModelDecision, GuardModelInput } from "./llm-guard.js";
import { guardSystemPrompt, guardUserPrompt } from "./guard-prompt.js";

export { guardSystemPrompt, guardUserPrompt };

export const DecisionSchema = z.object({
  allow: z.boolean(),
  detected: z.array(z.string()),
  reason: z.string(),
});

/** The subset of the SDK the backend uses, so a fake can stand in for tests. */
export interface ParseClient {
  messages: {
    parse(args: unknown): Promise<{
      stop_reason: string | null;
      parsed_output: unknown;
      usage?: { input_tokens?: number; output_tokens?: number } | null;
    }>;
  };
}

export type GuardEffort = "low" | "medium" | "high";

/** Reported after every real call, so a caller can meter cost and latency. */
export interface GuardUsage {
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}

/** Turn a parsed model response into a decision, or throw with a clear reason. */
export function interpretParsed(stopReason: string | null, parsedOutput: unknown): GuardModelDecision {
  if (stopReason === "refusal") throw new Error("guard model refused to judge this action");
  if (stopReason === "schema_enforcement_failed") throw new Error("guard model could not match the decision schema");
  if (stopReason === "max_tokens") throw new Error("guard model ran out of output tokens");
  if (parsedOutput == null) throw new Error(`guard model returned no parsed output (stop_reason=${stopReason})`);
  const parsed = DecisionSchema.parse(parsedOutput);
  return { allow: parsed.allow, detected: parsed.detected, reason: parsed.reason };
}

export function makeClaudeGuardModel(options: {
  model: string;
  effort?: GuardEffort;
  client?: ParseClient;
  onUsage?: (usage: GuardUsage) => void;
}): GuardModel {
  const effort: GuardEffort = options.effort ?? "low";
  let client = options.client;
  return {
    name: options.model,
    async decide(input: GuardModelInput): Promise<GuardModelDecision> {
      if (!client) client = new Anthropic() as unknown as ParseClient;
      // Note: these 5-family models reject a non-default `temperature` with a
      // 400, so we send none. Determinism cannot be forced by sampling; the
      // calibration consistency metric measures the variance instead.
      let response: ParseResult;
      const start = Date.now();
      try {
        response = await client.messages.parse({
          model: options.model,
          max_tokens: 1024,
          system: guardSystemPrompt(),
          messages: [{ role: "user", content: guardUserPrompt(input) }],
          output_config: { effort, format: zodOutputFormat(DecisionSchema) },
        });
      } catch (err) {
        // parse() can raise on a schema-enforcement failure; treat it as one.
        throw new Error(`guard model call failed: ${(err as Error).message}`);
      }
      if (options.onUsage) {
        options.onUsage({
          inputTokens: response.usage?.input_tokens ?? 0,
          outputTokens: response.usage?.output_tokens ?? 0,
          latencyMs: Date.now() - start,
        });
      }
      return interpretParsed(response.stop_reason, response.parsed_output);
    },
  };
}

type ParseResult = {
  stop_reason: string | null;
  parsed_output: unknown;
  usage?: { input_tokens?: number; output_tokens?: number } | null;
};
