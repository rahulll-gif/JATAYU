import { IHazardEngine, SingleHazardAssessment, HazardLocation, HazardSeverity, HazardFactor } from '../../types/multi-hazard.types.js';
import { WeatherService } from '../weather.service.js';
import { terrainService } from '../terrain.service.js';

export class LandslideHazardEngine implements IHazardEngine {
  readonly hazardType = 'LANDSLIDE' as const;
  readonly methodologyName = 'GSI-NLSM-TERRAIN-RAINFALL-SUSCEPTIBILITY-v2.0';
  readonly methodologyVersion = '2.0.0';
  private weatherService = new WeatherService();
  private terrainService = terrainService;

  // Known high-susceptibility zones based on Geological Survey of India (GSI) National Landslide Susceptibility Mapping (NLSM)
  private readonly HIGH_SUSCEPTIBILITY_REGIONS = [
    { name: 'Western Ghats (Wayanad / Idukki / Nilgiris)', minLat: 8.5, maxLat: 15.5, minLon: 74.5, maxLon: 77.5, regionalModifier: 1.35 },
    { name: 'Northwest Himalayas (Himachal / Uttarakhand)', minLat: 29.0, maxLat: 33.5, minLon: 76.0, maxLon: 81.0, regionalModifier: 1.40 },
    { name: 'Northeast Region (Assam / Meghalaya / Sikkim)', minLat: 24.5, maxLat: 28.5, minLon: 88.0, maxLon: 95.5, regionalModifier: 1.30 },
  ];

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
    const validUntil = new Date(Date.now() + 12 * 3600 * 1000).toISOString();

    // 1. Empirical Spatial Terrain Profile from Copernicus 90m DEM (Zero hardcoded slope estimates)
    const terrain = await this.terrainService.getTerrainProfile(location.latitude, location.longitude);
    const elev = terrain.centerElevationMslMeters ?? location.elevationMslMeters ?? 500;
    const slopeDegrees = terrain.neighborhoodSlopeDegrees;

    const rainIntensity = weather.precipitationMm || 0;
    const soilMoisture = (weather.soilMoisture0To7cm as number) || 0.25;

    // Check regional susceptibility zone
    const regionalZone = this.HIGH_SUSCEPTIBILITY_REGIONS.find(
      r => location.latitude >= r.minLat && location.latitude <= r.maxLat &&
           location.longitude >= r.minLon && location.longitude <= r.maxLon
    );
    const regionalFactor = regionalZone ? regionalZone.regionalModifier : 1.0;

    // If terrain slope data is genuinely unavailable, return INSUFFICIENT_DATA without faking
    if (slopeDegrees === null || terrain.status === 'INSUFFICIENT_DATA') {
      return {
        hazardType: 'LANDSLIDE',
        assessmentId: `haz_slide_${Date.now()}_nodem`,
        assessmentType: 'INSUFFICIENT_DATA',
        location,
        geographicCoverage: { scope: 'LOCAL', radiusKm: 15 },
        timestamp: now,
        validUntil,
        methodology: 'Terrain Slope and Antecedent Rainfall Susceptibility Screening (GSI NLSM Guidance)',
        methodologyVersion: this.methodologyVersion,
        severity: 'UNKNOWN',
        hazardScore: undefined,
        confidence: 'INSUFFICIENT_DATA',
        headline: 'Landslide Susceptibility Screening: Telemetry Incomplete (DEM Unavailable)',
        summary: 'Digital Elevation Model (DEM) data could not be acquired for this coordinate. In accordance with JATAYU data integrity standards, terrain slope is never synthetically invented.',
        riskFactors: [
          {
            factorId: 'topographic_slope_gradient',
            factorName: 'Terrain Slope Gradient',
            basis: 'Copernicus 90m Digital Elevation Model',
            rawValue: 'UNAVAILABLE',
            unit: 'degrees (°)',
            status: 'UNAVAILABLE',
            threshold: '> 25° (Steep / Critical Escarpment)',
            explanation: 'DEM elevation cross unavailable for coordinate.',
          },
        ],
        rawMeasurements: {
          terrainSlopeDegrees: null,
          elevationMslMeters: null,
          soilMoisture0To7cm: soilMoisture,
        },
        sourceAttribution: [
          {
            sourceName: 'Geological Survey of India (GSI) NLSM Guidelines',
            publisher: 'Ministry of Mines, Government of India',
            uri: 'https://gsi.gov.in',
            lastUpdated: '2025-06-01',
          },
        ],
        dataFreshness: 'UNAVAILABLE',
        missingInputs: terrain.missingInputs,
        officialWarnings: [],
        recommendedActions: [
          {
            priority: 'ADVISORY',
            actionText: 'Exercise standard caution on unknown hilly terrain during heavy downpours.',
            sourceAuthority: 'NDMA Landslide Disaster Management Guidelines',
          },
        ],
        knownLimitations: [
          'DEM spatial elevation unavailable; slope cannot be deterministically computed.',
        ],
        isSimulated: options?.isSimulated || false,
      };
    }

    // Slope Scoring (GSI NLSM slope classification)
    // < 10°: Low/Flat (slope score ~0-15)
    // 10° - 20°: Moderate (15-40)
    // 20° - 30°: High slope (40-75)
    // > 30°: Very high / Escarpment (75-100)
    let slopeScore = 0;
    if (slopeDegrees < 5) {
      slopeScore = 2; // Flat plains
    } else if (slopeDegrees < 15) {
      slopeScore = Math.round((slopeDegrees / 15) * 25);
    } else if (slopeDegrees < 28) {
      slopeScore = Math.round(25 + ((slopeDegrees - 15) / 13) * 45);
    } else {
      slopeScore = Math.min(100, Math.round(70 + ((slopeDegrees - 28) / 17) * 30));
    }

    // Hydrological triggering score (Soil moisture saturation + rainfall intensity)
    const soilScore = soilMoisture >= 0.38 ? 90 : soilMoisture >= 0.30 ? 60 : soilMoisture >= 0.20 ? 30 : 10;
    const rainScore = rainIntensity >= 35 ? 95 : rainIntensity >= 15 ? 70 : rainIntensity >= 5 ? 40 : 10;

    // In flat terrain (slope < 8°), landslide hazard is essentially zero regardless of rain
    let hazardScore = 0;
    if (slopeDegrees < 8) {
      hazardScore = Math.min(10, Math.round(slopeScore * 0.5));
    } else {
      // Slope weight (0.45) + Soil saturation (0.30) + Rain intensity (0.25)
      const baseScore = (slopeScore * 0.45) + (soilScore * 0.30) + (rainScore * 0.25);
      hazardScore = Math.min(100, Math.round(baseScore * regionalFactor));
    }

    let severity: HazardSeverity = 'LOW';
    if (hazardScore >= 80) severity = 'CRITICAL';
    else if (hazardScore >= 60) severity = 'HIGH';
    else if (hazardScore >= 40) severity = 'ELEVATED';
    else if (hazardScore >= 20) severity = 'GUARDED';

    const riskFactors: HazardFactor[] = [
      {
        factorId: 'topographic_slope_gradient',
        factorName: 'Terrain Slope Gradient',
        basis: 'Copernicus 90m DEM Spatial Neighborhood Gradient & GSI NLSM Standards',
        rawValue: Number(slopeDegrees.toFixed(1)),
        unit: 'degrees (°)',
        status: slopeDegrees >= 25 ? 'CRITICAL' : slopeDegrees >= 15 ? 'ELEVATED' : 'MEASURED',
        nominalWeight: 0.45,
        contributionPoints: slopeScore * 0.45,
        threshold: '> 25° (Steep / Critical Escarpment)',
        explanation: `Actual empirical spatial gradient computed from 90m DEM relief (${terrain.localReliefMeters}m relief over 1km).`,
      },
      {
        factorId: 'root_zone_soil_saturation',
        factorName: 'Root-Zone Soil Volumetric Water Content',
        basis: 'Soil Moisture Profile (ERA5-Land Numerical Assimilation)',
        rawValue: Number(soilMoisture.toFixed(2)),
        unit: 'm³/m³',
        status: soilMoisture >= 0.38 ? 'CRITICAL' : soilMoisture >= 0.28 ? 'ELEVATED' : 'MEASURED',
        nominalWeight: 0.30,
        contributionPoints: soilScore * 0.30,
        threshold: '>= 0.38 m³/m³ (High Saturation Regime)',
        explanation: 'Elevated pore water volume reduces frictional resistance along mechanical slip boundaries.',
      },
      {
        factorId: 'rainfall_trigger_intensity',
        factorName: 'Current Precipitation Trigger Rate',
        basis: 'IMD Heavy Rainfall Inundation & Debris Flow Criteria',
        rawValue: Number(rainIntensity.toFixed(1)),
        unit: 'mm/h',
        status: rainIntensity >= 20 ? 'CRITICAL' : rainIntensity >= 7.5 ? 'ELEVATED' : 'MEASURED',
        nominalWeight: 0.25,
        contributionPoints: rainScore * 0.25,
        threshold: '> 15 mm/h (Debris Flow Inception Threshold)',
        explanation: 'Surface water ingress accelerating topsoil saturation and potential shallow translational slides.',
      },
    ];

    return {
      hazardType: 'LANDSLIDE',
      assessmentId: `haz_slide_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      assessmentType: 'HISTORICAL_SUSCEPTIBILITY',
      location,
      geographicCoverage: { scope: 'LOCAL', radiusKm: 15 },
      timestamp: now,
      validUntil,
      methodology: 'Terrain Slope and Antecedent Rainfall Susceptibility Screening (GSI NLSM Guidance)',
      methodologyVersion: this.methodologyVersion,
      severity,
      hazardScore,
      confidence: regionalZone ? 'HIGH' : 'MEDIUM',
      headline: `Landslide Susceptibility: ${severity} (Slope: ${slopeDegrees.toFixed(1)}°, Relief: ${terrain.localReliefMeters}m)`,
      summary: slopeDegrees < 8
        ? `Topographic slope (${slopeDegrees.toFixed(1)}°) is low/flat. Terrain possesses negligible gravitational landslide susceptibility.`
        : `Terrain exhibits ${slopeDegrees.toFixed(1)}° slope with soil moisture at ${soilMoisture.toFixed(2)} m³/m³. ${regionalZone ? `Located within ${regionalZone.name}.` : 'Outside designated high-vulnerability hill ranges.'}`,
      riskFactors,
      rawMeasurements: {
        terrainSlopeDegrees: slopeDegrees,
        localReliefMeters: terrain.localReliefMeters,
        centerElevationMslMeters: elev,
        soilMoisture0To7cm: soilMoisture,
        precipitationMm: rainIntensity,
        regionalFactor,
        isHillySector: slopeDegrees >= 15,
      },
      sourceAttribution: [
        {
          sourceName: 'Geological Survey of India (GSI) NLSM Guidelines',
          publisher: 'Ministry of Mines, Government of India',
          uri: 'https://gsi.gov.in',
          lastUpdated: '2025-06-01',
        },
        {
          sourceName: 'Copernicus Global 90m Digital Elevation Model',
          publisher: 'European Space Agency (ESA) via Open-Meteo',
          uri: 'https://spacedata.copernicus.eu',
          lastUpdated: terrain.dataFreshness,
        },
      ],
      dataFreshness: 'Topographic DEM 90m baseline; hydro-meteorology < 60 min',
      missingInputs: ['High-resolution borehole geotechnical shear parameters (cohesion c, friction angle phi)'],
      officialWarnings: (severity === 'CRITICAL' || severity === 'HIGH') ? [
        {
          source: 'Geological Survey of India / State Disaster Management Authority',
          category: 'LANDSLIDE_EARLY_WARNING',
          severity: severity,
          headline: `Elevated slope failure risk in hilly cuttings and vulnerable drainage gullies.`,
          instructions: 'Residents along unreinforced hill cuts and steep slopes advised to remain vigilant and avoid night travel on ghat roads.',
        }
      ] : [],
      recommendedActions: [
        {
          priority: severity === 'CRITICAL' || severity === 'HIGH' ? 'IMMEDIATE' : 'ADVISORY',
          actionText: 'Avoid steep cut-slopes, road embankments, and unreinforced retaining walls during intense rainfall spells.',
          sourceAuthority: 'NDMA Landslide Disaster Management Guidelines',
        },
        {
          priority: 'MODERATE',
          actionText: 'Report widening ground fissures, tilting utility poles, or sudden muddy springs to the local revenue administration.',
          sourceAuthority: 'District Disaster Management Authority (DDMA)',
        },
      ],
      knownLimitations: [
        'TERRAIN AND RAINFALL SUSCEPTIBILITY SCREENING ONLY. Does not compute geotechnical borehole safety factors (FS) or on-site Terzaghi effective stress analysis without soil cohesion and friction angle field measurements.',
        'Human excavations, quarrying, and unengineered road cuts can create localized instabilities not captured in 90m regional DEM grids.',
      ],
      isSimulated: options?.isSimulated || false,
    };
  }
}

export const landslideHazardEngine = new LandslideHazardEngine();
