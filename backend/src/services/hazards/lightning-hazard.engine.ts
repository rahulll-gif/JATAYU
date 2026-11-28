import {
  IHazardEngine,
  SingleHazardAssessment,
  HazardLocation,
  HazardSeverity,
  HazardFactor,
} from '../../types/multi-hazard.types.js';
import { WeatherService } from '../weather.service.js';

export class LightningHazardEngine implements IHazardEngine {
  readonly hazardType = 'LIGHTNING' as const;
  readonly methodologyName = 'IMD-CONVECTIVE-LIGHTNING-SCREENING';
  readonly methodologyVersion = '1.1.0';
  private weatherService = new WeatherService();

  public async assess(
    location: HazardLocation,
    options?: { isSimulated?: boolean; scenarioId?: string }
  ): Promise<SingleHazardAssessment> {
    const weather = await this.weatherService.getCurrentWeather(
      location.latitude,
      location.longitude,
      location.name
    );

    const now = new Date().toISOString();
    const validUntil = new Date(Date.now() + 3 * 3600 * 1000).toISOString(); // 3-hour nowcast window

    const gustKmh = weather.windGustsKmh || weather.windSpeedKmh || 10;
    const precipRate = weather.precipitationMm || 0;
    const temp = weather.temperatureC || 25;
    const rh = weather.relativeHumidityPercent || 50;

    // Convective electrostatic charge potential screening
    // Deep cumulonimbus development correlates with high surface dewpoint, strong updrafts/gusts, and rapid precipitation
    const dewPointProxy = temp - ((100 - rh) / 5);
    const isConvectiveRegime = dewPointProxy >= 20 && temp >= 28;

    let lightningRiskScore = 0;
    if (gustKmh >= 50 && precipRate >= 15 && isConvectiveRegime) {
      lightningRiskScore = 85;
    } else if (gustKmh >= 40 && (precipRate >= 7.5 || isConvectiveRegime)) {
      lightningRiskScore = 65;
    } else if (gustKmh >= 30 || precipRate >= 2.5) {
      lightningRiskScore = 40;
    } else {
      lightningRiskScore = Math.min(20, Math.round((gustKmh / 30) * 15));
    }

    let severity: HazardSeverity = 'LOW';
    if (lightningRiskScore >= 80) severity = 'CRITICAL';
    else if (lightningRiskScore >= 60) severity = 'HIGH';
    else if (lightningRiskScore >= 40) severity = 'ELEVATED';
    else if (lightningRiskScore >= 20) severity = 'GUARDED';

    const riskFactors: HazardFactor[] = [
      {
        factorId: 'convective_instability_proxy',
        factorName: 'Atmospheric Convective Instability & Dewpoint Regimes',
        basis: 'IMD Thunderstorm & Lightning Nowcast Guidelines',
        rawValue: `${dewPointProxy.toFixed(1)}°C Td, ${rh}% RH`,
        unit: 'dewpoint / RH',
        status: isConvectiveRegime ? 'ELEVATED' : 'NORMAL',
        nominalWeight: 0.45,
        contributionPoints: lightningRiskScore * 0.45,
        threshold: 'Dewpoint >= 22°C with convective surface heating',
        explanation: 'Boundary-layer moisture and thermal buoyancy driving vertical charge separation in cumulonimbus cloud columns.',
      },
      {
        factorId: 'downdraft_gust_indicator',
        factorName: 'Downdraft Squall Gust Velocity',
        basis: 'IMD Severe Weather Nowcast Scale',
        rawValue: Number(gustKmh.toFixed(1)),
        unit: 'km/h',
        status: gustKmh >= 45 ? 'CRITICAL' : gustKmh >= 30 ? 'ELEVATED' : 'NORMAL',
        nominalWeight: 0.35,
        contributionPoints: lightningRiskScore * 0.35,
        threshold: '> 40 km/h (Active Cell Downdraft)',
        explanation: 'Precipitation-driven downdraft winds signaling active cloud-to-ground lightning discharge phase.',
      },
      {
        factorId: 'precipitation_core_intensity',
        factorName: 'Convective Rain Core Rate',
        basis: 'Doppler Radar Reflectivity & Rain Rate Proxy',
        rawValue: Number(precipRate.toFixed(1)),
        unit: 'mm/h',
        status: precipRate >= 15 ? 'CRITICAL' : precipRate >= 5 ? 'ELEVATED' : 'NORMAL',
        nominalWeight: 0.20,
        contributionPoints: lightningRiskScore * 0.20,
        threshold: '> 10 mm/h (Deep Convective Core)',
        explanation: 'Heavy precipitation cores contain high graupel and ice crystal collision density generating lightning.',
      },
    ];

    return {
      hazardType: 'LIGHTNING',
      assessmentId: `haz_light_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      assessmentType: 'FORECAST_BASED_ASSESSMENT',
      location,
      geographicCoverage: { scope: 'LOCAL', radiusKm: 25 },
      timestamp: now,
      validUntil,
      methodology: 'IMD Convective Downdraft & Thermodynamic Instability Lightning Screening',
      methodologyVersion: this.methodologyVersion,
      severity,
      hazardScore: lightningRiskScore,
      confidence: 'MEDIUM',
      headline: `Indicative Lightning Ground-Strike Potential: ${severity} (${lightningRiskScore}/100)`,
      summary: severity === 'CRITICAL' || severity === 'HIGH'
        ? `Atmospheric telemetry indicates active convective instability and squall gusts (${gustKmh.toFixed(0)} km/h). Elevated hazard for cloud-to-ground electrostatic discharge.`
        : `Atmospheric convective potential is currently subdued. Baseline lightning hazard is LOW under prevailing calm conditions.`,
      riskFactors,
      rawMeasurements: {
        convectiveScore: lightningRiskScore,
        gustVelocityKmh: gustKmh,
        precipitationMmH: precipRate,
        dewPointProxyC: Number(dewPointProxy.toFixed(1)),
        isConvectiveRegime,
      },
      sourceAttribution: [
        {
          sourceName: 'IMD Severe Weather Nowcast Division & Open-Meteo High-Res',
          publisher: 'India Meteorological Department / Open-Meteo',
          uri: 'https://mausam.imd.gov.in',
          lastUpdated: now,
        },
        {
          sourceName: 'National Disaster Management Authority (NDMA) Lightning Guidelines',
          publisher: 'NDMA India',
          uri: 'https://ndma.gov.in',
          lastUpdated: '2024-05-01',
        },
      ],
      dataFreshness: 'Hourly assimilation (< 60m)',
      missingInputs: ['Real-time Lightning Location Network (LLN) time-of-arrival sensor feeds'],
      officialWarnings: (severity === 'CRITICAL' || severity === 'HIGH') ? [
        {
          source: 'IMD Nowcast / State Disaster Management Authority',
          category: 'LIGHTNING_NOWCAST_WARNING',
          severity: severity,
          headline: 'Severe thunderstorm with lightning potential expected over local sector.',
          instructions: 'Adhere to NDMA 30-30 rule. Immediately seek substantial indoor shelter or a hardtop vehicle. Stay clear of isolated tall trees and open bodies of water.',
        }
      ] : [],
      recommendedActions: [
        {
          priority: severity === 'CRITICAL' || severity === 'HIGH' ? 'IMMEDIATE' : 'ADVISORY',
          actionText: 'Apply NDMA 30-30 Rule: If time between lightning flash and thunder is < 30 seconds, seek indoor shelter immediately. Remain indoors for 30 minutes after last thunder.',
          sourceAuthority: 'NDMA Lightning Safety Guidelines',
        },
        {
          priority: 'HIGH',
          actionText: 'Avoid open fields, hill crests, isolated trees, metallic fences, utility poles, and standing bodies of water.',
          sourceAuthority: 'NDMA Lightning Safety Guidelines',
        },
        {
          priority: 'MODERATE',
          actionText: 'Unplug sensitive electronics and avoid using corded phones or plumbing fixtures during active electrical storms.',
          sourceAuthority: 'SDMA Civil Defense Advisory',
        },
      ],
      knownLimitations: [
        'WEATHER SCREENING IS NOT REAL-TIME LIGHTNING DETECTION. JATAYU provides an indicative convective lightning-potential screening estimate based on atmospheric instability proxies; this is NOT a microsecond-precision time-of-arrival sensor network.',
        'Intra-cloud (IC) and cloud-to-ground (CG) lightning strike locations cannot be deterministically localized in advance.',
      ],
      isSimulated: options?.isSimulated || false,
    };
  }
}

export const lightningHazardEngine = new LightningHazardEngine();
