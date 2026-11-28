import { IHazardEngine, SingleHazardAssessment, HazardLocation } from '../../types/multi-hazard.types.js';
import { RiskService } from '../risk.service.js';

export class FloodHazardAdapter implements IHazardEngine {
  readonly hazardType = 'FLOOD' as const;
  readonly methodologyName = 'JATAYU-HEURISTIC-v2.1';
  readonly methodologyVersion = '2.1.0';
  private riskService = new RiskService();

  public async assess(
    location: HazardLocation,
    options?: { isSimulated?: boolean; scenarioId?: string }
  ): Promise<SingleHazardAssessment> {
    const assessment = await this.riskService.assessRisk(
      location.latitude,
      location.longitude,
      location.name
    );

    const now = new Date().toISOString();
    const validUntil = new Date(Date.now() + 6 * 3600 * 1000).toISOString();

    const severityMap: Record<string, any> = {
      CRITICAL: 'CRITICAL',
      HIGH: 'HIGH',
      ELEVATED: 'ELEVATED',
      GUARDED: 'GUARDED',
      LOW: 'LOW',
    };

    const severity = severityMap[assessment.overallRiskLevel] || 'GUARDED';

    return {
      hazardType: 'FLOOD',
      assessmentId: `haz_flood_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      assessmentType: options?.isSimulated ? 'SIMULATED_EVENT' : 'HEURISTIC_RISK_ESTIMATE',
      location,
      geographicCoverage: { scope: 'LOCAL', radiusKm: 15 },
      timestamp: assessment.assessedAt || now,
      validUntil,
      methodology: 'JATAYU Multi-Factor Inundation Heuristic',
      methodologyVersion: this.methodologyVersion,
      severity,
      hazardScore: assessment.riskScore,
      confidence: assessment.dataConfidence === 'HIGH' ? 'HIGH' : assessment.dataConfidence === 'LOW' ? 'LOW' : 'MEDIUM',
      headline: `Inundation Screening: ${assessment.overallRiskLevel} Risk (${assessment.riskScore}/100)`,
      summary: assessment.explanation?.summary || 'Hydrodynamic screening based on rainfall accumulation and terrain slope.',
      riskFactors: [
        {
          factorId: 'rainfall_intensity',
          factorName: 'Peak Rainfall Intensity (1h)',
          basis: 'ECMWF / Open-Meteo High-Resolution NWP',
          rawValue: assessment.metrics.peakIntensity1hMm,
          unit: 'mm/h',
          status: assessment.factors.rainfallIntensity.status,
          nominalWeight: 0.35,
          contributionPoints: assessment.factors.rainfallIntensity.score * 0.35,
          threshold: '> 15 mm/h (Heavy), > 50 mm/h (Extreme)',
          explanation: 'Peak hourly precipitation over the upcoming 6-hour forecast window.',
        },
        {
          factorId: 'rainfall_accumulation',
          factorName: '48h Cumulative Rainfall (Observed + Forecast)',
          basis: 'IMD Adapted Cumulative Precipitation Guidance',
          rawValue: (assessment.metrics.past24hRainfallMm || 0) + assessment.metrics.next24hRainfallMm,
          unit: 'mm',
          status: assessment.factors.rainfallAccumulation.status,
          nominalWeight: 0.30,
          contributionPoints: assessment.factors.rainfallAccumulation.score * 0.30,
          threshold: '> 64.5 mm (Heavy), > 115.5 mm (Very Heavy)',
          explanation: 'Combined volume of past 24h antecedent rainfall plus 24h prospective rainfall.',
        },
        {
          factorId: 'soil_saturation',
          factorName: 'Root-Zone Soil Moisture (0–7 cm)',
          basis: 'ERA5 Land Reanalysis / Infiltration Heuristic',
          rawValue: assessment.metrics.soilMoistureVolumetricPercent ?? 'UNAVAILABLE',
          unit: 'm³/m³',
          status: assessment.factors.soilSaturation.status,
          nominalWeight: 0.20,
          contributionPoints: (assessment.factors.soilSaturation.score || 0) * 0.20,
          threshold: '>= 0.38 m³/m³ (Field Saturation)',
          explanation: 'Upper soil column saturation determining immediate rainfall-to-runoff conversion fraction.',
        },
        {
          factorId: 'topographic_elevation',
          factorName: 'Topographic Elevation & Local Slope',
          basis: 'Copernicus 30m Global DEM',
          rawValue: assessment.metrics.elevationMeters ?? 'UNAVAILABLE',
          unit: 'm MSL',
          status: assessment.factors.topographicVulnerability.status,
          nominalWeight: 0.15,
          contributionPoints: (assessment.factors.topographicVulnerability.score || 0) * 0.15,
          threshold: '<= 10m MSL (Coastal Lowland), <= 35m (River Floodplain)',
          explanation: 'Geographic elevation baseline indicating susceptibility to valley or coastal pooling.',
        },
      ],
      rawMeasurements: {
        ...assessment.metrics,
        sourceDisclaimers: assessment.disclaimer,
      },
      sourceAttribution: [
        {
          sourceName: 'Open-Meteo High-Resolution NWP',
          publisher: 'ECMWF / DWD',
          uri: 'https://open-meteo.com',
          lastUpdated: now,
          license: 'CC-BY 4.0',
        },
        {
          sourceName: 'Copernicus Global DEM',
          publisher: 'European Space Agency',
          uri: 'https://spacedata.copernicus.eu',
          lastUpdated: '2025-12-01',
          license: 'Open Access',
        },
      ],
      dataFreshness: 'Live ECMWF assimilation (< 60 min old)',
      missingInputs: assessment.dataCompleteness === 'PARTIAL' ? ['Local drainage micro-topography'] : [],
      officialWarnings: [],
      recommendedActions: [
        {
          priority: severity === 'CRITICAL' || severity === 'HIGH' ? 'IMMEDIATE' : 'MODERATE',
          actionText: 'TURN AROUND, DON’T DROWN — Never drive, wade, or cycle through moving floodwaters of unknown depth.',
          sourceAuthority: 'NDMA / IMD Civil Defense Directive',
        },
        {
          priority: 'HIGH',
          actionText: 'Relocate electrical equipment, potable water stocks, and vital identity documents above ground floor level.',
          sourceAuthority: 'SDMA Standard Operating Procedure',
        },
      ],
      knownLimitations: [
        'Screening heuristic based on numerical weather prediction; does not substitute for 2D hydrodynamic hydraulic modeling or real-time stream gauges.',
        'Storm sewer pipe blockages and micro-topographic berms are not resolved in 30m DEM.',
      ],
      isSimulated: options?.isSimulated || false,
    };
  }
}
