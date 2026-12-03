// ============================================================
// src/test/routeApi.test.ts
// Tier 5: Strict GenAI Route Optimizer HTTP Endpoint Tests
// ============================================================

import { describe, it, expect, beforeAll, afterAll, vi, afterEach } from 'vitest';
import type { Server } from 'http';
import { DEFAULT_ZONES } from '@/lib/constants';

const mockGenerateContent = vi.fn();

vi.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: vi.fn(() => ({
    getGenerativeModel: vi.fn(() => ({
      generateContent: mockGenerateContent,
    })),
  })),
}));

import { app } from '../../server';

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const address = server.address();
      if (address && typeof address === 'object') {
        baseUrl = `http://localhost:${address.port}`;
      }
      resolve();
    });
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  mockGenerateContent.mockReset();
});

afterAll(async () => {
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });
});

describe('POST /api/route-optimizer (Strict GenAI)', () => {
  it('returns 400 when origin or destination are invalid', async () => {
    const res = await fetch(`${baseUrl}/api/route-optimizer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ origin: '', destination: 'A', zone: DEFAULT_ZONES[0] }),
    });
    expect(res.status).toBe(400);
  });

  it('returns 400 when zone telemetry is invalid', async () => {
    const res = await fetch(`${baseUrl}/api/route-optimizer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ origin: 'Point A', destination: 'Point B', zone: null }),
    });
    expect(res.status).toBe(400);
  });

  it('returns 503 when API key is missing (no hardcoded fallback)', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    vi.stubEnv('GEMINI_API_KEY', '');
    const res = await fetch(`${baseUrl}/api/route-optimizer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        origin: 'Central Station',
        destination: 'Tech Park',
        zone: DEFAULT_ZONES[0],
        language: 'en',
      }),
    });

    expect(res.status).toBe(503);
    const data = (await res.json()) as { error: string };
    expect(data.error).toContain('Gemini AI Route Optimizer is unavailable');
  });

  it('returns 200 with validated AI JSON route plan when API succeeds', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    vi.stubEnv('GEMINI_API_KEY', 'mock-test-key');
    mockGenerateContent.mockResolvedValueOnce({
      response: {
        text: () =>
          JSON.stringify({
            generatedAt: 1700000000000,
            origin: 'India Gate',
            destination: 'Hauz Khas',
            recommendedMode: 'Underground Metro',
            totalDistanceKm: 11.4,
            totalExposureCost: 5.8,
            routeSummary: 'Violet and Yellow Line underground trajectory avoids Ring Road smog.',
            corridorSteps: [
              {
                stepNumber: 1,
                location: 'Central Secretariat Metro',
                segmentType: 'metro',
                distanceKm: 9.2,
                exposureLevel: 'low',
                guidance: 'Board underground Yellow Line south.',
              },
            ],
            modalComparisons: [
              {
                mode: 'metro',
                modeLabel: 'Underground Metro',
                durationMinutes: 24,
                distanceKm: 11.4,
                pm25ExposureDoseUg: 8.1,
                co2EmissionsKg: 0.23,
                healthRiskRating: 'minimal',
                isRecommended: true,
                advisory: 'Minimal particulate inhalation.',
              },
            ],
          }),
      },
    });

    const res = await fetch(`${baseUrl}/api/route-optimizer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        origin: 'India Gate',
        destination: 'Hauz Khas',
        zone: DEFAULT_ZONES[0],
        language: 'en',
      }),
    });

    expect(res.status).toBe(200);
    const data = (await res.json()) as { origin: string; totalDistanceKm: number; corridorSteps: unknown[] };
    expect(data.origin).toBe('India Gate');
    expect(data.totalDistanceKm).toBe(11.4);
    expect(data.corridorSteps.length).toBe(1);
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
  });
});
