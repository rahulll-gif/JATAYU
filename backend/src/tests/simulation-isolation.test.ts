/**
 * Simulation Isolation & Hardening Tests
 * Verifies that:
 * 1. Simulated events cannot reach production adapters or external providers.
 * 2. Fail-closed security on malformed/conflicting simulation metadata.
 * 3. Simulation history cannot contaminate live alert history or delivery statistics.
 * 4. Inbound Voice Agent retrieves dynamic action-plan data rather than static scripts.
 * 5. GSM-7 vs UCS-2 SMS encoding analysis and emergency number preservation.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { telegramService } from '../services/telegram.service.js';
import { smsService } from '../services/sms.service.js';
import { communicationOrchestrator } from '../services/communication-orchestrator.service.js';
import { CanonicalDisasterAlert } from '../types/canonical-alert.types.js';

describe('Simulation Isolation & Communication Hardening', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. Telegram Adapter Isolation', () => {
    it('never invokes external Telegram API when isSimulation is true', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');

      const result = await telegramService.send({
        recipientIdentifier: '@jatayu_civil_defense',
        renderedMessage: 'TEST EMERGENCY ALERT [DRILL]',
        isSimulation: true,
      });

      expect(result.outcome).toBe('SIMULATED');
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('fails closed when conflicting or inconsistent simulation metadata is passed', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');

      const result = await telegramService.send({
        recipientIdentifier: '@jatayu_civil_defense',
        renderedMessage: 'MANDATORY DRILL [SIMULATION] Message',
        isSimulation: false, // Inconsistent with metadata.isSimulated: true
        metadata: {
          isSimulated: true,
        },
      });

      expect(result.outcome).toBe('FAILED_PERMANENT');
      expect(result.errorCode).toBe('SIMULATION_METADATA_CONFLICT');
      expect(fetchSpy).not.toHaveBeenCalled();
    });
  });

  describe('2. SMS Gateway Simulation Isolation', () => {
    it('bypasses external telecom carriers when isSimulation is true', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');

      const result = await smsService.sendRealSms(
        '+919876543210',
        'FLASH FLOOD WARNING: Seek high ground. Dial 112 for rescue. [SIMULATION]',
        true // isSimulation
      );

      expect(result.success).toBe(true);
      expect(result.provider).toBe('TELECOM_SIMULATOR');
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('analyzes GSM-7 vs UCS-2 encoding and verifies emergency number preservation', () => {
      // GSM-7 message with 112 and 108
      const gsmMessage = 'ALERT: Evacuate low-lying areas. Dial 112 or 108 for help.';
      const gsmAnalysis = smsService.analyzeSmsEncoding(gsmMessage);

      expect(gsmAnalysis.encoding).toBe('GSM-7');
      expect(gsmAnalysis.segmentCount).toBe(1);
      expect(gsmAnalysis.emergencyContactPreserved).toBe(true);
      expect(gsmAnalysis.preservedEmergencyNumbers).toContain('112');
      expect(gsmAnalysis.preservedEmergencyNumbers).toContain('108');

      // Unicode (UCS-2) message in Hindi with 112
      const unicodeMessage = 'चेतावनी: तुरंत सुरक्षित स्थान पर जाएं। सहायता हेतु 112 पर कॉल करें।';
      const ucsAnalysis = smsService.analyzeSmsEncoding(unicodeMessage);

      expect(ucsAnalysis.encoding).toBe('UCS-2');
      expect(ucsAnalysis.maxSegmentCharacters).toBe(70);
      expect(ucsAnalysis.emergencyContactPreserved).toBe(true);
      expect(ucsAnalysis.preservedEmergencyNumbers).toContain('112');
    });
  });

  describe('3. Orchestration Layer Isolation & History Separation', () => {
    const mockAlert: CanonicalDisasterAlert = {
      alertId: `sim_alert_${Date.now()}`,
      eventId: `event_${Date.now()}`,
      disasterType: 'FLOOD',
      severity: 'CRITICAL',
      affectedLocation: 'Hyderabad, Musi River Basin',
      geographicScope: {
        district: 'Hyderabad',
        state: 'Telangana',
        coordinates: {
          latitude: 17.385,
          longitude: 78.4867,
        },
      },
      title: 'SIMULATED FLOOD ALERT - MUSI RIVER BASIN',
      summary: 'Water levels rising rapidly in low-lying corridors.',
      recommendedActions: ['Move to designated high ground immediately. Avoid causeways.'],
      emergencyResources: {
        helplineNumbers: [{ name: 'National Emergency', number: '112', category: 'EMERGENCY' }],
        nearestSheltersCount: 2,
        nearestHospitalsCount: 2,
        recommendedSafeRouteAvailable: true,
        evacuationRecommended: true,
      },
      officialSources: [
        {
          sourceId: 'src_imd',
          sourceName: 'IMD',
          timestamp: new Date().toISOString(),
        },
      ],
      verificationStatus: 'SIMULATED',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
      language: 'en',
      approvalStatus: 'SIMULATION_ONLY',
      isSimulation: true,
      simulationScenarioId: 'sim-hyd-flood-2020',
    };

    it('rejects simulated alerts attempting live dispatch (fails closed)', async () => {
      await expect(
        communicationOrchestrator.dispatchAlert(mockAlert, { dryRun: false })
      ).rejects.toThrow(/SECURITY INVARIANT VIOLATION/);
    });

    it('routes simulated dispatches to sim history without contaminating live statistics', async () => {
      const liveBefore = communicationOrchestrator.getLiveDispatchCount();
      const simBefore = communicationOrchestrator.getSimDispatchCount();

      const report = await communicationOrchestrator.dispatchAlert(mockAlert, { dryRun: true });

      expect(report.isSimulation).toBe(true);
      expect(communicationOrchestrator.getLiveDispatchCount()).toBe(liveBefore);
      expect(communicationOrchestrator.getSimDispatchCount()).toBe(simBefore + 1);

      const retrievedSim = communicationOrchestrator.getDispatchReport(mockAlert.alertId, true);
      expect(retrievedSim).toBeDefined();
      expect(retrievedSim?.isSimulation).toBe(true);

      const retrievedLive = communicationOrchestrator.getDispatchReport(mockAlert.alertId, false);
      expect(retrievedLive).toBeUndefined();
    });
  });

  describe('4. Inbound Voice Agent Dynamic Grounding', () => {
    it('reports inbound assistance architecture at /api/voice/telephony-status', async () => {
      const res = await request(app).get('/api/voice/telephony-status');
      expect(res.status).toBe(200);
      expect(res.body.architecture).toBe('INBOUND_ASSISTANCE_SERVICE');
      expect(res.body.inboundNumber).toBe('08047291469');
      expect(res.body.dynamicGrounding).toBe('LIVE_ACTION_PLAN_ENGINE');
    });

    it('dynamically queries Action Plan Engine on /api/voice/inbound-query', async () => {
      const res = await request(app)
        .post('/api/voice/inbound-query')
        .send({
          locality: 'Saidapet',
          district: 'Chennai',
          state: 'Tamil Nadu',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.inboundNumber).toBe('08047291469');
      expect(res.body.actionPlanId).toMatch(/^plan_/);
      expect(res.body.spokenResponse).toContain('JATAYU Emergency Assistance');
      expect(res.body.spokenResponse).toContain('112');
      expect(res.body.spokenResponse).toContain('108');

      // Check grounding
      const ground = res.body.groundedPlan;
      expect(ground).toBeDefined();
      expect(ground.resolvedLocation.district).toBe('Chennai');
      expect(ground.limitations.some((l: string) => l.includes('UNKNOWN'))).toBe(true);
    });

    it('generates localized responses in Hindi, Telugu, and Tamil', async () => {
      const resHi = await request(app)
        .post('/api/voice/inbound-query')
        .send({ locality: 'Hyderabad', language: 'hi' });
      expect(resHi.status).toBe(200);
      expect(resHi.body.spokenResponse).toContain('जटायु');
      expect(resHi.body.spokenResponse).toContain('112');

      const resTe = await request(app)
        .post('/api/voice/inbound-query')
        .send({ locality: 'Hyderabad', language: 'te' });
      expect(resTe.status).toBe(200);
      expect(resTe.body.spokenResponse).toContain('జటాయు');
      expect(resTe.body.spokenResponse).toContain('112');

      const resTa = await request(app)
        .post('/api/voice/inbound-query')
        .send({ locality: 'Saidapet', language: 'ta' });
      expect(resTa.status).toBe(200);
      expect(resTa.body.spokenResponse).toContain('ஜடாயு');
      expect(resTa.body.spokenResponse).toContain('112');
    });

    it('handles TwiML carrier IVR webhook requests', async () => {
      const res = await request(app)
        .post('/api/voice/twiml')
        .send({ SpeechResult: 'Hyderabad', Digits: '1' });
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/xml');
      expect(res.text).toContain('<Response>');
      expect(res.text).toContain('112');
    });
  });
});
