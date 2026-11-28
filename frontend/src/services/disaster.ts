import { fetchJson } from './api';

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

export interface DisasterActionPlan {
  planId: string;
  generatedAt: string;
  validUntil: string;
  language: 'en' | 'hi' | 'te' | 'ta';
  isSimulation: boolean;
  simulationScenarioId?: string;

  resolvedLocation: {
    name: string;
    latitude: number;
    longitude: number;
    district: string;
    state: string;
    resolutionMethod: string;
    confidence: string;
    isRegionalEstimate?: boolean;
    unresolvedQuery?: string;
    clarificationMessage?: string;
  };
  currentConditions: {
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
  };
  officialDisasterWarnings: {
    warningId: string;
    authority: string;
    severity: string;
    colorCode: string;
    hazardType: string;
    headline: string;
    effectiveFrom: string;
    effectiveUntil: string;
    isOfficialBulletin: boolean;
  }[];
  riskSummary: {
    classification: string;
    overallScore: number;
    hazardType?: string;
    isOfficialClassification: boolean;
    modelType: string;
    modelMethodologyVersion?: string;
    label: string;
    contributingFactorsBreakdown?: {
      intensity: { rawValue: number; unit: string; nominalWeight: number; activeWeight: number; contribution: number; threshold: string };
      accumulation: { rawValue: number; unit: string; nominalWeight: number; activeWeight: number; contribution: number; threshold: string };
      soilSaturation: { rawValue: number | null; unit: string; nominalWeight: number; activeWeight: number; contribution: number; threshold: string; status: string };
      topography: { rawValue: number | null; unit: string; nominalWeight: number; activeWeight: number; contribution: number; threshold: string; status: string };
    };
    missingInputs?: string[];
    assessmentLimitations?: string[];
  };
  riskFactorExplanations: {
    factorId?: string;
    factorName: string;
    observedValue: string;
    rawValue?: number | null;
    unit?: string;
    threshold?: string;
    nominalWeight?: number;
    normalizedWeight?: number;
    calculatedContribution?: number;
    riskContribution: string;
    benchmark: string;
    basis?: string;
    status?: string;
    sourceAttribution?: string;
    dataTimestamp?: string;
    explanation: string;
    plainLanguageExplanation?: string;
  }[];
  dataFreshness: {
    weatherFreshnessSeconds: number;
    officialAlertFreshnessSeconds: number;
    facilitiesRegistryFreshnessDays: number;
    completenessScorePercent: number;
    isDegradedMode: boolean;
    missingDataElements: string[];
  };
  recommendedPreparednessActions: {
    immediate: string[];
    shortTerm: string[];
    contingency: string[];
  };
  verifiedEmergencyShelters: {
    id: string;
    name: string;
    address: string;
    distanceKm: number;
    contactPhone: string;
    verificationStatus: string;
    currentAvailability: string;
    isDocumentedShelter: boolean;
    officialAuthoritySource: string;
  }[];
  verifiedGovernmentHospitals: {
    id: string;
    name: string;
    address: string;
    distanceKm: number;
    contactPhone: string;
    category: string;
    verificationStatus: string;
    hasEmergencyTraumaCare: boolean;
    source: string;
  }[];
  relevantEmergencyHelplines: {
    agency: string;
    number: string;
    tollFree: boolean;
    scope: string;
    recommendedFor: string;
  }[];
  evacuationRouteAdvice: {
    isEvacuationRecommended: boolean;
    urgencyLevel: string;
    roadConditionsKnown?: boolean;
    roadConditionStatus?: string;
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
    alternativeRouteComparisons?: Array<{
      routeId: string;
      name: string;
      distanceKm: number;
      durationMinutes: number;
      hazardScore: number;
      hazardExposureLevel: string;
      elevationMinMeters?: number;
      elevationMaxMeters?: number;
      causewayCrossingsCount: number;
      rank: number;
      isRecommended: boolean;
      rankingRationale: string;
    }>;
    warningsToAvoid: string[];
  };
  officialInformationSources: {
    sourceId: string;
    sourceName: string;
    sourceUrl?: string;
    lastRetrieved: string;
    dataTimestamp: string;
    disclaimer: string;
  }[];
  lastUpdatedTimestamp: string;
  limitationsAndUncertainties: string[];
}

export interface SimulationScenarioDefinition {
  scenarioId: string;
  name: string;
  disasterType: string;
  severity: string;
  defaultLocation: {
    name: string;
    latitude: number;
    longitude: number;
    district: string;
    state: string;
  };
  simulatedPrecipitationMmH: number;
  simulatedPast24hRainfallMm: number;
  description: string;
  historicalPrecedent: string;
  targetChannels: string[];
}

export interface SimulationRunResult {
  simulationId: string;
  scenario: SimulationScenarioDefinition;
  executedAt: string;
  totalDurationMs: number;
  isStrictlyIsolated: boolean;
  timeline: {
    stepNumber: number;
    stepName: string;
    status: string;
    timestamp: string;
    durationMs: number;
    detail: string;
  }[];
  actionPlan: DisasterActionPlan;
  canonicalAlert: any;
  dispatchReport: any;
  sourceAttribution: any[];
  verificationAudit: any;
}

export async function getDisasterActionPlan(
  req: ActionPlanLocationRequest
): Promise<DisasterActionPlan> {
  return fetchJson<DisasterActionPlan>('/disaster/action-plan', {
    method: 'POST',
    body: JSON.stringify(req),
  });
}

export async function getSourceRegistry(): Promise<any> {
  return fetchJson<any>('/disaster/sources');
}

export async function getDatasetValidationReport(): Promise<any> {
  return fetchJson<any>('/disaster/validate-datasets');
}

export async function getSimulationScenarios(): Promise<{
  scenarios: SimulationScenarioDefinition[];
  count: number;
  primaryScenarioId: string;
}> {
  return fetchJson<{
    scenarios: SimulationScenarioDefinition[];
    count: number;
    primaryScenarioId: string;
  }>('/disaster/simulation-scenarios');
}

export async function runDisasterSimulation(config: {
  scenarioId: string;
  severity?: string;
  precipitationMmH?: number;
  language?: string;
  channels?: string[];
}): Promise<SimulationRunResult> {
  return fetchJson<SimulationRunResult>('/disaster/simulate', {
    method: 'POST',
    body: JSON.stringify(config),
  });
}

export async function getSimulationHistory(): Promise<{
  history: SimulationRunResult[];
  count: number;
}> {
  return fetchJson<{ history: SimulationRunResult[]; count: number }>(
    '/disaster/simulation-history'
  );
}
