import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  CommunicationOrchestrator,
  communicationOrchestrator,
} from '../services/communication-orchestrator.service.js';
import { CanonicalDisasterAlert } from '../types/canonical-alert.types.js';

describe('JATAYU Multi-Channel Communication Engine (P0.2)', () => {
  const sampleAlert: CanonicalDisasterAlert = {
    alertId: 'alt_hyd_flood_001',
    eventId: 'evt_hyd_musi_2026',
    disasterType: 'URBAN_INUNDATION',
    severity: 'CRITICAL',
    affectedLocation: 'Hyderabad Old City (Musi River Basin)',
    geographicScope: {
      state: 'Telangana',
      district: 'Hyderabad',
      locality: 'Afzal Gunj / Chaderghat',
      coordinates: { latitude: 17.385, longitude: 78.4867 },
    },
    title: 'Severe Musi River Flash Inundation Warning',
    summary: 'Cloudburst accumulation of 180mm has caused Musi riverbank overflow. Low-lying colonies are inundated.',
    recommendedActions: [
      'Move to higher floors or nearest community shelter immediately.',
      'Do not walk, drive, or attempt to cross Chaderghat or Moosarambagh causeways.',
      'Switch off electrical mains at the breaker.',
    ],
    emergencyResources: {
      helplineNumbers: [
        { name: 'National Emergency', number: '112', category: 'RESCUE' },
        { name: 'GHMC Central Control', number: '040-21111111', category: 'MUNICIPAL' },
        { name: 'Ambulance', number: '108', category: 'MEDICAL' },
      ],
      nearestSheltersCount: 3,
      nearestHospitalsCount: 4,
      recommendedSafeRouteAvailable: true,
      evacuationRecommended: true,
    },
    officialSources: [
      {
        sourceId: 'imd_nowcast_rss',
        sourceName: 'India Meteorological Department (IMD)',
        timestamp: new Date().toISOString(),
      },
    ],
    verificationStatus: 'VERIFIED',
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 12 * 3600 * 1000).toISOString(),
    language: 'en',
    approvalStatus: 'MANUALLY_APPROVED',
    isSimulation: false,
  };

  it('1. Formats channel-specific messages accurately for Telegram, WhatsApp, SMS, and Voice', () => {
    const orchestrator = new CommunicationOrchestrator();

    // Telegram
    const tg = orchestrator.formatTelegramMessage(sampleAlert);
    expect(tg).toContain('JATAYU DISASTER ADVISORY: SEVERE MUSI RIVER FLASH INUNDATION WARNING');
    expect(tg).toContain('040-21111111');
    expect(tg).toContain('https://jatayu.resilience.in/map');

    // WhatsApp
    const wa = orchestrator.formatWhatsAppMessage(sampleAlert);
    expect(wa).toContain('JATAYU EMERGENCY ALERT');
    expect(wa).toContain('112');
    expect(wa).toContain('Do not cross floodwaters');

    // SMS (fits within 160 chars)
    const sms = orchestrator.formatSmsMessage(sampleAlert);
    expect(sms.length).toBeLessThanOrEqual(160);
    expect(sms).toContain('JATAYU ALERT (CRITICAL)');
    expect(sms).toContain('112');

    // Voice Agent script
    const voice = orchestrator.formatVoiceScript(sampleAlert);
    expect(voice).toContain('official disaster advisory from JATAYU');
    expect(voice).toContain('call 1 1 2');
  });

  it('2. Dispatches alert in dry-run mode across all 5 channels with delivery results', async () => {
    const orchestrator = new CommunicationOrchestrator();
    const report = await orchestrator.dispatchAlert(sampleAlert, { dryRun: true });

    expect(report.alertId).toBe(sampleAlert.alertId);
    expect(report.summary.totalChannels).toBe(5);
    expect(report.channelResults.WEBSITE.status).toBe('SIMULATED');
    expect(report.channelResults.TELEGRAM.status).toBe('SIMULATED');
    expect(report.channelResults.WHATSAPP.status).toBe('SIMULATED');
    expect(report.channelResults.SMS.status).toBe('SIMULATED');
    expect(report.channelResults.VOICE_AGENT.status).toBe('SIMULATED');
  });

  it('3. Enforces strict simulation isolation invariant (rejects live dispatch of simulated alert)', async () => {
    const orchestrator = new CommunicationOrchestrator();
    const simulatedAlert: CanonicalDisasterAlert = {
      ...sampleAlert,
      alertId: 'sim_drill_999',
      isSimulation: true,
    };

    // Attempting live production delivery with simulated alert MUST throw security violation error
    await expect(
      orchestrator.dispatchAlert(simulatedAlert, { dryRun: false, forceSimulated: false })
    ).rejects.toThrow(/SECURITY INVARIANT VIOLATION/);
  });

  it('4. Successfully isolates and reports simulated alerts with SIMULATION_ONLY approval', async () => {
    const orchestrator = new CommunicationOrchestrator();
    const simulatedAlert: CanonicalDisasterAlert = {
      ...sampleAlert,
      alertId: 'sim_drill_888',
      isSimulation: true,
    };

    const report = await orchestrator.dispatchAlert(simulatedAlert, { dryRun: true });
    expect(report.approvalStatus).toBe('SIMULATION_ONLY');
    expect(report.isSimulation).toBe(true);
    expect(report.summary.simulatedChannels).toBe(5);
  });

  it('5. Evaluates approval status: unverified high-impact alert requires review', () => {
    const orchestrator = new CommunicationOrchestrator();
    const unreviewedAlert: CanonicalDisasterAlert = {
      ...sampleAlert,
      approvalStatus: 'PENDING_REVIEW',
      verificationStatus: 'PARTIALLY_VERIFIED',
    };

    const status = orchestrator.evaluateApproval(unreviewedAlert);
    expect(status).toBe('PENDING_REVIEW');
  });
});
