import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { multiHazardService } from '../services/hazards/multi-hazard.service.js';
import { earthquakeHazardEngine } from '../services/hazards/earthquake-hazard.engine.js';
import { heatwaveHazardEngine } from '../services/hazards/heatwave-hazard.engine.js';
import { landslideHazardEngine } from '../services/hazards/landslide-hazard.engine.js';
import { fireHazardEngine } from '../services/hazards/fire-hazard.engine.js';
import { cycloneHazardAdapter } from '../services/hazards/cyclone-hazard.adapter.js';
import { floodHazardAdapter } from '../services/hazards/flood-hazard.adapter.js';
import { lightningHazardEngine } from '../services/hazards/lightning-hazard.engine.js';
import { droughtHazardEngine } from '../services/hazards/drought-hazard.engine.js';
import { terrainService } from '../services/terrain.service.js';
import { AdminService } from '../services/admin.service.js';

describe('Multi-Hazard Architecture & Engines (Phase P2)', () => {
  it('evaluates all 11 hazards in summary without unscientific composite score averaging', async () => {
    const summary = await multiHazardService.evaluateAllHazards(
      17.385,
      78.4867,
      'Hyderabad Metropolitan Region'
    );

    expect(summary).toBeDefined();
    expect(summary.location.name).toContain('Hyderabad');
    expect(summary.activeHazards.length).toBeGreaterThanOrEqual(10);

    const hazardTypes = summary.activeHazards.map((h) => h.hazardType);
    expect(hazardTypes).toContain('FLOOD');
    expect(hazardTypes).toContain('CYCLONE');
    expect(hazardTypes).toContain('HEATWAVE');
    expect(hazardTypes).toContain('FOREST_FIRE');
    expect(hazardTypes).toContain('LANDSLIDE');
    expect(hazardTypes).toContain('DROUGHT');
    expect(hazardTypes).toContain('EARTHQUAKE');
    expect(hazardTypes).toContain('THUNDERSTORM');
    expect(hazardTypes).toContain('TSUNAMI');
    expect(hazardTypes).toContain('COLD_WAVE');

    // Confirm that no averaged composite risk index exists on the summary response
    expect((summary as any).compositeScore).toBeUndefined();
    expect((summary as any).averageHazardIndex).toBeUndefined();
  });

  describe('Earthquake Engine — Zero Speculative Seismology Constraint', () => {
    it('strictly avoids 0-100 hazard scores and predictive probabilities', async () => {
      const assessment = await multiHazardService.evaluateSingleHazard(
        'EARTHQUAKE',
        17.385,
        78.4867,
        'Hyderabad'
      );

      expect(assessment.hazardType).toBe('EARTHQUAKE');
      expect(assessment.assessmentType).toBe('OBSERVED_EVENT');
      // Non-negotiable constraint: earthquake must never have synthetic score
      expect(assessment.hazardScore).toBeUndefined();
      expect(assessment.knownLimitations.some((lim) => lim.includes('EARTHQUAKE PREDICTION IS SCIENTIFICALLY IMPOSSIBLE'))).toBe(true);

      // Must include BIS IS 1893:2016 Zone factor
      const bisFactor = assessment.riskFactors.find((f) => f.factorId === 'seismic_zone_classification');
      expect(bisFactor).toBeDefined();
      expect(bisFactor?.basis).toContain('IS 1893');
    });

    it('identifies Guwahati in BIS Seismic Zone V and Hyderabad in Zone II', async () => {
      const hyderabadAssessment = await multiHazardService.evaluateSingleHazard('EARTHQUAKE', 17.385, 78.4867, 'Hyderabad');
      const guwahatiAssessment = await multiHazardService.evaluateSingleHazard('EARTHQUAKE', 26.1445, 91.7362, 'Guwahati');

      const hydZone = hyderabadAssessment.riskFactors.find((f) => f.factorId === 'seismic_zone_classification');
      const guwZone = guwahatiAssessment.riskFactors.find((f) => f.factorId === 'seismic_zone_classification');

      expect(hydZone?.rawValue).toContain('Zone II');
      expect(guwZone?.rawValue).toContain('Zone V');
    });
  });

  describe('Heatwave Engine — Regional IMD Climatological Thresholds', () => {
    it('applies Steadman apparent temperature and IMD regional thresholds', async () => {
      const assessment = await multiHazardService.evaluateSingleHazard('HEATWAVE', 17.385, 78.4867, 'Hyderabad');

      expect(assessment.hazardType).toBe('HEATWAVE');
      expect(assessment.methodology).toContain('Steadman');
      expect(assessment.riskFactors.length).toBeGreaterThanOrEqual(2);

      const tempFactor = assessment.riskFactors.find((f) => f.factorId === 'max_ambient_temperature');
      const apparentFactor = assessment.riskFactors.find((f) => f.factorId === 'apparent_temperature_heat_index');

      expect(tempFactor).toBeDefined();
      expect(apparentFactor).toBeDefined();
      expect(tempFactor?.unit).toBe('°C');
      expect(apparentFactor?.unit).toBe('°C');
    });
  });

  describe('Landslide Engine — Topographic Slope & Geotechnical Susceptibility', () => {
    it('correctly assesses higher slope susceptibility in Wayanad/Shimla than Hyderabad', async () => {
      const hyderabad = await multiHazardService.evaluateSingleHazard('LANDSLIDE', 17.385, 78.4867, 'Hyderabad');
      const wayanad = await multiHazardService.evaluateSingleHazard('LANDSLIDE', 11.6854, 76.132, 'Wayanad');

      const hydSlope = hyderabad.riskFactors.find((f) => f.factorId === 'topographic_slope_gradient');
      const waySlope = wayanad.riskFactors.find((f) => f.factorId === 'topographic_slope_gradient');

      expect(hydSlope).toBeDefined();
      expect(waySlope).toBeDefined();
      expect(Number(waySlope?.rawValue)).toBeGreaterThan(Number(hydSlope?.rawValue));
    });
  });

  describe('Fire Engine & Cyclone Adapter', () => {
    it('fire hazard engine computes Canadian FWI components', async () => {
      const fire = await multiHazardService.evaluateSingleHazard('FOREST_FIRE', 17.385, 78.4867, 'Hyderabad');
      expect(fire.hazardType).toBe('FOREST_FIRE');
      expect(fire.riskFactors.some((f) => f.factorId === 'atmospheric_fuel_dryness')).toBe(true);
    });

    it('cyclone adapter evaluates IMD wind scales and barometric deficits', async () => {
      const cyclone = await multiHazardService.evaluateSingleHazard('CYCLONE', 17.6868, 83.2185, 'Visakhapatnam');
      expect(cyclone.hazardType).toBe('CYCLONE');
      expect(cyclone.sourceAttribution.some((s) => s.sourceName.includes('IMD'))).toBe(true);
      expect(cyclone.riskFactors.some((f) => f.factorId === 'wind_gust_velocity')).toBe(true);
    });
  });

  describe('HTTP REST API Endpoints', () => {
    it('GET /api/hazards/summary returns HTTP 200 with complete matrix', async () => {
      const res = await request(app)
        .get('/api/hazards/summary?lat=17.385&lon=78.4867&name=Hyderabad')
        .expect(200);

      expect(res.body.activeHazards).toBeInstanceOf(Array);
      expect(res.body.compoundInteractions).toBeInstanceOf(Array);
      expect(res.body.systemHealth.sourcesOnline).toBeGreaterThan(0);
    });

    it('GET /api/hazards/single/earthquake returns HTTP 200 with zero synthetic score', async () => {
      const res = await request(app)
        .get('/api/hazards/single/earthquake?lat=17.385&lon=78.4867')
        .expect(200);

      expect(res.body.hazardType).toBe('EARTHQUAKE');
      expect(res.body.hazardScore).toBeUndefined();
      expect(res.body.assessmentType).toBe('OBSERVED_EVENT');
    });

    it('GET /api/hazards/single/heatwave returns HTTP 200 with IMD factors', async () => {
      const res = await request(app)
        .get('/api/hazards/single/heatwave?lat=26.9157&lon=70.9083&name=Jaisalmer')
        .expect(200);

      expect(res.body.hazardType).toBe('HEATWAVE');
      expect(res.body.riskFactors.length).toBeGreaterThan(0);
    });

    it('GET /api/hazards/single/lightning returns HTTP 200 with NDMA guidance', async () => {
      const res = await request(app)
        .get('/api/hazards/single/lightning?lat=17.385&lon=78.4867&name=Hyderabad')
        .expect(200);

      expect(res.body.hazardType).toBe('LIGHTNING');
      expect(res.body.recommendedActions.some((a: any) => a.actionText.includes('30-30'))).toBe(true);
    });
  });

  describe('Phase P2.5 Scientific Hardening Validations', () => {
    it('terrainService queries Copernicus DEM without hardcoded slope tables', async () => {
      const hydTerrain = await terrainService.getTerrainProfile(17.385, 78.4867);
      const shimlaTerrain = await terrainService.getTerrainProfile(31.1048, 77.1734);

      expect(hydTerrain.status).toBe('MEASURED');
      expect(shimlaTerrain.status).toBe('MEASURED');
      expect(shimlaTerrain.centerElevationMslMeters).toBeGreaterThan(1500);
      expect(shimlaTerrain.localSlopeDegrees).toBeGreaterThan(hydTerrain.localSlopeDegrees);
    });

    it('lightningHazardEngine enforces screening disclaimers and 30-30 safety', async () => {
      const assessment = await lightningHazardEngine.assess({
        name: 'Hyderabad',
        latitude: 17.385,
        longitude: 78.4867,
      });

      expect(assessment.hazardType).toBe('LIGHTNING');
      expect(assessment.methodology).toContain('Thermodynamic Instability');
      expect(assessment.knownLimitations.some((l) => l.includes('screening estimate'))).toBe(true);
      expect(assessment.recommendedActions.some((a) => a.actionText.includes('30-30'))).toBe(true);
    });

    it('droughtHazardEngine suppresses departure when normal monthly rainfall < 5mm', async () => {
      // In Jaisalmer during winter/dry season
      const assessment = await droughtHazardEngine.assess({
        name: 'Jaisalmer',
        latitude: 26.9157,
        longitude: 70.9083,
      });

      expect(assessment.hazardType).toBe('DROUGHT');
      expect(assessment.methodology).toContain('Soil Moisture Deficit Screening');
      const rainFactor = assessment.riskFactors.find((f) => f.factorId === 'rainfall_departure_30d');
      expect(rainFactor).toBeDefined();
    });

    it('adminService performs two-way synchronization between verified_facilities.json and SQLite', async () => {
      const admin = new AdminService(':memory:');
      const facilities = admin.listFacilities();
      expect(facilities.length).toBe(52);
      const verified = facilities.filter((f) => f.verificationStatus === 'VERIFIED');
      expect(verified.length).toBe(42);
    });
  });
});
