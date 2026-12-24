/**
 * Juro Living - Juro AI Chat Orchestration Facade
 * Re-exports modular context, prompt builder, and fallback helpers for backward compatibility.
 */

import {
  addChatMessage,
  handleMemoryCommands,
  getFormattedGeminiHistory,
} from "./petMemoryService";
import { requestGeminiReply } from "./geminiClient";
import { type PetChatContext } from "./ai/juroContext";
import { getContextualFallbackReply } from "./ai/juroFallbackReplies";
import {
  buildJuroSystemPrompt,
  sanitizeJuroReply,
} from "./ai/juroPromptBuilder";

export {
  type PetChatContext,
  computePetLocation,
  computePetEnvironment,
  computePetExpression,
  computePetActivity,
} from "./ai/juroContext";
export {
  JURO_FALLBACK_REPLIES,
  getContextualFallbackReply,
} from "./ai/juroFallbackReplies";
export {
  buildJuroSystemPrompt,
  sanitizeJuroReply,
} from "./ai/juroPromptBuilder";

export async function generateJuroMonologue(
  context?: PetChatContext,
  promptInstruction?: string
): Promise<string> {
  const monoContext: PetChatContext = {
    ...(context as PetChatContext),
    isSpontaneous: true,
  };
  const promptText =
    promptInstruction?.trim() ||
    "Gumamkan satu celetukan lucu dan pendek sesuai kondisi serta aktivitasmu sekarang!";

  const systemInstruction = buildJuroSystemPrompt(monoContext);
  const result = await requestGeminiReply(systemInstruction, [
    { role: "user", parts: [{ text: promptText }] },
  ]);

  if (result.ok && result.text) {
    return sanitizeJuroReply(result.text);
  }

  return sanitizeJuroReply(getContextualFallbackReply(monoContext, promptText));
}

export async function chatWithJuro(
  userMessage: string,
  context?: PetChatContext
): Promise<string> {
  const trimmedInput = userMessage.trim();
  const isSpontaneousPrompt = Boolean(context?.isSpontaneous);

  if (isSpontaneousPrompt) {
    return generateJuroMonologue(context, trimmedInput || undefined);
  }

  if (!trimmedInput) {
    return "Ada yang ingin kamu sampaikan atau tanyakan kepada Juro hari ini?";
  }

  const systemInstruction = buildJuroSystemPrompt(context);
  const formattedContents = getFormattedGeminiHistory(trimmedInput);

  handleMemoryCommands(trimmedInput);
  addChatMessage("user", trimmedInput);

  const result = await requestGeminiReply(systemInstruction, formattedContents);

  if (result.ok && result.text) {
    const sanitized = sanitizeJuroReply(result.text);
    addChatMessage("juro", sanitized);
    return sanitized;
  }

  const fallback = getContextualFallbackReply(context, trimmedInput);
  addChatMessage("juro", fallback);
  return fallback;
}
