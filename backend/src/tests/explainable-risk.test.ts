import { describe, it, expect, vi, beforeEach } from 'vitest';
import { actionPlanService } from '../services/action-plan.service.js';
import { routeService } from '../services/route.service.js';

describe('JATAYU P1.1 Explainable Disaster Intelligence & Stage 0 Location Resolution', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    actionPlanService.clearCache();
  });

  describe('Stage 0: Location Resolution Ambiguity & Fallback', () => {
    it('returns UNRESOLVED_REGIONAL_FALLBACK and isRegionalEstimate=true for unknown locality', async () => {
      // Mock geocodeAddress to return empty immediately (unknown place)
      vi.spyOn(routeService, 'geocodeAddress').mockResolvedValue([]);

      const plan = await actionPlanService.generateActionPlan({
        locality: 'NonExistentGhostTown99999',
        preferredLanguage: 'en',
      });

      expect(plan.resolvedLocation).toBeDefined();
      expect(plan.resolvedLocation.resolutionMethod).toBe('UNRESOLVED_REGIONAL_FALLBACK');
      expect(plan.resolvedLocation.confidence).toBe('LOW');
      expect(plan.resolvedLocation.isRegionalEstimate).toBe(true);
      expect(plan.resolvedLocation.clarificationMessage).toContain('could not be pinpointed');
      expect(plan.resolvedLocation.unresolvedQuery).toBe('NonExistentGhostTown99999');

      // District-level estimate should still be valid fallback
      expect(plan.resolvedLocation.district).toBe('Hyderabad');
      expect(plan.resolvedLocation.state).toBe('Telangana');

      // The limitations list must explicitly highlight regional estimate
      expect(plan.limitationsAndUncertainties[0]).toContain('REGIONAL ESTIMATE NOTICE');
    }, 15000);

    it('resolves explicit coordinates with HIGH confidence and not a regional estimate', async () => {
      const plan = await actionPlanService.generateActionPlan({
        latitude: 17.385,
        longitude: 78.4867,
        preferredLanguage: 'en',
      });

      expect(plan.resolvedLocation.resolutionMethod).toBe('EXPLICIT_COORDINATES');
      expect(plan.resolvedLocation.confidence).toBe('HIGH');
      expect(plan.resolvedLocation.isRegionalEstimate).toBe(false);
    });
  });

  describe('P1.1: Explainable Risk Factor Breakdown & Deterministic Weights', () => {
    it('exposes exact factor weights (0.35, 0.30, 0.20, 0.15) and raw units', async () => {
      const plan = await actionPlanService.generateActionPlan({
        latitude: 17.385,
        longitude: 78.4867,
        preferredLanguage: 'en',
      });

      expect(plan.riskSummary.modelMethodologyVersion).toBe('JATAYU-HEURISTIC-v2.1');
      expect(['URBAN_FLASH_FLOOD', 'FLOOD_INUNDATION']).toContain(plan.riskSummary.hazardType);
      expect(plan.riskSummary.contributingFactorsBreakdown).toBeDefined();

      const breakdown = plan.riskSummary.contributingFactorsBreakdown as any;
      expect(breakdown.intensity.nominalWeight).toBe(0.35);
      expect(breakdown.accumulation.nominalWeight).toBe(0.30);
      expect(breakdown.soilSaturation.nominalWeight).toBe(0.20);
      expect(breakdown.topography.nominalWeight).toBe(0.15);

      // Verify explanations array
      expect(plan.riskFactorExplanations.length).toBeGreaterThanOrEqual(4);

      const intensityExp = plan.riskFactorExplanations.find(e => e.factorId === 'rainfall_intensity');
      expect(intensityExp).toBeDefined();
      expect(intensityExp?.unit).toBe('mm/h');
      expect(intensityExp?.nominalWeight).toBe(0.35);
      expect(typeof intensityExp?.rawValue).toBe('number');
      expect(typeof intensityExp?.calculatedContribution).toBe('number');
      expect(intensityExp?.sourceAttribution).toContain('Open-Meteo');

      const accumExp = plan.riskFactorExplanations.find(e => e.factorId === 'rainfall_accumulation');
      expect(accumExp).toBeDefined();
      expect(accumExp?.unit).toBe('mm');
      expect(accumExp?.nominalWeight).toBe(0.30);

      const soilExp = plan.riskFactorExplanations.find(e => e.factorId === 'soil_saturation');
      expect(soilExp).toBeDefined();
      expect(soilExp?.unit).toBe('m³/m³');
      expect(soilExp?.nominalWeight).toBe(0.20);

      const slopeExp = plan.riskFactorExplanations.find(e => e.factorId === 'topographic_vulnerability');
      expect(slopeExp).toBeDefined();
      expect(slopeExp?.nominalWeight).toBe(0.15);
    });

    it('performs dynamic re-normalization so active weights sum to 1.0', async () => {
      const plan = await actionPlanService.generateActionPlan({
        latitude: 17.385,
        longitude: 78.4867,
        preferredLanguage: 'en',
      });

      const activeSum = plan.riskFactorExplanations.reduce(
        (sum, e) => sum + (e.normalizedWeight || 0),
        0
      );

      // Sum of normalized weights should equal 1.0 (allowing small floating point rounding)
      expect(activeSum).toBeCloseTo(1.0, 2);
    });

    it('generates plain-language multilingual explanations in Hindi, Telugu, and Tamil', async () => {
      const [planHi, planTe, planTa] = await Promise.all([
        actionPlanService.generateActionPlan({ latitude: 17.385, longitude: 78.4867, preferredLanguage: 'hi' }),
        actionPlanService.generateActionPlan({ latitude: 17.385, longitude: 78.4867, preferredLanguage: 'te' }),
        actionPlanService.generateActionPlan({ latitude: 17.385, longitude: 78.4867, preferredLanguage: 'ta' }),
      ]);

      const hiText = planHi.riskFactorExplanations[0].plainLanguageExplanation || planHi.riskFactorExplanations[0].explanation;
      const teText = planTe.riskFactorExplanations[0].plainLanguageExplanation || planTe.riskFactorExplanations[0].explanation;
      const taText = planTa.riskFactorExplanations[0].plainLanguageExplanation || planTa.riskFactorExplanations[0].explanation;

      expect(hiText).toBeDefined();
      expect(teText).toBeDefined();
      expect(taText).toBeDefined();

      // Check language specific scripts
      // Hindi Devanagari range \u0900-\u097F
      expect(/[\u0900-\u097F]/.test(hiText!)).toBe(true);
      // Telugu range \u0C00-\u0C7F
      expect(/[\u0C00-\u0C7F]/.test(teText!)).toBe(true);
      // Tamil range \u0B80-\u0BFF
      expect(/[\u0B80-\u0BFF]/.test(taText!)).toBe(true);
    });
  });
});
