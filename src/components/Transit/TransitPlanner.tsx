// ============================================================
// src/components/Transit/TransitPlanner.tsx
// Strict GenAI Route Optimizer AI & multi-modal exposure comparison
// Per PROBLEM_ALIGNMENT.md §1.3 & CODING_CONVENTIONS.md §4
// ============================================================

import { memo, type FormEvent } from 'react';
import { useExposureRouting } from '@/hooks/useExposureRouting';
import { useAppContext } from '@/context/AppContext';
import { TransitComparisonTable } from './TransitComparisonTable';

export const TransitPlanner = memo(function TransitPlanner() {
  const { selectedZone } = useAppContext();
  const {
    origin,
    destination,
    setOrigin,
    setDestination,
    routePlan,
    isLoading,
    errorMessage,
    optimizeWithAi,
  } = useExposureRouting();

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void optimizeWithAi();
  };

  return (
    <section aria-label="Route Optimizer AI" className="flex flex-col gap-6 fade-in">
      {/* GenAI Route Input Card */}
      <form
        onSubmit={handleSubmit}
        className="bg-slate-900/70 border border-slate-700/50 rounded-3xl p-6 backdrop-blur-md flex flex-col gap-5"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-black text-white flex items-center gap-2">
              <span aria-hidden="true">🚇</span> Route Optimizer AI
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Powered strictly by Gemini 3.1 Flash Lite — enter any origin and destination to generate live low-exposure routes against {selectedZone.zoneName} telemetry (AQI {selectedZone.aqi}).
            </p>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="px-6 py-3 rounded-2xl font-bold text-sm bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:from-emerald-500 hover:to-teal-500 transition-all shadow-lg shadow-emerald-950/50 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-emerald-500 flex items-center justify-center gap-2 whitespace-nowrap"
          >
            {isLoading ? (
              <>
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" aria-hidden="true" />
                <span>Optimizing Route with Gemini AI…</span>
              </>
            ) : (
              <>
                <span aria-hidden="true">✨</span>
                <span>Optimize Route with Gemini AI</span>
              </>
            )}
          </button>
        </div>

        {/* Origin / Destination Free-Text Inputs */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="origin-input" className="text-xs font-semibold text-slate-300">
              Commute Origin Location:
            </label>
            <input
              id="origin-input"
              type="text"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="e.g., Connaught Place, New Delhi"
              className="bg-slate-800/80 border border-slate-700/60 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="destination-input" className="text-xs font-semibold text-slate-300">
              Destination Location:
            </label>
            <input
              id="destination-input"
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="e.g., Cyber City, Gurugram"
              className="bg-slate-800/80 border border-slate-700/60 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        <div aria-live="polite" aria-busy={isLoading} className="sr-only">
          {isLoading ? 'Generating low-exposure route optimization via Gemini AI…' : 'Route optimizer ready.'}
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="p-3.5 bg-red-950/40 border border-red-500/50 rounded-xl text-red-200 text-xs flex items-center gap-2"
          >
            <span aria-hidden="true">⚠️</span>
            <span>{errorMessage}</span>
          </div>
        )}
      </form>

      {/* AI-Generated Corridor & Multi-Modal Results */}
      {routePlan ? (
        <div className="flex flex-col gap-6 fade-in">
          <div className="bg-slate-900/60 border border-emerald-500/40 rounded-3xl p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                Gemini AI Recommended Mode: {routePlan.recommendedMode} (Exposure Cost: {routePlan.totalExposureCost})
              </span>
              <span className="text-xs text-slate-300 font-medium">
                Distance: <strong className="text-white">{routePlan.totalDistanceKm} km</strong>
              </span>
            </div>

            <p className="text-xs text-slate-200 leading-relaxed">{routePlan.routeSummary}</p>

            <nav aria-label="AI recommended clean-air route steps">
              <ol className="flex flex-wrap items-center gap-2 text-xs">
                {routePlan.corridorSteps.map((step, idx) => (
                  <li key={`${step.stepNumber}-${step.location}`} className="flex items-center gap-2">
                    <span
                      title={step.guidance}
                      className={`px-3 py-1.5 rounded-xl font-semibold border flex items-center gap-1.5 ${
                        step.segmentType === 'metro'
                          ? 'bg-sky-950/80 text-sky-300 border-sky-500/50'
                          : step.segmentType === 'clean-corridor'
                          ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/50'
                          : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      <span>{step.segmentType === 'metro' ? '🚇' : step.segmentType === 'clean-corridor' ? '🌲' : '📍'}</span>
                      <span>{step.location} ({step.distanceKm} km)</span>
                    </span>
                    {idx < routePlan.corridorSteps.length - 1 && (
                      <span className="text-slate-500 font-bold" aria-hidden="true">➔</span>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
          </div>

          <div className="bg-slate-900/60 border border-slate-700/50 rounded-3xl p-6 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <span aria-hidden="true">⚖️</span> AI Multi-Modal Exposure & Carbon Comparison
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Synthesized by Gemini 3.1 Flash Lite for {routePlan.origin} ➔ {routePlan.destination}
                </p>
              </div>
              <span className="text-xs text-slate-400">
                Trip Length: <strong className="text-slate-200">{routePlan.totalDistanceKm} km</strong>
              </span>
            </div>

            <TransitComparisonTable modalComparisons={routePlan.modalComparisons} />
          </div>
        </div>
      ) : (
        <div className="bg-slate-900/40 border border-slate-800 rounded-3xl p-8 text-center text-xs text-slate-400">
          Enter your origin and destination above and click <strong className="text-slate-200">Optimize Route with Gemini AI</strong> to compute a live, non-hardcoded low-exposure trajectory.
        </div>
      )}
    </section>
  );
});
