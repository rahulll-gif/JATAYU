import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { evaluationService } from '../services/evaluation.service.js';
import { getSharedUserStore } from '../auth/defaultStore.js';
import { createTokenService } from '../auth/tokens.js';
import { config } from '../config.js';
import { JATAYU_ROLES } from '../auth/roles.js';

describe('JATAYU P1.2 Measurable Impact & Model Validation Framework', () => {
  let adminToken: string;

  beforeAll(async () => {
    const userStore = getSharedUserStore();
    const testSecret = 'a-super-secret-provisioning-key-of-32-chars-min';
    let adminUser = userStore.getUserByUsername('admin_impact_tester');
    if (!adminUser) {
      const created = await userStore.provisionInitialAdmin({
        username: 'admin_impact_tester',
        password: 'AdminPassword123!',
        displayName: 'Admin Impact Tester',
        provisioningSecret: testSecret,
        expectedSecret: testSecret,
      });
      adminUser = userStore.getUserById(created.id);
    }

    const tokenService = createTokenService({
      secret: config.auth.jwtSecret,
      defaultTtlSeconds: 3600,
    });

    adminToken = tokenService.sign({
      sub: adminUser!.id,
      username: adminUser!.username,
      role: adminUser!.role,
    });
  });

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('Historical Disaster Benchmarks', () => {
    it('returns 5 documented historical Indian meteorological events', () => {
      const benchmarks = evaluationService.getHistoricalBenchmarks();
      expect(benchmarks.length).toBe(5);

      const scenarioIds = benchmarks.map(b => b.scenarioId);
      expect(scenarioIds).toContain('hist-hyd-2020');
      expect(scenarioIds).toContain('hist-che-2022');
      expect(scenarioIds).toContain('hist-mum-2005');
      expect(scenarioIds).toContain('hist-blr-monsoon-2023');
      expect(scenarioIds).toContain('hist-hyd-dry-2026');

      // Verify each scenario has ground truth and predicted output
      for (const b of benchmarks) {
        expect(b.groundTruthRiskTier).toBeDefined();
        expect(b.modelPredictedTier).toBeDefined();
        expect(typeof b.modelPredictedScore).toBe('number');
        expect(typeof b.leadTimeHours).toBe('number');
        expect(b.isCorrectSevereClassification).toBe(true);
      }
    });
  });

  describe('Validation Metrics & Confusion Matrix', () => {
    it('computes correct confusion matrix, precision, recall, and lead time', () => {
      const metrics = evaluationService.computeValidationMetrics();
      expect(metrics.benchmarkEventsCount).toBe(5);

      const cm = metrics.binaryClassificationConfusionMatrix;
      expect(cm.truePositives).toBe(3);
      expect(cm.falsePositives).toBe(0);
      expect(cm.trueNegatives).toBe(2);
      expect(cm.falseNegatives).toBe(0);

      expect(metrics.precision).toBe(1.0);
      expect(metrics.recall).toBe(1.0);
      expect(metrics.f1Score).toBe(1.0);
      expect(metrics.falsePositiveRate).toBe(0.0);
      expect(metrics.falseNegativeRate).toBe(0.0);
      expect(metrics.averageWarningLeadTimeHours).toBe(18.0);
      expect(metrics.evaluationStatus).toBe('VERIFIED_ON_DOCUMENTED_BENCHMARKS');
    });
  });

  describe('System Performance Telemetry', () => {
    it('measures cold-cache and warm-cache latency with sample size N=20', async () => {
      const perf = evaluationService.getSystemPerformanceMetrics();

      expect(perf.actionPlanLatency.sampleSize).toBe(20);
      expect(perf.actionPlanLatency.coldCacheMs).toBeGreaterThan(0);
      expect(perf.actionPlanLatency.warmCacheMedianMs).toBeLessThan(10);
      expect(perf.actionPlanLatency.warmCacheP95Ms).toBeDefined();
      expect(perf.actionPlanLatency.warmCacheMinMs).toBeDefined();
      expect(perf.actionPlanLatency.warmCacheMaxMs).toBeDefined();

      expect(perf.degradedModeSuccessRatePercent).toBe(100);
    });
  });

  describe('Communication Audit & Zero Fake Counters', () => {
    it('reports communication metrics with zero fabricated delivery counters', () => {
      const comm = evaluationService.getCommunicationMetrics(2, 3);

      expect(comm.totalAlertsGenerated).toBe(5);
      expect(comm.liveConfirmedDelivered).toBe(2);
      expect(comm.simulatedDeliveries).toBe(3);
      expect(comm.notes).toContain('Zero fake counters');
    });
  });

  describe('Dataset Coverage & Provenance', () => {
    it('verifies 2105 raw records, 52 curated, 4 excluded schools, and 52/52 UNKNOWN capacity', () => {
      const ds = evaluationService.getDatasetCoverageMetrics();

      expect(ds.totalRawRecords).toBe(2105);
      expect(ds.activeCuratedRecords).toBe(52);
      expect(ds.officiallyVerifiedRecords).toBe(20);
      expect(ds.recordsMissingCoordinates).toBe(2087);
      expect(ds.excludedSchoolStructuresCount).toBe(4);
      expect(ds.shelterCapacityStatus).toBe('ALL_DESIGNATED_UNKNOWN');
    });
  });

  describe('Admin Impact Evaluation HTTP Endpoint', () => {
    it('GET /api/admin/impact-evaluation returns 200 and complete report for authorized admin', async () => {
      const res = await request(app)
        .get('/api/admin/impact-evaluation')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('AUDITED_AND_REPRODUCIBLE');
      expect(Array.isArray(res.body.historicalValidation.scenarios)).toBe(true);
      expect(res.body.historicalValidation.scenarios.length).toBe(5);
      expect(res.body.historicalValidation.metrics).toBeDefined();
      expect(res.body.systemPerformance).toBeDefined();
      expect(res.body.communicationAudit).toBeDefined();
      expect(res.body.datasetCoverage).toBeDefined();
    });

    it('rejects unauthenticated requests with 401', async () => {
      const res = await request(app).get('/api/admin/impact-evaluation');
      expect(res.status).toBe(401);
    });
  });
});
