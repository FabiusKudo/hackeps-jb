// Server-side only. Never import this from a client component.
import OpenAI from "openai";

let client: OpenAI | undefined;

export const MODEL = process.env.OPENAI_MODEL ?? "gpt-5.5";

export const hasOpenAIKey = () => Boolean(process.env.OPENAI_API_KEY);

export function getOpenAI(): OpenAI {
  client ??= new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
}
