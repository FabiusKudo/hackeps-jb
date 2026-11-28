// Server-side only. Never import this from a client component.
import OpenAI from "openai";

let client: OpenAI | undefined;
let warned = false;

// Model comes from env only. Without key + model, callers use their mock/safe fallbacks.
export function getModel(): string | undefined {
  const model = process.env.OPENAI_MODEL;
  if (!(process.env.OPENAI_API_KEY && model)) {
    if (!warned) console.warn("[ai] OPENAI_API_KEY or OPENAI_MODEL not set — using fallbacks");
    warned = true;
    return undefined;
  }
  return model;
}

export function getOpenAI(): OpenAI {
  client ??= new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
}
