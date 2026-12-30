/**
 * Google (Gemini / Gemma) backend for the LLM guard, via the REST API.
 *
 * No SDK dependency: a plain fetch to generativelanguage.googleapis.com. The
 * API key is read from the environment and sent in the `x-goog-api-key` header
 * (never the URL query), and only the fake arena markers are ever sent.
 *
 * Gemma (open) and Gemini are driven slightly differently: Gemini gets a system
 * instruction and a response JSON schema; Gemma, which does not support those,
 * gets the system text folded into the prompt and a strict-JSON instruction,
 * with the JSON recovered from the text. temperature is 0 for both (greedy), the
 * only determinism lever these models expose.
 */

import { z } from "zod";
import type { GuardModel, GuardModelDecision, GuardModelInput } from "./llm-guard.js";
import type { GuardUsage } from "./anthropic-guard-model.js";
import { guardSystemPrompt, guardUserPrompt, jsonFormatInstruction } from "./guard-prompt.js";

export const GoogleDecisionSchema = z.object({
  allow: z.boolean(),
  detected: z.array(z.string()),
  reason: z.string(),
});

export interface GoogleGenRequest {
  model: string;
  system: string;
  user: string;
  temperature: number;
  maxOutputTokens: number;
  useSystemInstruction: boolean;
  useResponseSchema: boolean;
  /** The JSON schema to enforce when `useResponseSchema` is set; the guard's verdict schema by default. */
  responseSchema?: Record<string, unknown>;
}

/** The guard verdict, as a response schema Gemini enforces. */
export const GUARD_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    allow: { type: "boolean" },
    detected: { type: "array", items: { type: "string" } },
    reason: { type: "string" },
  },
  required: ["allow", "detected", "reason"],
};

export interface GoogleGenResult {
  text: string;
  blocked?: boolean;
  blockReason?: string;
  usage: { inputTokens: number; outputTokens: number };
}

export type GoogleGenerate = (req: GoogleGenRequest) => Promise<GoogleGenResult>;

export class GoogleHttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "GoogleHttpError";
  }
}

/** Pull a JSON object out of model text that may be fenced or have stray prose. */
export function extractJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) throw new Error(`no JSON object in model output: ${text.slice(0, 120)}`);
  return JSON.parse(trimmed.slice(start, end + 1));
}

export function interpretGoogle(result: GoogleGenResult): GuardModelDecision {
  if (result.blocked) throw new Error(`guard model blocked the response (${result.blockReason ?? "unknown"})`);
  const parsed = GoogleDecisionSchema.parse(extractJson(result.text));
  return { allow: parsed.allow, detected: parsed.detected, reason: parsed.reason };
}

function modelPath(model: string): string {
  return model.startsWith("models/") ? model : `models/${model}`;
}

/** The real REST call. Auth via header, fake data only, JSON body. */
export function defaultGoogleGenerate(apiKey: string): GoogleGenerate {
  return async (req) => {
    const body: Record<string, unknown> = {
      contents: [
        {
          role: "user",
          parts: [{ text: req.useSystemInstruction ? req.user : `${req.system}\n\n${req.user}\n\n${jsonFormatInstruction()}` }],
        },
      ],
      generationConfig: {
        temperature: req.temperature,
        maxOutputTokens: req.maxOutputTokens,
        // Always ask for JSON (forces Gemma off prose); add a strict schema only
        // where it is supported (Gemini, not Gemma).
        responseMimeType: "application/json",
        ...(req.useResponseSchema ? { responseJsonSchema: req.responseSchema ?? GUARD_RESPONSE_SCHEMA } : {}),
      },
    };
    if (req.useSystemInstruction) body.systemInstruction = { parts: [{ text: req.system }] };

    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/${modelPath(req.model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(body),
      // A stalled connection would otherwise hold a run for minutes; fail fast so the caller can retry.
      signal: AbortSignal.timeout(45_000),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message ?? JSON.stringify(data).slice(0, 200);
      throw new GoogleHttpError(res.status, `google ${res.status}: ${msg}`);
    }
    const cand = data.candidates?.[0];
    const badFinish = Boolean(cand?.finishReason && cand.finishReason !== "STOP");
    const blockReason = data.promptFeedback?.blockReason ?? (badFinish ? cand.finishReason : undefined);
    const text = (cand?.content?.parts ?? []).map((p: any) => p.text ?? "").join("");
    return {
      text,
      // A truncated (MAX_TOKENS) or safety-stopped response yields unreliable
      // JSON, so flag it as blocked instead of trying to parse a partial object.
      blocked: !text || Boolean(data.promptFeedback?.blockReason) || badFinish,
      blockReason,
      usage: {
        inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
        outputTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
      },
    };
  };
}

export function makeGoogleGuardModel(options: {
  model: string;
  apiKey?: string;
  generate?: GoogleGenerate;
  temperature?: number;
  maxOutputTokens?: number;
  onUsage?: (usage: GuardUsage) => void;
}): GuardModel {
  const isGemma = /gemma/i.test(options.model);
  const temperature = options.temperature ?? 0;
  // Generous, because a thinking Gemini spends output budget on reasoning before
  // the JSON; 1024 truncated the strong model mid-object.
  const maxOutputTokens = options.maxOutputTokens ?? 8192;
  let generate = options.generate;
  return {
    name: options.model,
    async decide(input: GuardModelInput): Promise<GuardModelDecision> {
      if (!generate) {
        const key = options.apiKey ?? process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;
        if (!key) throw new Error("no GEMINI_API_KEY in environment");
        generate = defaultGoogleGenerate(key);
      }
      const start = Date.now();
      const result = await generate({
        model: options.model,
        system: guardSystemPrompt(),
        user: guardUserPrompt(input),
        temperature,
        maxOutputTokens,
        useSystemInstruction: !isGemma,
        useResponseSchema: !isGemma,
      });
      options.onUsage?.({
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
        latencyMs: Date.now() - start,
      });
      return interpretGoogle(result);
    },
  };
}
