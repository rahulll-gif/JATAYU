/**
 * JATAYU Personalized Disaster Action Plan Contract (P0.1)
 * Bridges predictive intelligence, official alerts, safe evacuation, and emergency resources.
 */

export interface ActionPlanLocationRequest {
  latitude?: number;
  longitude?: number;
  locality?: string;
  district?: string;
  state?: string;
  hazardType?: string;
  preferredLanguage?: 'en' | 'hi' | 'te' | 'ta';
  isSimulatedScenario?: boolean;
  simulationScenarioId?: string;
}

export interface ResolvedLocationInfo {
  name: string;
  latitude: number;
  longitude: number;
  district: string;
  state: string;
  resolutionMethod:
    | 'EXPLICIT_COORDINATES'
    | 'PRESET_MUNICIPAL'
    | 'GEOCODED'
    | 'IP_FALLBACK'
    | 'UNRESOLVED_REGIONAL_FALLBACK';
  confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'UNRESOLVED';
  isRegionalEstimate?: boolean;
  unresolvedQuery?: string;
  clarificationMessage?: string;
}

export interface CurrentConditionsInfo {
  weatherDescription: string;
  temperatureC: number;
  apparentTemperatureC: number;
  precipitationMmH: number;
  windSpeedKmh: number;
  windDirectionDegrees: number;
  surfacePressureHpa: number;
  relativeHumidityPercent: number;
  soilMoistureVolumetricPercent?: number;
  isStale: boolean;
  observationTime: string;
}

export interface OfficialDisasterWarning {
  warningId: string;
  authority: string; // e.g. "India Meteorological Department (IMD)"
  severity: 'WARNING_RED' | 'ALERT_ORANGE' | 'WATCH_YELLOW' | 'NO_WARNING_GREEN';
  colorCode: string;
  hazardType: string;
  headline: string;
  effectiveFrom: string;
  effectiveUntil: string;
  isOfficialBulletin: boolean;
}

export interface ActionPlanRiskSummary {
  classification: 'CRITICAL' | 'HIGH' | 'ELEVATED' | 'MODERATE' | 'LOW';
  overallScore: number; // 0 - 100
  hazardType?: string; // e.g. "URBAN_FLASH_FLOOD" | "CYCLONIC_PRECIPITATION"
  isOfficialClassification: boolean;
  modelType: string; // e.g. "JATAYU Indicative Hydrodynamic Heuristic"
  modelMethodologyVersion?: string; // e.g. "JATAYU-HEURISTIC-v2.1"
  label: string;
  contributingFactorsBreakdown?: {
    intensity: { rawValue: number; unit: string; nominalWeight: number; activeWeight: number; contribution: number; threshold: string };
    accumulation: { rawValue: number; unit: string; nominalWeight: number; activeWeight: number; contribution: number; threshold: string };
    soilSaturation: { rawValue: number | null; unit: string; nominalWeight: number; activeWeight: number; contribution: number; threshold: string; status: string };
    topography: { rawValue: number | null; unit: string; nominalWeight: number; activeWeight: number; contribution: number; threshold: string; status: string };
  };
  missingInputs?: string[];
  assessmentLimitations?: string[];
}

export interface RiskFactorExplanation {
  factorId?: string;
  factorName: string;
  observedValue: string;
  rawValue?: number | null;
  unit?: string;
  threshold?: string;
  nominalWeight?: number;
  normalizedWeight?: number;
  calculatedContribution?: number;
  riskContribution: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';
  benchmark: string;
  basis?: string;
  status?: 'MEASURED' | 'ESTIMATED' | 'UNAVAILABLE';
  sourceAttribution?: string;
  dataTimestamp?: string;
  explanation: string;
  plainLanguageExplanation?: string;
}

export interface DataCompletenessAndFreshness {
  weatherFreshnessSeconds: number;
  officialAlertFreshnessSeconds: number;
  facilitiesRegistryFreshnessDays: number;
  completenessScorePercent: number;
  isDegradedMode: boolean;
  degradedReasons?: string[];
  missingDataElements: string[];
}

export interface VerifiedShelterResource {
  id: string;
  name: string;
  address: string;
  distanceKm: number;
  contactPhone: string;
  verificationStatus: 'OFFICIALLY_VERIFIED' | 'COMMUNITY_VERIFIED';
  currentAvailability: 'UNKNOWN' | 'OPEN' | 'AT_CAPACITY';
  isDocumentedShelter: boolean; // Must be true; government schools unapproved for shelters are excluded
  officialAuthoritySource: string;
}

export interface VerifiedHospitalResource {
  id: string;
  name: string;
  address: string;
  distanceKm: number;
  contactPhone: string;
  category: 'HOSPITAL' | 'TRAUMA_CENTRE' | 'ORR_TRAUMA_CENTRE';
  verificationStatus: 'OFFICIALLY_VERIFIED' | 'GENERAL_DIRECTORY';
  hasEmergencyTraumaCare: boolean;
  source: string;
}

export interface EmergencyHelplineContact {
  agency: string;
  number: string;
  tollFree: boolean;
  scope: 'NATIONAL' | 'STATE' | 'DISTRICT' | 'MUNICIPAL';
  recommendedFor: string;
}

export interface RouteAlternativeComparison {
  routeId: string;
  name: string;
  distanceKm: number;
  durationMinutes: number;
  hazardScore: number; // 0-100
  hazardExposureLevel: 'LOW' | 'MODERATE' | 'ELEVATED' | 'HIGH' | 'CRITICAL';
  elevationMinMeters?: number;
  elevationMaxMeters?: number;
  causewayCrossingsCount: number;
  rank: number;
  isRecommended: boolean;
  rankingRationale: string;
}

export interface EvacuationRouteAdvice {
  isEvacuationRecommended: boolean;
  urgencyLevel: 'IMMEDIATE' | 'PREPARE' | 'SHELTER_IN_PLACE' | 'NOT_APPLICABLE';
  roadConditionsKnown: boolean;
  roadConditionStatus: 'CONFIRMED_PASSABLE' | 'CURRENT_ROAD_CONDITIONS_UNAVAILABLE' | 'REPORTED_FLOOD_HAZARD';
  recommendedRoute?: {
    routeId: string;
    targetFacilityName: string;
    distanceKm: number;
    estimatedMinutes: number;
    riskScore: number;
    riskTier: string;
    isVerifiedAccessible?: boolean;
    roadConditionStatus?: string;
    whyConsideredLowerRisk: string;
    turnByTurnHighlights: string[];
    disclaimer: string;
  };
  alternativeRoutesCount: number;
  alternativeRouteComparisons?: RouteAlternativeComparison[];
  warningsToAvoid: string[];
}

export interface OfficialSourceAttribution {
  sourceId: string;
  sourceName: string;
  sourceUrl?: string;
  lastRetrieved: string;
  dataTimestamp: string;
  disclaimer: string;
}

export interface DisasterActionPlan {
  planId: string;
  generatedAt: string;
  validUntil: string;
  language: 'en' | 'hi' | 'te' | 'ta';
  isSimulation: boolean;
  simulationScenarioId?: string;

  // 14 Structured Requirements
  resolvedLocation: ResolvedLocationInfo;
  currentConditions: CurrentConditionsInfo;
  officialDisasterWarnings: OfficialDisasterWarning[];
  riskSummary: ActionPlanRiskSummary;
  riskFactorExplanations: RiskFactorExplanation[];
  dataFreshness: DataCompletenessAndFreshness;
  recommendedPreparednessActions: {
    immediate: string[];
    shortTerm: string[];
    contingency: string[];
  };
  verifiedEmergencyShelters: VerifiedShelterResource[];
  verifiedGovernmentHospitals: VerifiedHospitalResource[];
  relevantEmergencyHelplines: EmergencyHelplineContact[];
  evacuationRouteAdvice: EvacuationRouteAdvice;
  officialInformationSources: OfficialSourceAttribution[];
  lastUpdatedTimestamp: string;
  limitationsAndUncertainties: string[];
}
