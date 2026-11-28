import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { actionPlanService } from '../services/action-plan.service.js';
import { sourceRegistryService } from '../services/source-registry.service.js';

describe('JATAYU Disaster Action Plan Engine (P0.1) & Dataset Validation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Generates complete 14-point disaster action plan with explicit coordinates', async () => {
    const plan = await actionPlanService.generateActionPlan({
      latitude: 17.385,
      longitude: 78.4867,
      district: 'Hyderabad',
      state: 'Telangana',
      preferredLanguage: 'en',
    });

    // 1. Resolved Location
    expect(plan.resolvedLocation).toBeDefined();
    expect(plan.resolvedLocation.latitude).toBeCloseTo(17.385, 2);
    expect(plan.resolvedLocation.longitude).toBeCloseTo(78.4867, 2);
    expect(plan.resolvedLocation.resolutionMethod).toBe('EXPLICIT_COORDINATES');

    // 2. Current Conditions
    expect(plan.currentConditions).toBeDefined();
    expect(typeof plan.currentConditions.temperatureC).toBe('number');
    expect(typeof plan.currentConditions.precipitationMmH).toBe('number');

    // 3. Official Warnings
    expect(Array.isArray(plan.officialDisasterWarnings)).toBe(true);
    expect(plan.officialDisasterWarnings.length).toBeGreaterThan(0);

    // 4. Risk Classification
    expect(plan.riskSummary).toBeDefined();
    expect(plan.riskSummary.isOfficialClassification).toBe(false);
    expect(plan.riskSummary.modelType).toContain('JATAYU Indicative');

    // 5. Risk Factor Explanations
    expect(Array.isArray(plan.riskFactorExplanations)).toBe(true);

    // 6. Data Completeness & Freshness
    expect(plan.dataFreshness).toBeDefined();
    expect(typeof plan.dataFreshness.completenessScorePercent).toBe('number');

    // 7. Recommended Actions
    expect(plan.recommendedPreparednessActions).toBeDefined();
    expect(plan.recommendedPreparednessActions.immediate.length).toBeGreaterThan(0);
    expect(plan.recommendedPreparednessActions.shortTerm.length).toBeGreaterThan(0);

    // 8. Verified Emergency Shelters
    expect(Array.isArray(plan.verifiedEmergencyShelters)).toBe(true);
    for (const shelter of plan.verifiedEmergencyShelters) {
      expect(shelter.currentAvailability).toBe('UNKNOWN');
      expect(shelter.name.toLowerCase()).not.toContain('unapproved');
    }

    // 9. Verified Government Hospitals
    expect(Array.isArray(plan.verifiedGovernmentHospitals)).toBe(true);

    // 10. Relevant Emergency Helplines
    expect(Array.isArray(plan.relevantEmergencyHelplines)).toBe(true);
    const numbers = plan.relevantEmergencyHelplines.map((h) => h.number);
    expect(numbers).toContain('112');
    expect(numbers).toContain('1070');
    expect(numbers).toContain('108');

    // 11. Evacuation Route Advice
    expect(plan.evacuationRouteAdvice).toBeDefined();
    expect(Array.isArray(plan.evacuationRouteAdvice.warningsToAvoid)).toBe(true);

    // 12. Official Sources
    expect(Array.isArray(plan.officialInformationSources)).toBe(true);
    expect(plan.officialInformationSources.length).toBeGreaterThan(0);

    // 13. Last Updated Timestamp
    expect(plan.lastUpdatedTimestamp).toBeDefined();

    // 14. Important Limitations and Uncertainties
    expect(Array.isArray(plan.limitationsAndUncertainties)).toBe(true);
    expect(plan.limitationsAndUncertainties.some((u) => u.includes('UNKNOWN'))).toBe(true);
  });

  it('2. Excludes unapproved government schools from emergency shelter recommendations', async () => {
    // Audit dataset validation function
    const mockFacilities: any[] = [
      {
        id: 'fac_valid_shelter',
        name: 'Municipal Flood Relief Hall',
        category: 'SHELTER',
        location: { latitude: 17.385, longitude: 78.4867 },
        address: 'Secunderabad',
        verificationStatus: 'OFFICIALLY_VERIFIED',
      },
      {
        id: 'fac_unapproved_school',
        name: 'Government High School Primary Wing',
        category: 'SHELTER', // Misclassified as shelter without documented approval
        location: { latitude: 17.39, longitude: 78.49 },
        address: 'Hyderabad',
        verificationStatus: 'UNVERIFIED',
        hasDocumentedShelterApproval: false,
      },
      {
        id: 'fac_approved_school',
        name: 'Government Model School Relief Center',
        category: 'SHELTER',
        location: { latitude: 17.40, longitude: 78.50 },
        address: 'Hyderabad',
        verificationStatus: 'OFFICIALLY_VERIFIED',
        hasDocumentedShelterApproval: true,
        source: 'Approved shelter by District Collectorate',
      },
    ];

    const audit = sourceRegistryService.validateFacilitiesDataset(mockFacilities);
    expect(audit.schoolsExcludedFromSheltersCount).toBe(1);
    expect(audit.issuesFound.some((i) => i.includes('fac_unapproved_school'))).toBe(true);
  });

  it('3. Responds via HTTP POST /api/disaster/action-plan with 200 and typed schema', async () => {
    const res = await request(app)
      .post('/api/disaster/action-plan')
      .send({
        locality: 'Saidapet',
        district: 'Chennai',
        state: 'Tamil Nadu',
        preferredLanguage: 'ta',
      });

    expect(res.status).toBe(200);
    expect(res.body.planId).toBeDefined();
    expect(res.body.language).toBe('ta');
    expect(res.body.resolvedLocation.district).toBe('Chennai');
    expect(res.body.recommendedPreparednessActions.immediate.length).toBeGreaterThan(0);
    expect(res.body.verifiedGovernmentHospitals.length).toBeGreaterThan(0);
  });

  it('4. Rejects invalid coordinates with HTTP 400', async () => {
    const res = await request(app)
      .post('/api/disaster/action-plan')
      .send({
        latitude: 999, // Invalid latitude
        longitude: 78.4867,
      });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_COORDINATES');
  });

  it('5. Queries source registry via GET /api/disaster/sources', async () => {
    const res = await request(app).get('/api/disaster/sources');
    expect(res.status).toBe(200);
    expect(res.body.totalSources).toBeGreaterThanOrEqual(5);
    expect(res.body.verifiedCount).toBeGreaterThanOrEqual(3);
    expect(Array.isArray(res.body.sources)).toBe(true);
  });

  it('6. Audits datasets via GET /api/disaster/validate-datasets', async () => {
    const res = await request(app).get('/api/disaster/validate-datasets');
    expect(res.status).toBe(200);
    expect(res.body.datasetName).toBe('verified_facilities.json');
    expect(res.body.totalRecords).toBeGreaterThan(0);
    expect(res.body.missingCoordinatesCount).toBe(0);
    expect(res.body.duplicateRecordsCount).toBe(0);
  });

  it('7. Generates Telugu action plan with native emergency instructions', async () => {
    const plan = await actionPlanService.generateActionPlan({
      locality: 'Charminar',
      district: 'Hyderabad',
      state: 'Telangana',
      preferredLanguage: 'te',
    });

    expect(plan.language).toBe('te');
    expect(plan.recommendedPreparednessActions.immediate[0]).toContain('ముంపు');
    expect(plan.relevantEmergencyHelplines.some((h) => h.number === '040-21111111')).toBe(true);
  });
});
