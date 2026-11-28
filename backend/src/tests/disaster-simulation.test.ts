import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { simulationService } from '../services/simulation.service.js';

describe('JATAYU End-to-End Disaster Simulation Mode (P0.4)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Retrieves available simulation scenarios including Hyderabad Musi River primary', async () => {
    const res = await request(app).get('/api/disaster/simulation-scenarios');
    expect(res.status).toBe(200);
    expect(res.body.scenarios.length).toBeGreaterThanOrEqual(2);
    expect(res.body.primaryScenarioId).toBe('hyderabad_musi_flood');

    const hyd = res.body.scenarios.find((s: any) => s.scenarioId === 'hyderabad_musi_flood');
    expect(hyd).toBeDefined();
    expect(hyd.name).toContain('Hyderabad');
    expect(hyd.disasterType).toBe('URBAN_INUNDATION');
    expect(hyd.defaultLocation.district).toBe('Hyderabad');
  });

  it('2. Executes complete end-to-end Hyderabad flooding simulation pipeline with 12 steps', async () => {
    const res = await request(app)
      .post('/api/disaster/simulate')
      .send({
        scenarioId: 'hyderabad_musi_flood',
        severity: 'CRITICAL',
        precipitationMmH: 45,
        language: 'en',
      });

    if (res.status !== 200) {
      console.error('Simulate route error response:', res.status, res.body);
    }

    expect(res.status).toBe(200);
    const data = res.body;

    // Simulation Identity
    expect(data.simulationId).toMatch(/^sim_run_/);
    expect(data.isStrictlyIsolated).toBe(true);
    expect(data.scenario.scenarioId).toBe('hyderabad_musi_flood');

    // 12-Step Timeline Check
    expect(Array.isArray(data.timeline)).toBe(true);
    expect(data.timeline.length).toBe(12);
    expect(data.timeline[0].stepName).toContain('Initialize');
    expect(data.timeline[4].stepName).toContain('Action Plan');
    expect(data.timeline[8].stepName).toContain('Multi-Channel');
    expect(data.timeline[11].stepName).toContain('Finalize');

    // Action Plan Generated
    expect(data.actionPlan).toBeDefined();
    expect(data.actionPlan.isSimulation).toBe(true);
    expect(data.actionPlan.resolvedLocation.district).toBe('Hyderabad');
    expect(data.actionPlan.verifiedEmergencyShelters.length).toBeGreaterThan(0);
    expect(data.actionPlan.verifiedGovernmentHospitals.length).toBeGreaterThan(0);

    // Canonical Alert Contract
    expect(data.canonicalAlert).toBeDefined();
    expect(data.canonicalAlert.isSimulation).toBe(true);
    expect(data.canonicalAlert.approvalStatus).toBe('SIMULATION_ONLY');

    // Multi-Channel Dispatch Report (Dry-Run / Simulated)
    expect(data.dispatchReport).toBeDefined();
    expect(data.dispatchReport.isSimulation).toBe(true);
    expect(data.dispatchReport.summary.simulatedChannels).toBe(5);
    expect(data.dispatchReport.channelResults.WEBSITE.status).toBe('SIMULATED');
    expect(data.dispatchReport.channelResults.TELEGRAM.status).toBe('SIMULATED');
    expect(data.dispatchReport.channelResults.WHATSAPP.status).toBe('SIMULATED');
    expect(data.dispatchReport.channelResults.SMS.status).toBe('SIMULATED');
    expect(data.dispatchReport.channelResults.VOICE_AGENT.status).toBe('SIMULATED');

    // Source Attribution & Limitations
    expect(Array.isArray(data.sourceAttribution)).toBe(true);
    expect(data.verificationAudit.realTimeVacancyStatus).toBe('UNKNOWN_MANDATE_ENFORCED');
  });

  it('3. Supports simulation execution in Telugu with native localized action plan', async () => {
    const res = await request(app)
      .post('/api/disaster/simulate')
      .send({
        scenarioId: 'hyderabad_musi_flood',
        language: 'te',
      });

    expect(res.status).toBe(200);
    expect(res.body.actionPlan.language).toBe('te');
    expect(res.body.actionPlan.recommendedPreparednessActions.immediate[0]).toContain('ముంపు');
    expect(res.body.canonicalAlert.language).toBe('te');
  });

  it('4. Records and retrieves simulation history', async () => {
    const res = await request(app).get('/api/disaster/simulation-history');
    expect(res.status).toBe(200);
    expect(res.body.count).toBeGreaterThanOrEqual(1);
    expect(res.body.history[0].simulationId).toBeDefined();
  });
});
