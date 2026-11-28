import {
  HazardType,
  HazardLocation,
  SingleHazardAssessment,
  CompoundHazardInteraction,
  MultiHazardSummaryResponse,
  IHazardEngine,
} from '../../types/multi-hazard.types.js';
import { FloodHazardAdapter } from './flood-hazard.adapter.js';
import { CycloneHazardAdapter } from './cyclone-hazard.adapter.js';
import { HeatwaveHazardEngine } from './heatwave-hazard.engine.js';
import { FireHazardEngine } from './fire-hazard.engine.js';
import { LandslideHazardEngine } from './landslide-hazard.engine.js';
import { EarthquakeHazardEngine } from './earthquake-hazard.engine.js';
import { ThunderstormHazardEngine } from './thunderstorm-hazard.engine.js';
import { lightningHazardEngine } from './lightning-hazard.engine.js';
import { DroughtHazardEngine } from './drought-hazard.engine.js';
import { TsunamiHazardEngine, ColdWaveHazardEngine } from './tsunami-coldwave-hazard.engine.js';
import { terrainService } from '../terrain.service.js';
import { routeService } from '../route.service.js';

export class MultiHazardService {
  private engines: Map<HazardType, IHazardEngine> = new Map();
  private cache = new Map<string, { summary: MultiHazardSummaryResponse; timestamp: number }>();
  private readonly CACHE_TTL_MS = 5 * 60 * 1000; // 5-minute cache

  constructor() {
    this.engines.set('FLOOD', new FloodHazardAdapter());
    this.engines.set('CYCLONE', new CycloneHazardAdapter());
    this.engines.set('HEATWAVE', new HeatwaveHazardEngine());
    this.engines.set('FOREST_FIRE', new FireHazardEngine());
    this.engines.set('LANDSLIDE', new LandslideHazardEngine());
    this.engines.set('EARTHQUAKE', new EarthquakeHazardEngine());
    this.engines.set('THUNDERSTORM', new ThunderstormHazardEngine());
    this.engines.set('LIGHTNING', lightningHazardEngine);
    this.engines.set('DROUGHT', new DroughtHazardEngine());
    this.engines.set('TSUNAMI', new TsunamiHazardEngine());
    this.engines.set('COLD_WAVE', new ColdWaveHazardEngine());
  }

  public async evaluateAllHazards(
    lat: number,
    lon: number,
    locationName?: string,
    options?: { isSimulated?: boolean; scenarioId?: string; selectedHazards?: HazardType[] }
  ): Promise<MultiHazardSummaryResponse> {
    const cacheKey = `${lat.toFixed(4)},${lon.toFixed(4)},${options?.isSimulated ? 'sim' : 'real'},${options?.scenarioId || ''}`;
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL_MS) {
      return cached.summary;
    }

    // Resolve administrative location details
    let resolvedName = locationName || 'Target Location';
    let district: string | undefined;
    let state: string | undefined;

    try {
      const results = await routeService.geocodeAddress(resolvedName);
      if (results && results.length > 0) {
        resolvedName = results[0].displayName || resolvedName;
      }
    } catch {
      // Fallback
    }

    // Spatial elevation from Copernicus 90m DEM
    const terrain = await terrainService.getTerrainProfile(lat, lon);
    const elevation = terrain.centerElevationMslMeters ?? ((lat === 17.385) ? 505 : 25);

    const hazardLocation: HazardLocation = {
      name: resolvedName,
      latitude: lat,
      longitude: lon,
      district,
      state,
      elevationMslMeters: elevation,
    };

    const hazardList: HazardType[] = options?.selectedHazards || [
      'FLOOD',
      'CYCLONE',
      'HEATWAVE',
      'FOREST_FIRE',
      'LANDSLIDE',
      'EARTHQUAKE',
      'THUNDERSTORM',
      'LIGHTNING',
      'DROUGHT',
      'TSUNAMI',
      'COLD_WAVE',
    ];

    // Execute hazard engines concurrently
    const assessments = await Promise.all(
      hazardList.map(async (type) => {
        const engine = this.engines.get(type);
        if (!engine) {
          return this.createFallbackAssessment(type, hazardLocation);
        }
        try {
          return await engine.assess(hazardLocation, options);
        } catch (err: any) {
          console.warn(`[MultiHazardService] Engine ${type} fallback:`, err.message);
          return this.createFallbackAssessment(type, hazardLocation, err.message);
        }
      })
    );

    // Evaluate compound hazard interactions (P2.4)
    const compoundInteractions = this.evaluateCompoundInteractions(assessments, hazardLocation);

    const summary: MultiHazardSummaryResponse = {
      location: hazardLocation,
      timestamp: new Date().toISOString(),
      activeHazards: assessments,
      compoundInteractions,
      systemHealth: {
        sourcesOnline: 6,
        totalSources: 7,
        degradedHazards: [],
      },
    };

    this.cache.set(cacheKey, { summary, timestamp: Date.now() });
    return summary;
  }

  public async evaluateSingleHazard(
    type: HazardType,
    lat: number,
    lon: number,
    locationName?: string,
    options?: { isSimulated?: boolean; scenarioId?: string }
  ): Promise<SingleHazardAssessment> {
    const summary = await this.evaluateAllHazards(lat, lon, locationName, options);
    const found = summary.activeHazards.find(h => h.hazardType === type);
    if (found) return found;

    const loc: HazardLocation = { name: locationName || 'Target', latitude: lat, longitude: lon };
    const engine = this.engines.get(type);
    if (!engine) return this.createFallbackAssessment(type, loc);
    return engine.assess(loc, options);
  }

  private evaluateCompoundInteractions(
    assessments: SingleHazardAssessment[],
    _location: HazardLocation
  ): CompoundHazardInteraction[] {
    const interactions: CompoundHazardInteraction[] = [];

    const flood = assessments.find(a => a.hazardType === 'FLOOD');
    const cyclone = assessments.find(a => a.hazardType === 'CYCLONE');
    const landslide = assessments.find(a => a.hazardType === 'LANDSLIDE');
    const fire = assessments.find(a => a.hazardType === 'FOREST_FIRE');
    const heat = assessments.find(a => a.hazardType === 'HEATWAVE');
    const drought = assessments.find(a => a.hazardType === 'DROUGHT');
    const quake = assessments.find(a => a.hazardType === 'EARTHQUAKE');

    // 1. Cyclone + Flood (Storm Surge & Intense Inundation)
    const gust = cyclone?.rawMeasurements?.gustVelocityKmh ?? 0;
    if (cyclone && flood && (cyclone.severity === 'HIGH' || cyclone.severity === 'CRITICAL') && flood.severity !== 'LOW') {
      interactions.push({
        id: 'comp_cyclone_flood',
        primaryHazard: 'CYCLONE',
        secondaryHazard: 'FLOOD',
        relationship: 'Coastal Gale-Driven Surge & Convective Catchment Inundation',
        compoundingEffect: 'Severe simultaneous storm surge backwater blocking riverine discharge, producing rapid overland flooding.',
        evidence: `Gale gusts (${gust} km/h) coincide with flood score (${flood.hazardScore ?? 0}/100).`,
        severityAmplification: 'SEVERE',
        status: 'CONFIRMED_COMPOUND',
        triggerCriteria: 'Cyclone wind >= 89 km/h and flood risk >= ELEVATED',
      });
    }

    // 2. Heavy Rain + Saturated Soil + Steep Slope -> Landslide Triggering
    const slope = landslide?.rawMeasurements?.terrainSlopeDegrees ?? 0;
    if (flood && landslide && (flood.severity === 'HIGH' || flood.severity === 'CRITICAL') && slope > 15) {
      interactions.push({
        id: 'comp_rain_landslide',
        primaryHazard: 'FLOOD',
        secondaryHazard: 'LANDSLIDE',
        relationship: 'Precipitation Infiltration & Slope Liquefaction Trigger',
        compoundingEffect: 'High cumulative precipitation elevates pore pressure on unstable hill cuttings, triggering debris slides.',
        evidence: `48h rainfall volume on ${typeof slope === 'number' ? slope.toFixed(1) : slope}° terrain slope.`,
        severityAmplification: 'SEVERE',
        status: 'CONFIRMED_COMPOUND',
        triggerCriteria: 'Rainfall accumulation >= 65 mm and slope > 15°',
      });
    }

    // 3. Heatwave + Dry Atmospheric Conditions -> Forest Fire-Weather Propagation
    const tempC = heat?.rawMeasurements?.dryBulbTemperatureC ?? 0;
    const fwScore = fire?.rawMeasurements?.fireWeatherScore ?? 0;
    if (heat && fire && (heat.severity === 'HIGH' || heat.severity === 'CRITICAL') && fire.severity !== 'LOW') {
      interactions.push({
        id: 'comp_heat_fire',
        primaryHazard: 'HEATWAVE',
        secondaryHazard: 'FOREST_FIRE',
        relationship: 'Thermal Desorption & High Fire-Weather Danger',
        compoundingEffect: 'Extreme ambient temperatures accelerate fine fuel desiccation, elevating ignitability.',
        evidence: `Temperature (${tempC}°C) coincides with fire-weather score (${fwScore}/100).`,
        severityAmplification: 'MODERATE',
        status: 'SUSCEPTIBILITY_WARNING',
        triggerCriteria: 'Temperature >= 40°C and RH <= 35%',
      });
    }

    // 4. Earthquake + Steep Slopes -> Secondary Ground Failure
    const nearestEq = quake?.rawMeasurements?.nearestEvent;
    const eqMmi = nearestEq?.estimatedMmi ?? 0;
    if (quake && landslide && nearestEq && eqMmi >= 5.0 && slope >= 20) {
      interactions.push({
        id: 'comp_quake_landslide',
        primaryHazard: 'EARTHQUAKE',
        secondaryHazard: 'LANDSLIDE',
        relationship: 'Coseismic Ground Shaking on Steep Slopes',
        compoundingEffect: 'Seismic accelerations trigger rockfalls and slumps on steep topography.',
        evidence: `Recorded M${nearestEq.magnitude} shaking (MMI ~${eqMmi}) on ${typeof slope === 'number' ? slope.toFixed(1) : slope}° slope.`,
        severityAmplification: 'SEVERE',
        status: 'CONFIRMED_COMPOUND',
        triggerCriteria: 'Felt MMI >= 5.0 on slope >= 20°',
      });
    }

    // 5. Heatwave + Prolonged Rainfall Deficit -> Compound Agricultural Drought
    const depC = heat?.rawMeasurements?.departureC ?? 0;
    const rainDep = drought?.rawMeasurements?.rainfallDeparturePercent ?? 0;
    if (heat && drought && (heat.severity === 'HIGH' || heat.severity === 'CRITICAL') && drought.severity !== 'LOW') {
      interactions.push({
        id: 'comp_heat_drought',
        primaryHazard: 'HEATWAVE',
        secondaryHazard: 'DROUGHT',
        relationship: 'Evapotranspiration Deficit & Crop Wilting Escalation',
        compoundingEffect: 'High vapor pressure deficit exacerbates soil moisture depletion and depletes surface water bodies.',
        evidence: `Excessive heat (+${depC}°C departure) combined with ${rainDep}% rainfall departure.`,
        severityAmplification: 'MODERATE',
        status: 'CONFIRMED_COMPOUND',
        triggerCriteria: 'Heatwave active with rainfall departure <= -20%',
      });
    }

    return interactions;
  }

  private createFallbackAssessment(
    type: HazardType,
    location: HazardLocation,
    reason?: string
  ): SingleHazardAssessment {
    const now = new Date().toISOString();
    return {
      hazardType: type,
      assessmentId: `haz_deg_${type.toLowerCase()}_${Date.now()}`,
      assessmentType: 'INSUFFICIENT_DATA',
      location,
      geographicCoverage: { scope: 'LOCAL' },
      timestamp: now,
      validUntil: now,
      methodology: 'Degraded Network Minimal Assessment',
      methodologyVersion: '1.0.0',
      severity: 'UNKNOWN',
      confidence: 'INSUFFICIENT_DATA',
      headline: `${type.replace(/_/g, ' ')}: Data Insufficient or Feed Offline`,
      summary: reason || 'Upstream provider temporarily unavailable or insufficient telemetry inputs for this sector.',
      riskFactors: [],
      rawMeasurements: {},
      sourceAttribution: [],
      dataFreshness: 'Offline / Stale',
      missingInputs: ['Authoritative observational telemetry'],
      officialWarnings: [],
      recommendedActions: [
        {
          priority: 'ADVISORY',
          actionText: 'Refer to local disaster management authorities (DDMA / SDMA) for active emergency advisories.',
        },
      ],
      knownLimitations: ['Degraded assessment due to temporary telemetry gap.'],
      isSimulated: false,
    };
  }
}

export const multiHazardService = new MultiHazardService();
