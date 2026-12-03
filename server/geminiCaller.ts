// ============================================================
// server/geminiCaller.ts
// Shared Gemini 3.1 Flash Lite transport with GEMINI_BASE_URL proxy
// and Vertex AI Express global endpoint fallback on regional 400 blocks
// ============================================================

import { GoogleGenerativeAI } from '@google/generative-ai';

const MODEL_ID = 'gemini-3.1-flash-lite';
const VERTEX_ENDPOINT = `https://aiplatform.googleapis.com/v1/publishers/google/models/${MODEL_ID}:generateContent`;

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
 * Executes a prompt against Gemini 3.1 Flash Lite with optional GEMINI_BASE_URL relay
 * and automatic Vertex Express fallback on regional location 400 errors.
 */
export async function generateGeminiText(apiKey: string, prompt: string): Promise<string> {
  const baseUrl = (process.env.GEMINI_BASE_URL || '').trim();
  const client = new GoogleGenerativeAI(apiKey);
  const model = baseUrl
    ? client.getGenerativeModel({ model: MODEL_ID }, { baseUrl })
    : client.getGenerativeModel({ model: MODEL_ID });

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
