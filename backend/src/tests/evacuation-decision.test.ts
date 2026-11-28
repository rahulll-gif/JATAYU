import { describe, it, expect, vi, beforeEach } from 'vitest';
import { actionPlanService } from '../services/action-plan.service.js';

describe('JATAYU P1.3 Intelligent Evacuation Decision Support & Safety Boundaries', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('provides alternative route corridors with causeway crossings and feasibility ratings', async () => {
    const plan = await actionPlanService.generateActionPlan({
      latitude: 17.385,
      longitude: 78.4867,
      district: 'Hyderabad',
      preferredLanguage: 'en',
    });

    const advice = plan.evacuationRouteAdvice;
    expect(advice).toBeDefined();

    // Road conditions status flag
    expect(advice.roadConditionStatus).toBeDefined();
    expect(typeof advice.roadConditionsKnown).toBe('boolean');

    // Route recommendation
    expect(advice.recommendedRoute).toBeDefined();
    if (advice.recommendedRoute) {
      expect(advice.recommendedRoute.targetFacilityName).toBeDefined();
      expect(advice.recommendedRoute.distanceKm).toBeGreaterThan(0);
      expect(advice.recommendedRoute.estimatedMinutes).toBeGreaterThan(0);
      expect(advice.recommendedRoute.whyConsideredLowerRisk).toBeDefined();

      // Strict safety disclaimer
      expect(advice.recommendedRoute.disclaimer).toContain('CRITICAL SAFETY NOTICE');
      expect(advice.recommendedRoute.disclaimer).toContain("Turn Around, Don't Drown");
      expect(advice.recommendedRoute.disclaimer).toContain('does NOT guarantee road passability');
    }

    // Alternative Route Comparisons
    expect(Array.isArray(advice.alternativeRouteComparisons)).toBe(true);
    expect(advice.alternativeRouteComparisons?.length).toBeGreaterThanOrEqual(1);

    for (const alt of advice.alternativeRouteComparisons || []) {
      expect(alt.name).toBeDefined();
      expect(typeof alt.distanceKm).toBe('number');
      expect(typeof alt.durationMinutes).toBe('number');
      expect(typeof alt.causewayCrossingsCount).toBe('number');
      expect(typeof alt.isRecommended).toBe('boolean');
      expect(alt.rankingRationale).toBeDefined();
    }
  }, 15000);

  it('marks road condition status as unavailable when operating in fallback mode', async () => {
    const mockOrigin = {
      name: 'Hyderabad Central',
      latitude: 17.385,
      longitude: 78.4867,
      district: 'Hyderabad',
      state: 'Telangana',
      resolutionMethod: 'EXPLICIT_COORDINATES' as const,
      confidence: 'HIGH' as const,
    };

    const mockFacility = {
      id: 'shelter-1',
      name: 'GHMC Disaster Management Center',
      category: 'SHELTER',
      latitude: 17.40,
      longitude: 78.49,
      distanceKm: 2.1,
      contactPhone: '040-23450624',
      address: 'Tank Bund Road, Hyderabad',
      isVerified: true,
      currentAvailability: 'UNKNOWN',
      officialAuthoritySource: 'GHMC Central Zone',
    };

    const advice = await (actionPlanService as any).buildEvacuationAdvice(
      mockOrigin,
      mockFacility,
      'HIGH',
      false
    );

    expect(advice).toBeDefined();
    expect(advice.roadConditionStatus).toBe('CURRENT_ROAD_CONDITIONS_UNAVAILABLE');
    expect(advice.recommendedRoute?.isVerifiedAccessible).toBe(false);
    expect(advice.recommendedRoute?.disclaimer).toContain("Turn Around, Don't Drown");
    expect(advice.recommendedRoute?.disclaimer).toContain("CRITICAL SAFETY NOTICE");
  });
});
