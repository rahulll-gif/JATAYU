/**
 * JATAYU Pan-India Multi-Hazard Types & Data Contracts (Frontend)
 */

export type HazardType =
  | 'FLOOD'
  | 'CYCLONE'
  | 'HEATWAVE'
  | 'FOREST_FIRE'
  | 'LANDSLIDE'
  | 'DROUGHT'
  | 'EARTHQUAKE'
  | 'THUNDERSTORM'
  | 'LIGHTNING'
  | 'TSUNAMI'
  | 'COLD_WAVE';

export type HazardAssessmentType =
  | 'OFFICIAL_WARNING'
  | 'HEURISTIC_RISK_ESTIMATE'
  | 'FORECAST_BASED_ASSESSMENT'
  | 'OBSERVED_EVENT'
  | 'SATELLITE_DETECTION'
  | 'HISTORICAL_SUSCEPTIBILITY'
  | 'SIMULATED_EVENT'
  | 'INSUFFICIENT_DATA';

export type HazardSeverity =
  | 'CRITICAL'
  | 'HIGH'
  | 'ELEVATED'
  | 'GUARDED'
  | 'LOW'
  | 'UNKNOWN';

export type HazardConfidence =
  | 'HIGH'
  | 'MEDIUM'
  | 'LOW'
  | 'INSUFFICIENT_DATA';

export interface HazardLocation {
  name: string;
  latitude: number;
  longitude: number;
  district?: string;
  state?: string;
  elevationMslMeters?: number;
}

export interface HazardFactor {
  factorId: string;
  factorName: string;
  basis: string;
  rawValue: number | string;
  unit: string;
  status: 'CRITICAL' | 'ELEVATED' | 'NORMAL' | 'UNAVAILABLE' | 'MEASURED' | 'ESTIMATED';
  nominalWeight?: number;
  contributionPoints?: number;
  threshold?: string;
  explanation?: string;
}

export interface SourceAttribution {
  sourceName: string;
  publisher: string;
  uri?: string;
  lastUpdated: string;
  license?: string;
}

export interface OfficialHazardWarning {
  source: string;
  category: string;
  severity: string;
  headline: string;
  bulletinId?: string;
  issuedAt?: string;
  expiresAt?: string;
  instructions?: string;
}

export interface RecommendedHazardAction {
  priority: 'IMMEDIATE' | 'HIGH' | 'MODERATE' | 'ADVISORY';
  actionText: string;
  timeWindow?: string;
  sourceAuthority?: string;
}

export interface SingleHazardAssessment {
  hazardType: HazardType;
  assessmentId: string;
  assessmentType: HazardAssessmentType;
  location: HazardLocation;
  geographicCoverage: {
    scope: 'LOCAL' | 'DISTRICT' | 'REGIONAL' | 'STATE' | 'NATIONAL';
    radiusKm?: number;
  };
  timestamp: string;
  validUntil: string;
  methodology: string;
  methodologyVersion: string;
  severity: HazardSeverity;
  hazardScore?: number;
  confidence: HazardConfidence;
  headline: string;
  summary: string;
  riskFactors: HazardFactor[];
  rawMeasurements: Record<string, any>;
  sourceAttribution: SourceAttribution[];
  dataFreshness: string;
  missingInputs: string[];
  officialWarnings: OfficialHazardWarning[];
  recommendedActions: RecommendedHazardAction[];
  knownLimitations: string[];
  isSimulated: boolean;
}

export interface CompoundHazardInteraction {
  id: string;
  primaryHazard: HazardType;
  secondaryHazard: HazardType;
  relationship: string;
  compoundingEffect: string;
  evidence: string;
  severityAmplification: 'SEVERE' | 'MODERATE' | 'NEGLIGIBLE';
  status: 'CONFIRMED_COMPOUND' | 'SUSCEPTIBILITY_WARNING' | 'INACTIVE';
  triggerCriteria: string;
}

export interface MultiHazardSummaryResponse {
  location: HazardLocation;
  timestamp: string;
  activeHazards: SingleHazardAssessment[];
  compoundInteractions: CompoundHazardInteraction[];
  systemHealth: {
    sourcesOnline: number;
    totalSources: number;
    degradedHazards: HazardType[];
  };
}
