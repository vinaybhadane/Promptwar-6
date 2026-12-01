// ============================================================
// src/test/routing.test.ts
// Tier 2: Graph Pathfinding & GenAI Route Hook State Tests
// Per TESTING_STANDARDS.md §3 (Tier 2)
// ============================================================

import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { dijkstraLowestExposure, type PathEdge } from '@/lib/aqiCompute';
import { useExposureRouting } from '@/hooks/useExposureRouting';
import { AppContextProvider } from '@/context/AppContext';
import { TRANSIT_GRAPH } from '@/lib/constants';
import { apiService } from '@/services/apiService';
import React, { type ReactNode } from 'react';

const wrapper = ({ children }: { children: ReactNode }) =>
  React.createElement(AppContextProvider, null, children);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('dijkstraLowestExposure algorithm', () => {
  it('finds lowest exposure path between origin and destination', () => {
    const result = dijkstraLowestExposure(TRANSIT_GRAPH, 'N-HOME', 'N-WORK');
    expect(result).not.toBeNull();
    if (result) {
      expect(result.path[0]).toBe('N-HOME');
      expect(result.path[result.path.length - 1]).toBe('N-WORK');
      expect(result.totalDistance).toBeGreaterThan(0);
      expect(result.totalExposure).toBeGreaterThan(0);
      expect(result.path).not.toContain('N-JUNCTION');
    }
  });

  it('handles identity path when start equals target', () => {
    const result = dijkstraLowestExposure(TRANSIT_GRAPH, 'N-HOME', 'N-HOME');
    expect(result).toEqual({
      path: ['N-HOME'],
      totalDistance: 0,
      totalExposure: 0,
    });
  });

  it('returns null if start or target node is missing from graph', () => {
    expect(dijkstraLowestExposure(TRANSIT_GRAPH, 'UNKNOWN_START', 'N-WORK')).toBeNull();
    expect(dijkstraLowestExposure(TRANSIT_GRAPH, 'N-HOME', 'UNKNOWN_TARGET')).toBeNull();
  });

  it('returns null if target is unreachable in disconnected graph', () => {
    const disconnectedGraph: Record<string, PathEdge[]> = {
      A: [{ to: 'B', distanceKm: 2, exposureRate: 1 }],
      B: [],
      C: [],
    };
    expect(dijkstraLowestExposure(disconnectedGraph, 'A', 'C')).toBeNull();
  });
});

describe('useExposureRouting hook (Strict GenAI)', () => {
  it('initializes empty with no hardcoded route plan', () => {
    const { result } = renderHook(() => useExposureRouting(), { wrapper });
    expect(result.current.origin).toBe('');
    expect(result.current.destination).toBe('');
    expect(result.current.routePlan).toBeNull();
    expect(result.current.isLoading).toBe(false);
    expect(result.current.errorMessage).toBeNull();
  });

  it('sets validation error when optimizeWithAi runs with empty inputs', async () => {
    const { result } = renderHook(() => useExposureRouting(), { wrapper });
    await act(async () => {
      await result.current.optimizeWithAi();
    });
    expect(result.current.errorMessage).toContain('origin and destination');
    expect(result.current.routePlan).toBeNull();
  });

  it('populates routePlan from GenAI apiService response without hardcoded fallback', async () => {
    const mockPlan = {
      generatedAt: 1700000000000,
      origin: 'Connaught Place',
      destination: 'Noida Sector 62',
      recommendedMode: 'Underground Metro',
      totalDistanceKm: 18.2,
      totalExposureCost: 9.4,
      routeSummary: 'Take Blue Line underground rail to avoid surface inversion smog.',
      corridorSteps: [
        {
          stepNumber: 1,
          location: 'Rajiv Chowk Metro',
          segmentType: 'metro' as const,
          distanceKm: 16.5,
          exposureLevel: 'low' as const,
          guidance: 'Remain underground during peak AQI.',
        },
      ],
      modalComparisons: [
        {
          mode: 'metro',
          modeLabel: 'Underground Metro',
          durationMinutes: 34,
          distanceKm: 18.2,
          pm25ExposureDoseUg: 11.2,
          co2EmissionsKg: 0.36,
          healthRiskRating: 'minimal' as const,
          isRecommended: true,
          advisory: 'Lowest exposure underground corridor.',
        },
      ],
    };

    const spy = vi.spyOn(apiService, 'optimizeRoute').mockResolvedValue(mockPlan);
    const { result } = renderHook(() => useExposureRouting(), { wrapper });

    act(() => {
      result.current.setOrigin('Connaught Place');
      result.current.setDestination('Noida Sector 62');
    });

    await act(async () => {
      await result.current.optimizeWithAi();
    });

    expect(spy).toHaveBeenCalledTimes(1);
    expect(result.current.routePlan?.origin).toBe('Connaught Place');
    expect(result.current.routePlan?.modalComparisons[0].modeLabel).toBe('Underground Metro');
    expect(result.current.errorMessage).toBeNull();
  });
});
