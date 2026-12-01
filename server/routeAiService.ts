// ============================================================
// server/routeAiService.ts
// Strict Gemini 3.1 Flash Lite route optimization gateway (Zero hardcoded fallback)
// ============================================================

import { GoogleGenerativeAI } from '@google/generative-ai';
import { validateAiRouteResponse, type ValidatedZone } from './validators';

/**
 * Builds the structured prompt instructing Gemini to optimize low-exposure transit corridors.
 */
function buildRoutePrompt(
  origin: string,
  destination: string,
  zone: ValidatedZone,
  language: string
): string {
  return `You are AeroGuard AI, an urban atmospheric scientist and multi-modal transit route optimizer.
Optimize the lowest-PM2.5-exposure commute route from "${origin}" to "${destination}" inside or near "${zone.zoneName}".
Ambient Telemetry: AQI ${zone.aqi}, PM2.5 ${zone.pm25} ug/m3, PM10 ${zone.pm10} ug/m3, NO2 ${zone.no2} ppb, Temp ${zone.temperatureC} C, Wind ${zone.windSpeedKmh} km/h, Inversion Risk ${zone.inversionRisk}.
Response language: "${language}".

Return ONLY a strict valid JSON object with NO markdown fences matching this schema:
{
  "generatedAt": ${Date.now()},
  "origin": "${origin}",
  "destination": "${destination}",
  "recommendedMode": "Underground Metro",
  "totalDistanceKm": 8.4,
  "totalExposureCost": 6.2,
  "routeSummary": "Concise explanation in ${language} of how this trajectory avoids surface smog hotspots and thermal inversions.",
  "corridorSteps": [
    {
      "stepNumber": 1,
      "location": "Waypoint or station name",
      "segmentType": "metro",
      "distanceKm": 1.2,
      "exposureLevel": "low",
      "guidance": "Short protective action in ${language}"
    }
  ],
  "modalComparisons": [
    {
      "mode": "metro",
      "modeLabel": "Underground Metro",
      "durationMinutes": 22,
      "distanceKm": 8.4,
      "pm25ExposureDoseUg": 7.5,
      "co2EmissionsKg": 0.17,
      "healthRiskRating": "minimal",
      "isRecommended": true,
      "advisory": "Short clinical and emissions note in ${language}"
    }
  ]
}
Include 3 to 5 realistic corridorSteps (segmentType in: "metro", "clean-corridor", "surface", "walking"; exposureLevel in: "low", "moderate", "high") and 4 to 6 modalComparisons (healthRiskRating in: "minimal", "low", "moderate", "severe").`;
}

/**
 * Generates an optimal low-exposure route strictly via Gemini 3.1 Flash Lite.
 * Throws an error if GEMINI_API_KEY is missing or Gemini fails/returns invalid JSON.
 */
export async function getAiRouteOptimization(
  origin: string,
  destination: string,
  zone: ValidatedZone,
  cleanLang: string
): Promise<Record<string, unknown>> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }

  const client = new GoogleGenerativeAI(apiKey);
  const model = client.getGenerativeModel({ model: 'gemini-3.1-flash-lite' });
  const prompt = buildRoutePrompt(origin, destination, zone, cleanLang);

  const aiResponse = await model.generateContent(prompt);
  const rawText = aiResponse.response.text();
  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('GEMINI_INVALID_JSON');
  }

  const parsed = JSON.parse(jsonMatch[0]) as Record<string, unknown>;
  if (!validateAiRouteResponse(parsed)) {
    throw new Error('GEMINI_SCHEMA_MISMATCH');
  }

  return parsed;
}
