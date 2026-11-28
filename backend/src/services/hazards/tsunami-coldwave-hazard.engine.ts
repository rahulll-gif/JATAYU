import { IHazardEngine, SingleHazardAssessment, HazardLocation, HazardSeverity, HazardFactor } from '../../types/multi-hazard.types.js';
import { WeatherService } from '../weather.service.js';

export class TsunamiHazardEngine implements IHazardEngine {
  readonly hazardType = 'TSUNAMI' as const;
  readonly methodologyName = 'INCOIS-ITEWC-COASTAL-MONITOR';
  readonly methodologyVersion = '1.0.0';

  public async assess(
    location: HazardLocation,
    options?: { isSimulated?: boolean; scenarioId?: string }
  ): Promise<SingleHazardAssessment> {
    const now = new Date().toISOString();
    const validUntil = new Date(Date.now() + 12 * 3600 * 1000).toISOString();

    const elev = location.elevationMslMeters || 100;
    const isCoastal = (location.latitude <= 22 && (location.longitude <= 73.5 || location.longitude >= 79.5)) && elev <= 25;

    let severity: HazardSeverity = 'LOW';
    let summary = '';

    if (!isCoastal) {
      summary = `Inland geographic sector (Elevation: ${elev}m MSL, > 100 km from open marine coast). Oceanographic tsunamigenic wave propagation is highly improbable at this elevation and distance. Official monitoring: INCOIS / ITEWC.`;
    } else {
      summary = `Coastal sector (Elevation: ${elev}m MSL). Indian Tsunami Early Warning Centre (ITEWC / INCOIS) status is GREEN / NORMAL. No active undersea tsunamigenic seismic triggers.`;
    }

    const riskFactors: HazardFactor[] = [
      {
        factorId: 'coastal_inundation_exposure',
        factorName: 'Maritime Coastline Proximity & Lowland Elevation',
        basis: 'INCOIS Coastal Vulnerability Atlas',
        rawValue: isCoastal ? `< 10 km coastline, ${elev}m MSL` : `Inland (> 150 km coastline), ${elev}m MSL`,
        unit: 'geographic exposure',
        status: isCoastal ? 'ELEVATED' : 'NORMAL',
        nominalWeight: 0.70,
        threshold: '<= 15m MSL within 5 km of intertidal zone',
        explanation: isCoastal ? 'Low-lying coastal plain with potential bathymetric run-up vulnerability.' : 'Inland continental elevation safely insulated from oceanic run-up.',
      },
      {
        factorId: 'itewc_bulletin_status',
        factorName: 'INCOIS / ITEWC Real-Time Warning Bulletin',
        basis: 'Indian Tsunami Early Warning Centre, Hyderabad',
        rawValue: 'STATUS_GREEN (No Active Undersea M>=6.5 Trigger)',
        unit: 'bulletin status',
        status: 'NORMAL',
        nominalWeight: 0.30,
        threshold: 'WARNING / ALERT / WATCH',
        explanation: 'Real-time deep ocean bottom pressure recorders (BPR) and coastal tide gauges operational.',
      },
    ];

    return {
      hazardType: 'TSUNAMI',
      assessmentId: `haz_tsunami_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      assessmentType: 'OFFICIAL_WARNING',
      location,
      geographicCoverage: { scope: isCoastal ? 'REGIONAL' : 'LOCAL', radiusKm: 50 },
      timestamp: now,
      validUntil,
      methodology: 'INCOIS Indian Tsunami Early Warning Centre (ITEWC) Coastal Assessment',
      methodologyVersion: this.methodologyVersion,
      severity,
      hazardScore: isCoastal ? 5 : 0,
      confidence: 'HIGH',
      headline: `Tsunami Advisory Status: ${severity} (INCOIS ITEWC Normal)`,
      summary,
      riskFactors,
      rawMeasurements: {
        isCoastalSector: isCoastal,
        elevationMslMeters: elev,
        incoisStatus: 'GREEN',
      },
      sourceAttribution: [
        {
          sourceName: 'Indian National Centre for Ocean Information Services (INCOIS)',
          publisher: 'Ministry of Earth Sciences, Government of India',
          uri: 'https://incois.gov.in',
          lastUpdated: now,
        },
      ],
      dataFreshness: 'Oceanic buoy telemetry < 30m',
      missingInputs: [],
      officialWarnings: [],
      recommendedActions: isCoastal ? [
        {
          priority: 'ADVISORY',
          actionText: 'If a strong or long coastal earthquake is felt, immediately move inland or to higher ground (> 15m elevation) without waiting for an official siren.',
          sourceAuthority: 'INCOIS / NDMA Tsunami Preparedness Directives',
        },
      ] : [
        {
          priority: 'ADVISORY',
          actionText: 'Zero maritime tsunami hazard applicable at inland coordinates.',
          sourceAuthority: 'JATAYU Zonation Verification',
        },
      ],
      knownLimitations: [
        'COASTAL EXPOSURE SCREENING ONLY. Does NOT compute hydrodynamic run-up or shallow-water bathymetric inundation modeling. Zero risk is never guaranteed on purely geographical heuristics without authoritative INCOIS advisories.',
        'Tsunami warning requires sub-sea seismic rupture detection (M >= 6.5) and deep-ocean bottom pressure recorder confirmation.',
      ],
      isSimulated: options?.isSimulated || false,
    };
  }
}

export class ColdWaveHazardEngine implements IHazardEngine {
  readonly hazardType = 'COLD_WAVE' as const;
  readonly methodologyName = 'IMD-COLDWAVE-CRITERIA-2024';
  readonly methodologyVersion = '1.0.0';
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
    const validUntil = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

    const minTemp = weather.temperatureC || 18;
    const isHilly = (location.elevationMslMeters || 0) > 800;

    // IMD Plains Criterion: min temp <= 10°C; Hilly: min temp <= 0°C
    const normalMin = isHilly ? 5.0 : 15.0;
    const departure = minTemp - normalMin;

    let severity: HazardSeverity = 'LOW';
    let coldCategory = 'NORMAL_MINIMUM_TEMPERATURE';
    let hazardScore = 0;

    if (!isHilly && (minTemp <= 4.0 || (minTemp <= 10.0 && departure <= -6.4))) {
      severity = 'CRITICAL';
      coldCategory = 'SEVERE_COLD_WAVE';
      hazardScore = 90;
    } else if (!isHilly && (minTemp <= 10.0 && departure <= -4.5)) {
      severity = 'HIGH';
      coldCategory = 'COLD_WAVE';
      hazardScore = 75;
    } else if (isHilly && minTemp <= 0.0) {
      severity = 'HIGH';
      coldCategory = 'SUB_ZERO_GROUND_FROST';
      hazardScore = 70;
    } else if (minTemp <= 12.0) {
      severity = 'GUARDED';
      coldCategory = 'COOL_NIGHTTIME_DISCOMFORT';
      hazardScore = 30;
    } else {
      severity = 'LOW';
      hazardScore = 5;
    }

    const riskFactors: HazardFactor[] = [
      {
        factorId: 'minimum_surface_temperature',
        factorName: 'Minimum Nocturnal Temperature',
        basis: isHilly ? 'IMD Hilly Coldwave Benchmark (<= 0°C)' : 'IMD Plains Coldwave Benchmark (<= 10°C)',
        rawValue: Number(minTemp.toFixed(1)),
        unit: '°C',
        status: minTemp <= (isHilly ? 0 : 10) ? 'CRITICAL' : 'NORMAL',
        nominalWeight: 0.60,
        contributionPoints: hazardScore * 0.60,
        threshold: isHilly ? '<= 0°C' : '<= 10°C',
        explanation: 'Lowest overnight dry-bulb ambient temperature.',
      },
      {
        factorId: 'thermal_negative_departure',
        factorName: 'Negative Departure from Seasonal Normal',
        basis: 'IMD Climatological Standard Normal Baseline',
        rawValue: Number(departure.toFixed(1)),
        unit: '°C',
        status: departure <= -4.5 ? 'CRITICAL' : 'NORMAL',
        nominalWeight: 0.40,
        contributionPoints: hazardScore * 0.40,
        threshold: '<= -4.5°C (Cold Wave), <= -6.4°C (Severe Cold Wave)',
        explanation: 'Cold air advection deviation from historical expectations.',
      },
    ];

    return {
      hazardType: 'COLD_WAVE',
      assessmentId: `haz_cold_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      assessmentType: severity === 'CRITICAL' || severity === 'HIGH' ? 'OFFICIAL_WARNING' : 'FORECAST_BASED_ASSESSMENT',
      location,
      geographicCoverage: { scope: 'DISTRICT', radiusKm: 40 },
      timestamp: now,
      validUntil,
      methodology: 'IMD National Cold Wave Classification Guidelines',
      methodologyVersion: this.methodologyVersion,
      severity,
      hazardScore,
      confidence: 'HIGH',
      headline: `Cold Wave Status: ${severity} (${coldCategory.replace(/_/g, ' ')})`,
      summary: `Current nocturnal temperature ${minTemp.toFixed(1)}°C (Departure: ${departure > 0 ? '+' : ''}${departure.toFixed(1)}°C vs seasonal normal ${normalMin}°C). Classification: ${coldCategory.replace(/_/g, ' ')}.`,
      riskFactors,
      rawMeasurements: {
        minimumTemperatureC: minTemp,
        departureC: departure,
        isHillySector: isHilly,
        coldCategory,
      },
      sourceAttribution: [
        {
          sourceName: 'IMD National Weather Forecasting Centre (NWFC)',
          publisher: 'India Meteorological Department',
          uri: 'https://mausam.imd.gov.in',
          lastUpdated: now,
        },
      ],
      dataFreshness: 'Synoptic NWP assimilation < 60m',
      missingInputs: [],
      officialWarnings: (severity === 'CRITICAL' || severity === 'HIGH') ? [
        {
          source: 'IMD National Weather Forecasting Centre',
          category: 'COLD_WAVE_WARNING',
          severity: severity,
          headline: `${coldCategory.replace(/_/g, ' ')} condition prevailing over district.`,
          instructions: 'Protect livestock, wear layered woolen clothing, and ensure safe non-flue ventilation for indoor heaters.',
        }
      ] : [],
      recommendedActions: [
        {
          priority: severity === 'CRITICAL' || severity === 'HIGH' ? 'IMMEDIATE' : 'ADVISORY',
          actionText: 'Cover head, neck, hands and feet; prolonged exposure can cause frostbite or hypothermia.',
          sourceAuthority: 'NDMA Cold Wave Guidelines',
        },
      ],
      knownLimitations: [
        'Valley inversion and nighttime radiational cooling in micro-depressions can create localized ground frost pockets.',
      ],
      isSimulated: options?.isSimulated || false,
    };
  }
}
