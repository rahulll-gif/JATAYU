/**
 * JATAYU Official Source Registry Types
 * Tracks official authoritative data sources, data freshness, verification status, and limitations.
 */

import { SourceVerificationStatus } from './canonical-alert.types.js';

export type SourceCategory =
  | 'METEOROLOGY'
  | 'DISASTER_MANAGEMENT'
  | 'MUNICIPAL_ADMINISTRATION'
  | 'EMERGENCY_HEALTHCARE'
  | 'GEOSPATIAL_TERRAIN';

export interface InformationSource {
  sourceId: string;
  sourceName: string;
  sourceUrl: string;
  category: SourceCategory;
  geographicCoverage: string; // e.g. "Pan-India", "Telangana / Hyderabad", "Tamil Nadu / Chennai"
  authorityType: 'UNION_GOVERNMENT' | 'STATE_GOVERNMENT' | 'MUNICIPAL_CORPORATION' | 'INTERNATIONAL_NWP';
  lastSuccessfulRetrieval: string;
  dataTimestamp: string;
  verificationStatus: SourceVerificationStatus;
  dataFreshnessSeconds: number;
  knownLimitations: string[];
  attributionStatement: string;
  isSimulated: boolean;
}

export interface SourceRegistryStatus {
  totalSources: number;
  verifiedCount: number;
  staleCount: number;
  unavailableCount: number;
  simulatedCount: number;
  sources: InformationSource[];
  lastAuditTimestamp: string;
}
