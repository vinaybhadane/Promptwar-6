// ============================================================
// src/hooks/useExposureRouting.ts
// Strict GenAI route optimization & multi-modal exposure comparison hook
// Per CODING_CONVENTIONS.md §1 & ARCHITECTURE_PATTERNS.md §2.2
// ============================================================

import { useState, useCallback } from 'react';
import { useAppContext } from '@/context/AppContext';
import { apiService } from '@/services/apiService';
import type { AiRoutePlan } from '@/types';

export function useExposureRouting() {
  const { selectedZone, language } = useAppContext();
  const [origin, setOrigin] = useState<string>('');
  const [destination, setDestination] = useState<string>('');
  const [routePlan, setRoutePlan] = useState<AiRoutePlan | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const optimizeWithAi = useCallback(async () => {
    const cleanOrigin = origin.trim();
    const cleanDest = destination.trim();
    if (cleanOrigin.length < 2 || cleanDest.length < 2) {
      setErrorMessage('Please enter both origin and destination locations (at least 2 characters).');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    try {
      const plan = await apiService.optimizeRoute({
        origin: cleanOrigin,
        destination: cleanDest,
        zone: selectedZone,
        language,
      });
      setRoutePlan(plan);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to generate AI route optimization right now.';
      setErrorMessage(msg);
      setRoutePlan(null);
    } finally {
      setIsLoading(false);
    }
  }, [origin, destination, selectedZone, language]);

  return {
    origin,
    destination,
    setOrigin,
    setDestination,
    routePlan,
    isLoading,
    errorMessage,
    optimizeWithAi,
  };
}
