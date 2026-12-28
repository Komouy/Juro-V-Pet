import type { IncomingMessage, ServerResponse } from "node:http";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";

export const chatPartSchema = z.object({
  text: z.string().trim().min(1).max(4000),
});

export const chatTurnSchema = z.object({
  role: z.enum(["user", "model"]),
  parts: z.array(chatPartSchema).min(1).max(5),
});

export const chatRequestSchema = z.object({
  systemInstruction: z.string().max(4000).optional(),
  contents: z.array(chatTurnSchema).min(1).max(30),
});

export type ChatRequestPayload = z.infer<typeof chatRequestSchema>;

const ALLOWED_CORS_ORIGINS = new Set([
  "https://jurovpet.vercel.app",
  "https://localhost",
  "capacitor://localhost",
  "http://localhost",
  "http://localhost:5173",
  "http://localhost:3000",
]);

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const rateLimitBuckets = new Map<string, number[]>();

export function resetGeminiRateLimiter(): void {
  rateLimitBuckets.clear();
}

function getAllowedOrigins(): Set<string> {
  const allowed = new Set(ALLOWED_CORS_ORIGINS);
  const extra = process.env.ALLOWED_ORIGINS?.trim();
  if (extra) {
    for (const item of extra.split(",")) {
      const cleaned = item.trim().replace(/\/+$/, "");
      if (cleaned) allowed.add(cleaned);
    }
  }
  return allowed;
}

function getClientIp(req: IncomingMessage): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0 && forwarded[0].trim()) {
    return forwarded[0].split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

function checkRateLimit(clientKey: string, nowMs = Date.now()): { allowed: boolean; retryAfterSec: number } {
  const windowStart = nowMs - RATE_LIMIT_WINDOW_MS;
  const existing = (rateLimitBuckets.get(clientKey) ?? []).filter((ts) => ts > windowStart);

  if (existing.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = existing[0] ?? nowMs;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - nowMs) / 1000));
    rateLimitBuckets.set(clientKey, existing);
    return { allowed: false, retryAfterSec };
  }

  existing.push(nowMs);
  rateLimitBuckets.set(clientKey, existing);

  // Simple cleanup when map grows large
  if (rateLimitBuckets.size > 2000) {
    for (const [k, timestamps] of rateLimitBuckets.entries()) {
      const fresh = timestamps.filter((ts) => ts > windowStart);
      if (fresh.length === 0) {
        rateLimitBuckets.delete(k);
      } else {
        rateLimitBuckets.set(k, fresh);
      }
    }
  }

  return { allowed: true, retryAfterSec: 0 };
}

export const DEFAULT_GEMINI_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-flash-latest",
] as const;

export function normalizeGeminiModelId(rawModel?: string | null): string | null {
  if (!rawModel) return null;
  const trimmed = rawModel.trim().replace(/^models\//i, "");
  return trimmed.length > 0 ? trimmed : null;
}

export function isRetiredGeminiModel(modelId: string): boolean {
  return /^gemini-(?:1(?:\.\d+)?|2\.0|2\.5)(?:-|$)/i.test(modelId);
}

export function resolveGeminiModels(overrideModel?: string): string[] {
  const candidates = [overrideModel ?? process.env.GEMINI_MODEL, ...DEFAULT_GEMINI_MODELS];
  const resolved: string[] = [];

  for (const raw of candidates) {
    const normalized = normalizeGeminiModelId(raw);
    if (!normalized || isRetiredGeminiModel(normalized)) {
      continue;
    }
    if (!resolved.includes(normalized)) {
      resolved.push(normalized);
    }
  }

  return resolved;
}

export function resolveGeminiApiKey(overrideKey?: string): string | null {
  const candidate = (
    overrideKey ??
    process.env.GEMINI_API_KEY ??
    process.env.VITE_GEMINI_API_KEY ??
    ""
  ).trim();
  return candidate.length > 0 ? candidate : null;
}

function extractValidHttpStatus(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return null;
  const status = Number(value);
  return Number.isInteger(status) && status >= 400 && status < 600 ? status : null;
}

export function getErrorStatus(error: unknown): number {
  if (error && typeof error === "object") {
    const errObj = error as {
      status?: unknown;
      statusCode?: unknown;
      code?: unknown;
      error?: { code?: unknown; status?: unknown };
    };
    const candidates = [
      errObj.status,
      errObj.statusCode,
      errObj.code,
      errObj.error?.code,
      errObj.error?.status,
    ];
    for (const candidate of candidates) {
      const parsed = extractValidHttpStatus(candidate);
      if (parsed !== null) {
        return parsed;
      }
    }
  }

  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  if (message) {
    if (/"code"\s*:\s*404\b/.test(message) || /"status"\s*:\s*"NOT_FOUND"/i.test(message)) {
      return 404;
    }
    if (/"code"\s*:\s*429\b/.test(message) || /"status"\s*:\s*"RESOURCE_EXHAUSTED"/i.test(message)) {
      return 429;
    }
    if (/"code"\s*:\s*503\b/.test(message) || /"status"\s*:\s*"UNAVAILABLE"/i.test(message)) {
      return 503;
    }
  }

  return 502;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "Gemini API request failed.";
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 503 || status === 504;
}

export function supportsThinkingLevelConfig(modelId: string): boolean {
  if (!modelId.startsWith("gemini-") || modelId.includes("lite")) {
    return false;
  }
  if (modelId === "gemini-flash-latest" || modelId === "gemini-pro-latest") {
    return true;
  }
  return /^gemini-(?:[3-9]|\d{2,})(?:\.\d+)?-/.test(modelId);
}

export interface GeminiGenerateContentClient {
  models: {
    generateContent(params: {
      model: string;
      contents: ChatRequestPayload["contents"];
      config?: Record<string, unknown>;
    }): Promise<{ text?: string }>;
  };
}

export interface ExecuteGeminiChatOptions {
  overrideModel?: string;
  client?: GeminiGenerateContentClient;
  retryDelayMs?: number;
}

/**
 * Generates a Gemini chat reply with automatic model fallback and transient error retries.
 */
export async function executeGeminiChat(
  payload: ChatRequestPayload,
  apiKey: string,
  options: ExecuteGeminiChatOptions = {}
): Promise<string> {
  const ai: GeminiGenerateContentClient =
    options.client ??
    (new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    }) as unknown as GeminiGenerateContentClient);

  const models = resolveGeminiModels(options.overrideModel);
  const retryDelayMs = options.retryDelayMs ?? 400;
  let lastError: unknown;

  for (const model of models) {
    const maxAttempts = 2;
    let useThinkingConfig = supportsThinkingLevelConfig(model);

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: payload.contents,
          config: {
            ...(payload.systemInstruction
              ? { systemInstruction: payload.systemInstruction }
              : {}),
            ...(useThinkingConfig
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
          },
        });

        const replyText = response.text;
        if (!replyText || typeof replyText !== "string") {
          throw Object.assign(new Error("Empty response from Gemini API."), {
            status: 502,
          });
        }
        return replyText;
      } catch (error) {
        lastError = error;
        const status = getErrorStatus(error);
        if (
          status === 400 &&
          useThinkingConfig &&
          getErrorMessage(error).toLowerCase().includes("thinking")
        ) {
          useThinkingConfig = false;
          continue;
        }
        if (status === 404) {
          break;
        }
        if (isRetryableStatus(status)) {
          if (attempt < maxAttempts - 1) {
            await new Promise((resolve) => setTimeout(resolve, retryDelayMs * (attempt + 1)));
            continue;
          }
          break;
        }
        throw error;
      }
    }
  }

  throw lastError;
}

function applyCorsHeaders(req: IncomingMessage, res: ServerResponse): void {
  const origin = req.headers.origin;
  if (typeof origin === "string" && getAllowedOrigins().has(origin.replace(/\/+$/, ""))) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

async function readJsonBody(req: IncomingMessage & { body?: unknown }): Promise<unknown> {
  if (req.body !== undefined) {
    if (typeof req.body === "string") {
      return JSON.parse(req.body);
    }
    return req.body;
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  const maxBytes = 256 * 1024;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > maxBytes) {
      throw Object.assign(new Error("Payload too large."), { status: 413 });
    }
    chunks.push(buf);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf-8"));
}

/**
 * Framework-agnostic Node HTTP handler shared by Vercel Serverless Functions,
 * Express server, and Vite dev middleware.
 */
export async function handleGeminiChatNode(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse,
  overrideApiKey?: string,
  overrideModel?: string
): Promise<void> {
  applyCorsHeaders(req, res);

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== "POST") {
    sendJson(res, 405, { error: "Method not allowed." });
    return;
  }

  const rateCheck = checkRateLimit(getClientIp(req));
  if (!rateCheck.allowed) {
    res.setHeader("Retry-After", String(rateCheck.retryAfterSec));
    sendJson(res, 429, { error: "Too many requests. Please wait a moment." });
    return;
  }

  const apiKey = resolveGeminiApiKey(overrideApiKey);
  if (!apiKey) {
    sendJson(res, 503, { error: "Gemini API key is not configured on the server." });
    return;
  }

  let rawBody: unknown;
  try {
    rawBody = await readJsonBody(req);
  } catch (err) {
    const status = getErrorStatus(err) === 413 ? 413 : 400;
    sendJson(res, status, {
      error: status === 413 ? "Request payload too large." : "Invalid JSON body.",
    });
    return;
  }

  const parsed = chatRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    sendJson(res, 400, { error: "Invalid chat request payload." });
    return;
  }

  try {
    const text = await executeGeminiChat(parsed.data, apiKey, { overrideModel });
    sendJson(res, 200, { text });
  } catch (error) {
    const status = getErrorStatus(error);
    const message = getErrorMessage(error);
    console.error("Server Gemini API error:", status, message);
    sendJson(res, status, { error: message });
  }
}
