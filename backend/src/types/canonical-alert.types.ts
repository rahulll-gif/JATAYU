/**
 * JATAYU Canonical Disaster Alert Contract
 * Shared typed contract for unified multi-channel communication engine.
 */

export type DisasterSeverity = 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW' | 'INFO';

export type DisasterType =
  | 'FLOOD'
  | 'URBAN_INUNDATION'
  | 'CYCLONE'
  | 'HEAVY_RAINFALL'
  | 'CLOUDBURST'
  | 'LANDSLIDE'
  | 'STORM_SURGE'
  | 'GENERAL_METEOROLOGICAL';

export type AlertChannelType =
  | 'WEBSITE'
  | 'TELEGRAM'
  | 'WHATSAPP'
  | 'SMS'
  | 'VOICE_AGENT';

export type DeliveryStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'QUEUED'
  | 'PROVIDER_ACCEPTED'
  | 'DELIVERED'
  | 'FAILED'
  | 'SKIPPED'
  | 'SIMULATED';

export type AlertApprovalStatus =
  | 'PENDING_REVIEW'
  | 'AUTOMATED_APPROVED'
  | 'MANUALLY_APPROVED'
  | 'REJECTED'
  | 'SIMULATION_ONLY';

export type SourceVerificationStatus =
  | 'VERIFIED'
  | 'STALE'
  | 'PARTIALLY_VERIFIED'
  | 'UNVERIFIED'
  | 'UNAVAILABLE'
  | 'SIMULATED';

export interface AffectedGeographicScope {
  state: string;
  district: string;
  locality?: string;
  coordinates?: {
    latitude: number;
    longitude: number;
    radiusKm?: number;
  };
  boundingPolygon?: [number, number][]; // [lon, lat][]
}

export interface EmergencyResourceSummary {
  helplineNumbers: { name: string; number: string; category: string }[];
  nearestSheltersCount: number;
  nearestHospitalsCount: number;
  recommendedSafeRouteAvailable: boolean;
  evacuationRecommended: boolean;
}

export interface CanonicalDisasterAlert {
  alertId: string;
  eventId: string;
  disasterType: DisasterType;
  severity: DisasterSeverity;
  affectedLocation: string;
  geographicScope: AffectedGeographicScope;
  title: string;
  summary: string;
  recommendedActions: string[];
  emergencyResources: EmergencyResourceSummary;
  officialSources: {
    sourceId: string;
    sourceName: string;
    sourceUrl?: string;
    timestamp: string;
  }[];
  verificationStatus: SourceVerificationStatus;
  createdAt: string;
  expiresAt: string;
  language: 'en' | 'hi' | 'te' | 'ta';
  approvalStatus: AlertApprovalStatus;
  isSimulation: boolean;
  simulationScenarioId?: string;
}

export interface ChannelDeliveryResult {
  channel: AlertChannelType;
  status: DeliveryStatus;
  recipientCount?: number;
  recipientIdentifier?: string; // masked phone, channel ID, etc.
  dispatchedAt: string;
  completedAt?: string;
  latencyMs?: number;
  providerResponseCode?: string;
  error?: string;
  messageContentPreview: string;
  isDryRun: boolean;
  isSimulation: boolean;
}

export interface MultiChannelDispatchReport {
  alertId: string;
  dispatchedAt: string;
  approvalStatus: AlertApprovalStatus;
  isSimulation: boolean;
  channelResults: Record<AlertChannelType, ChannelDeliveryResult>;
  summary: {
    totalChannels: number;
    successfulChannels: number;
    failedChannels: number;
    skippedChannels: number;
    simulatedChannels: number;
  };
}
