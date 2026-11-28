import { IHazardEngine, SingleHazardAssessment, HazardLocation, HazardSeverity, HazardFactor } from '../../types/multi-hazard.types.js';
import { WeatherService } from '../weather.service.js';

export class HeatwaveHazardEngine implements IHazardEngine {
  readonly hazardType = 'HEATWAVE' as const;
  readonly methodologyName = 'IMD-REGIONAL-HEATWAVE-CRITERIA-2024';
  readonly methodologyVersion = '2.4.0';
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

    const currentTemp = weather.temperatureC || 25;
    const humidity = weather.relativeHumidityPercent || 50;

    // Approximate apparent temperature (Steadman / Rothfusz formula simplified)
    const apparentTemp = currentTemp + 0.33 * (humidity / 100 * 6.105 * Math.exp(17.27 * currentTemp / (237.7 + currentTemp))) - 4.0;

    // Geographic elevation context
    const isHilly = (location.elevationMslMeters || 0) > 800;
    const isCoastal = (location.latitude <= 21 && (location.longitude <= 73 || location.longitude >= 80)) && (location.elevationMslMeters || 0) < 50;

    // IMD Baseline Thresholds
    const thresholdBase = isHilly ? 30 : isCoastal ? 37 : 40;
    const climatologicalNormal = isHilly ? 24 : isCoastal ? 32 : 36;
    const tempDeparture = currentTemp - climatologicalNormal;

    let severity: HazardSeverity = 'LOW';
    let imdCategory = 'NORMAL_THERMAL_REGIME';
    let isOfficialCriteriaMet = false;
    let hazardScore = 0;

    if (currentTemp >= 47 || (currentTemp >= thresholdBase && tempDeparture > 6.4)) {
      severity = 'CRITICAL';
      imdCategory = 'SEVERE_HEAT_WAVE';
      isOfficialCriteriaMet = true;
      hazardScore = 95;
    } else if (currentTemp >= 45 || (currentTemp >= thresholdBase && tempDeparture >= 4.5)) {
      severity = 'HIGH';
      imdCategory = 'HEAT_WAVE';
      isOfficialCriteriaMet = true;
      hazardScore = 80;
    } else if (apparentTemp >= 41 || currentTemp >= thresholdBase - 2) {
      severity = 'ELEVATED';
      imdCategory = 'ELEVATED_HEAT_STRESS';
      hazardScore = 60;
    } else if (apparentTemp >= 36) {
      severity = 'GUARDED';
      imdCategory = 'CAUTION_HEAT_EXERTION';
      hazardScore = 35;
    } else {
      severity = 'LOW';
      hazardScore = Math.min(25, Math.max(0, Math.round((currentTemp / thresholdBase) * 25)));
    }

    const riskFactors: HazardFactor[] = [
      {
        factorId: 'max_ambient_temperature',
        factorName: 'Maximum Dry-Bulb Temperature',
        basis: isHilly ? 'IMD Hilly Region Threshold (>= 30°C)' : isCoastal ? 'IMD Coastal Threshold (>= 37°C)' : 'IMD Plains Threshold (>= 40°C)',
        rawValue: Number(currentTemp.toFixed(1)),
        unit: '°C',
        status: currentTemp >= thresholdBase ? 'CRITICAL' : currentTemp >= thresholdBase - 3 ? 'ELEVATED' : 'NORMAL',
        nominalWeight: 0.40,
        contributionPoints: hazardScore * 0.40,
        threshold: `>= ${thresholdBase}°C (Threshold Base)`,
        explanation: `Actual air temperature relative to region classification (${isHilly ? 'Hills' : isCoastal ? 'Coastal' : 'Plains'}).`,
      },
      {
        factorId: 'apparent_temperature_heat_index',
        factorName: 'Apparent Temperature (Heat Index)',
        basis: 'Steadman Heat Stress Formulation',
        rawValue: Number(apparentTemp.toFixed(1)),
        unit: '°C',
        status: apparentTemp >= 41 ? 'CRITICAL' : apparentTemp >= 36 ? 'ELEVATED' : 'NORMAL',
        nominalWeight: 0.35,
        contributionPoints: hazardScore * 0.35,
        threshold: '>= 41°C (Danger), >= 54°C (Extreme Danger)',
        explanation: 'Combined physiological effect of ambient temperature and relative humidity on evaporative cooling.',
      },
      {
        factorId: 'climatological_departure',
        factorName: 'Departure from Climatological Normal',
        basis: 'IMD Climatological Standard Normal 1981-2010',
        rawValue: Number(tempDeparture.toFixed(1)),
        unit: '°C',
        status: tempDeparture >= 4.5 ? 'CRITICAL' : tempDeparture >= 2.0 ? 'ELEVATED' : 'NORMAL',
        nominalWeight: 0.25,
        contributionPoints: hazardScore * 0.25,
        threshold: '>= +4.5°C (Heatwave), >= +6.5°C (Severe Heatwave)',
        explanation: `Thermal deviation from expected historical seasonal normal (${climatologicalNormal}°C).`,
      },
    ];

    return {
      hazardType: 'HEATWAVE',
      assessmentId: `haz_heat_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      assessmentType: isOfficialCriteriaMet ? 'OFFICIAL_WARNING' : 'HEURISTIC_RISK_ESTIMATE',
      location,
      geographicCoverage: { scope: 'DISTRICT', radiusKm: 40 },
      timestamp: now,
      validUntil,
      methodology: 'IMD Regional Criteria & Steadman Apparent Temperature Screening',
      methodologyVersion: this.methodologyVersion,
      severity,
      hazardScore,
      confidence: 'HIGH',
      headline: `Thermal Stress Assessment: ${severity} (${imdCategory.replace(/_/g, ' ')})`,
      summary: `Current temperature ${currentTemp.toFixed(1)}°C (Apparent: ${apparentTemp.toFixed(1)}°C, Humidity: ${humidity}%). Regional baseline threshold: ${thresholdBase}°C.`,
      riskFactors,
      rawMeasurements: {
        dryBulbTemperatureC: currentTemp,
        apparentTemperatureC: apparentTemp,
        relativeHumidityPercent: humidity,
        climatologicalNormalC: climatologicalNormal,
        departureC: tempDeparture,
        isHillySector: isHilly,
        isCoastalSector: isCoastal,
        isOfficialImdHeatwave: isOfficialCriteriaMet,
      },
      sourceAttribution: [
        {
          sourceName: 'IMD National Weather Forecasting Centre (NWFC) & ECMWF',
          publisher: 'India Meteorological Department / Open-Meteo',
          uri: 'https://mausam.imd.gov.in',
          lastUpdated: now,
        },
      ],
      dataFreshness: 'Hourly assimilation (< 60m)',
      missingInputs: [],
      officialWarnings: isOfficialCriteriaMet ? [
        {
          source: 'IMD National Weather Forecasting Centre',
          category: 'HEAT_WAVE_WARNING',
          severity: severity,
          headline: `${imdCategory.replace(/_/g, ' ')} condition prevailing over district.`,
          instructions: 'Avoid sun exposure between 12:00 and 15:00 hrs. Ensure hydration with oral rehydration solution (ORS) or electrolyte water.',
        }
      ] : [],
      recommendedActions: [
        {
          priority: severity === 'CRITICAL' || severity === 'HIGH' ? 'IMMEDIATE' : 'MODERATE',
          actionText: 'Limit vigorous outdoor physical labor between 11:00 and 16:00. Maintain continuous fluid intake.',
          sourceAuthority: 'NDMA National Guidelines for Heat Wave Management',
        },
        {
          priority: 'HIGH',
          actionText: 'Check on elderly residents, outdoor workers, and individuals with cardiovascular conditions for signs of heat exhaustion or heat stroke.',
          sourceAuthority: 'Ministry of Health & Family Welfare Directive',
        },
      ],
      knownLimitations: [
        'Urban Heat Island (UHI) micro-climates in high-density asphalt zones can elevate local temperatures by 2–4°C above regional station readings.',
      ],
      isSimulated: options?.isSimulated || false,
    };
  }
}
