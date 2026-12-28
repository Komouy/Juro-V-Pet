import { describe, it, expect, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import type { IncomingMessage, ServerResponse } from "node:http";
import { sanitizeRoomCode } from "../src/services/firebase/juroSyncService";
import { resolveGeminiEndpoint } from "../src/services/geminiClient";
import {
  DEFAULT_GEMINI_MODELS,
  executeGeminiChat,
  getErrorStatus,
  handleGeminiChatNode,
  resetGeminiRateLimiter,
  resolveGeminiModels,
} from "../server/geminiChatHandler";

function createMockResponse() {
  const headers: Record<string, string> = {};
  let body = "";
  const res = {
    statusCode: 200,
    setHeader(name: string, val: string) {
      headers[name.toLowerCase()] = val;
    },
    end(chunk?: string) {
      if (chunk) body += chunk;
    },
  };
  return {
    res: res as unknown as ServerResponse,
    getStatus: () => res.statusCode,
    getHeaders: () => headers,
    getJson: () => (body ? JSON.parse(body) : null),
  };
}

describe("Pairing, API Handler & Deployment Contracts", () => {
  beforeEach(() => {
    resetGeminiRateLimiter();
  });

  it("sanitizes pairing room codes safely against invalid RTDB path characters", () => {
    expect(sanitizeRoomCode("  juro-5821 ")).toBe("JURO-5821");
    expect(sanitizeRoomCode("juro/58.21#$[]")).toBe("JURO5821");
    expect(sanitizeRoomCode("   ")).toBe("");
  });

  it("resolves /api/gemini/chat on standard web environments", () => {
    expect(resolveGeminiEndpoint()).toBe("/api/gemini/chat");
  });

  it("rejects non-POST methods with 405 and handles OPTIONS preflight cleanly", async () => {
    const reqGet = Readable.from([]) as unknown as IncomingMessage;
    reqGet.method = "GET";
    reqGet.headers = { origin: "https://localhost" };
    const mockGet = createMockResponse();

    await handleGeminiChatNode(reqGet, mockGet.res, "test-key");
    expect(mockGet.getStatus()).toBe(405);
    expect(mockGet.getHeaders()["access-control-allow-origin"]).toBe("https://localhost");

    const reqOpt = Readable.from([]) as unknown as IncomingMessage;
    reqOpt.method = "OPTIONS";
    reqOpt.headers = {};
    const mockOpt = createMockResponse();

    await handleGeminiChatNode(reqOpt, mockOpt.res);
    expect(mockOpt.getStatus()).toBe(204);
  });

  it("returns 503 when Gemini API key is missing and 400 for invalid payloads", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    const prevViteKey = process.env.VITE_GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.VITE_GEMINI_API_KEY;

    try {
      const reqNoKey = Readable.from([JSON.stringify({ contents: [] })]) as unknown as IncomingMessage;
      reqNoKey.method = "POST";
      reqNoKey.headers = {};
      const mockNoKey = createMockResponse();

      await handleGeminiChatNode(reqNoKey, mockNoKey.res, "");
      expect(mockNoKey.getStatus()).toBe(503);

      const reqBadBody = Readable.from([
        JSON.stringify({ contents: [{ role: "invalid", parts: [] }] }),
      ]) as unknown as IncomingMessage;
      reqBadBody.method = "POST";
      reqBadBody.headers = {};
      const mockBadBody = createMockResponse();

      await handleGeminiChatNode(reqBadBody, mockBadBody.res, "dummy-key");
      expect(mockBadBody.getStatus()).toBe(400);
    } finally {
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
      if (prevViteKey !== undefined) process.env.VITE_GEMINI_API_KEY = prevViteKey;
    }
  });

  it("rejects untrusted *.vercel.app origins while allowing jurovpet.vercel.app", async () => {
    const reqAllowed = Readable.from([]) as unknown as IncomingMessage;
    reqAllowed.method = "OPTIONS";
    reqAllowed.headers = { origin: "https://jurovpet.vercel.app" };
    const mockAllowed = createMockResponse();
    await handleGeminiChatNode(reqAllowed, mockAllowed.res);
    expect(mockAllowed.getHeaders()["access-control-allow-origin"]).toBe(
      "https://jurovpet.vercel.app"
    );

    const reqForeign = Readable.from([]) as unknown as IncomingMessage;
    reqForeign.method = "OPTIONS";
    reqForeign.headers = { origin: "https://evil-proxy.vercel.app" };
    const mockForeign = createMockResponse();
    await handleGeminiChatNode(reqForeign, mockForeign.res);
    expect(mockForeign.getHeaders()["access-control-allow-origin"]).toBeUndefined();
  });

  it("rate limits excessive POST requests per client IP with 429 and Retry-After", async () => {
    for (let i = 0; i < 20; i += 1) {
      const req = Readable.from(["invalid-json"]) as unknown as IncomingMessage;
      req.method = "POST";
      req.headers = { "x-forwarded-for": "203.0.113.10" };
      const mock = createMockResponse();
      await handleGeminiChatNode(req, mock.res, "dummy-key");
      expect(mock.getStatus()).toBe(400);
    }

    const reqLimited = Readable.from(["invalid-json"]) as unknown as IncomingMessage;
    reqLimited.method = "POST";
    reqLimited.headers = { "x-forwarded-for": "203.0.113.10" };
    const mockLimited = createMockResponse();
    await handleGeminiChatNode(reqLimited, mockLimited.res, "dummy-key");
    expect(mockLimited.getStatus()).toBe(429);
    expect(mockLimited.getHeaders()["retry-after"]).toBeDefined();
  });

  it("provides valid Firebase database.rules.json and standalone public/offline.html", () => {
    const rulesPath = path.resolve(process.cwd(), "database.rules.json");
    const offlinePath = path.resolve(process.cwd(), "public/offline.html");
    expect(fs.existsSync(rulesPath)).toBe(true);
    expect(fs.existsSync(offlinePath)).toBe(true);

    const rules = JSON.parse(fs.readFileSync(rulesPath, "utf-8"));
    expect(rules.rules[".read"]).toBe(false);
    expect(rules.rules[".write"]).toBe(false);
    expect(rules.rules.rooms.$roomCode[".read"]).toContain("JURO-");

    const offlineHtml = fs.readFileSync(offlinePath, "utf-8");
    expect(offlineHtml).toContain("Coba Lagi");
    expect(offlineHtml).toContain("online");
  });

  it("resolves active Google AI Studio models and filters retired 1.x/2.0/2.5 overrides", () => {
    const prevModel = process.env.GEMINI_MODEL;
    delete process.env.GEMINI_MODEL;

    try {
      expect(resolveGeminiModels()).toEqual([...DEFAULT_GEMINI_MODELS]);
      expect(resolveGeminiModels("gemini-2.0-flash")).toEqual([...DEFAULT_GEMINI_MODELS]);
      expect(resolveGeminiModels("models/gemini-2.0-flash")).toEqual([...DEFAULT_GEMINI_MODELS]);
      expect(resolveGeminiModels("gemini-2.5-flash")).toEqual([...DEFAULT_GEMINI_MODELS]);
      expect(resolveGeminiModels("gemini-1.5-flash")).toEqual([...DEFAULT_GEMINI_MODELS]);
      expect(resolveGeminiModels("models/gemini-3.1-pro-preview")).toEqual([
        "gemini-3.1-pro-preview",
        ...DEFAULT_GEMINI_MODELS,
      ]);
    } finally {
      if (prevModel !== undefined) {
        process.env.GEMINI_MODEL = prevModel;
      } else {
        delete process.env.GEMINI_MODEL;
      }
    }
  });

  it("extracts 404 status from ApiError shapes and Google JSON error payloads", () => {
    expect(getErrorStatus({ status: 404 })).toBe(404);
    expect(getErrorStatus({ statusCode: 404 })).toBe(404);
    expect(
      getErrorStatus(
        new Error(
          '{"error":{"code":404,"message":"This model models/gemini-2.0-flash is no longer available.","status":"NOT_FOUND"}}'
        )
      )
    ).toBe(404);
    expect(getErrorStatus(new Error('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED"}}'))).toBe(
      429
    );
  });

  it("calls gemini-3.8-flash first with thinkingConfig and falls back to gemini-3.5-flash-lite on 404", async () => {
    const calls: Array<{ model: string; config?: Record<string, unknown> }> = [];
    const mockClient = {
      async generateContent(params: {
        model: string;
        contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }>;
        config?: Record<string, unknown>;
      }) {
        calls.push({ model: params.model, config: params.config });
        if (params.model === "gemini-3.8-flash") {
          throw new Error(
            '{"error":{"code":404,"message":"Model not found","status":"NOT_FOUND"}}'
          );
        }
        return { text: "Halo, Juro siap menemani!" };
      },
    };

    const reply = await executeGeminiChat(
      {
        systemInstruction: "Balas singkat sebagai Juro.",
        contents: [{ role: "user", parts: [{ text: "Halo Juro!" }] }],
      },
      "test-key",
      {
        client: { models: mockClient },
        retryDelayMs: 0,
      }
    );

    expect(reply).toBe("Halo, Juro siap menemani!");
    expect(calls).toHaveLength(2);
    expect(calls[0].model).toBe("gemini-3.8-flash");
    expect(calls[0].config?.thinkingConfig).toEqual({ thinkingLevel: "LOW" });
    expect(calls[1].model).toBe("gemini-3.5-flash-lite");
    expect(calls[1].config?.thinkingConfig).toBeUndefined();
  });
});
