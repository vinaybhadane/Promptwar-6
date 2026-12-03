// ============================================================
// server/geminiCaller.ts
// Shared AI transport supporting Groq (gsk_ keys) and Gemini 3.1 Flash Lite
// ============================================================

import { GoogleGenerativeAI } from '@google/generative-ai';

const GEMINI_MODEL = 'gemini-3.1-flash-lite';
const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = 'openai/gpt-oss-20b';
const VERTEX_ENDPOINT = `https://aiplatform.googleapis.com/v1/publishers/google/models/${GEMINI_MODEL}:generateContent`;

/**
 * Calls Groq Chat Completions API when configured with a Groq API key.
 */
async function callGroq(apiKey: string, prompt: string): Promise<string> {
  const payload: Record<string, unknown> = {
    model: GROQ_MODEL,
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.2,
    max_tokens: 4096,
    reasoning_effort: 'low',
  };

  const res = await fetch(GROQ_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`GROQ_ERROR_${res.status}: ${errText}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content || '';
}

/**
 * Calls Vertex AI Express global endpoint when consumer endpoint rejects regional IPs.
 */
async function callVertexExpress(apiKey: string, prompt: string): Promise<string> {
  const res = await fetch(`${VERTEX_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }] }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`VERTEX_ERROR_${res.status}: ${errText}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

/**
 * Executes a prompt using Groq (for gsk_ keys) or Gemini with optional GEMINI_BASE_URL
 * and automatic Vertex Express fallback on regional location 400 errors.
 */
export async function generateGeminiText(
  apiKey: string,
  prompt: string,
  _expectJson = false
): Promise<string> {
  if (apiKey.startsWith('gsk_')) {
    return callGroq(apiKey, prompt);
  }

  const baseUrl = (process.env.GEMINI_BASE_URL || '').trim();
  const client = new GoogleGenerativeAI(apiKey);
  const model = baseUrl
    ? client.getGenerativeModel({ model: GEMINI_MODEL }, { baseUrl })
    : client.getGenerativeModel({ model: GEMINI_MODEL });

  try {
    const aiResponse = await model.generateContent(prompt);
    return aiResponse.response.text();
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('location is not supported') || msg.includes('400 Bad Request')) {
      return callVertexExpress(apiKey, prompt);
    }
    throw err;
  }
}
