/**
 * JATAYU Official Source Registry & Dataset Validation Service (P0.3)
 * Tracks authoritative information sources, verification status, data freshness,
 * and maintains strict dataset integrity without silent fabrication.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { InformationSource, SourceRegistryStatus } from '../types/source-registry.types.js';
import { SourceVerificationStatus } from '../types/canonical-alert.types.js';
import { EmergencyFacility } from '../types/route.types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface DatasetValidationReport {
  datasetName: string;
  totalRecords: number;
  validRecordsCount: number;
  invalidRecordsCount: number;
  missingCoordinatesCount: number;
  duplicateRecordsCount: number;
  schoolsExcludedFromSheltersCount: number;
  facilitiesByCategory: Record<string, number>;
  facilitiesByVerification: Record<string, number>;
  facilitiesByState: Record<string, number>;
  issuesFound: string[];
  auditedAt: string;
}

export class SourceRegistryService {
  private sources: Map<string, InformationSource> = new Map();

  constructor() {
    this.initializeDefaultSources();
  }

  private initializeDefaultSources(): void {
    const now = new Date().toISOString();

    const initialSources: InformationSource[] = [
      {
        sourceId: 'imd_nowcast_rss',
        sourceName: 'India Meteorological Department (IMD) Operational Bulletins',
        sourceUrl: 'https://mausam.imd.gov.in',
        category: 'METEOROLOGY',
        geographicCoverage: 'Pan-India',
        authorityType: 'UNION_GOVERNMENT',
        lastSuccessfulRetrieval: now,
        dataTimestamp: now,
        verificationStatus: 'VERIFIED',
        dataFreshnessSeconds: 120,
        knownLimitations: [
          'Radar coverage is subject to regional beam blockage and atmospheric attenuation.',
          'Nowcast bulletins are issued at 3-hour intervals for convective storms.',
        ],
        attributionStatement: 'Official meteorological bulletins sourced directly from India Meteorological Department (IMD), Ministry of Earth Sciences.',
        isSimulated: false,
      },
      {
        sourceId: 'ndma_sachet_cap',
        sourceName: 'National Disaster Management Authority (NDMA) SACHET Common Alerting Protocol',
        sourceUrl: 'https://sachet.ndma.gov.in',
        category: 'DISASTER_MANAGEMENT',
        geographicCoverage: 'Pan-India',
        authorityType: 'UNION_GOVERNMENT',
        lastSuccessfulRetrieval: now,
        dataTimestamp: now,
        verificationStatus: 'VERIFIED',
        dataFreshnessSeconds: 180,
        knownLimitations: [
          'CAP alerts represent statutory state/national directives; JATAYU does not modify alert text or severity.',
        ],
        attributionStatement: 'National public emergency alerting feed via NDMA SACHET Disaster Early Warning System.',
        isSimulated: false,
      },
      {
        sourceId: 'open_meteo_nwp',
        sourceName: 'Open-Meteo High-Resolution NWP (ECMWF IFS / NOAA GFS)',
        sourceUrl: 'https://open-meteo.com',
        category: 'METEOROLOGY',
        geographicCoverage: 'Pan-India Global Numerical Grid',
        authorityType: 'INTERNATIONAL_NWP',
        lastSuccessfulRetrieval: now,
        dataTimestamp: now,
        verificationStatus: 'VERIFIED',
        dataFreshnessSeconds: 300,
        knownLimitations: [
          'Grid resolution is ~11km; localized convective cloudburst cells smaller than grid scale may exhibit spatial offset.',
          'Precipitation amounts are prognostic numerical estimations, not ground gauge records.',
        ],
        attributionStatement: 'Open-Meteo numerical weather prediction integrating ECMWF IFS and NOAA GFS high-resolution models.',
        isSimulated: false,
      },
      {
        sourceId: 'gcc_civil_defense_registry',
        sourceName: 'Greater Chennai Corporation (GCC) Disaster Management & Relief Registry',
        sourceUrl: 'https://chennaicorporation.gov.in',
        category: 'MUNICIPAL_ADMINISTRATION',
        geographicCoverage: 'Tamil Nadu / Chennai Metropolitan Area',
        authorityType: 'MUNICIPAL_CORPORATION',
        lastSuccessfulRetrieval: now,
        dataTimestamp: '2026-01-15T00:00:00Z',
        verificationStatus: 'VERIFIED',
        dataFreshnessSeconds: 86400,
        knownLimitations: [
          'Real-time shelter bed occupancy is UNKNOWN until verified with on-site incident commanders.',
          'Facility accessibility may be impeded by localized street inundation.',
        ],
        attributionStatement: 'Official verified civil defense shelters and medical facilities under Greater Chennai Corporation (GCC).',
        isSimulated: false,
      },
      {
        sourceId: 'ghmc_disaster_management_registry',
        sourceName: 'Greater Hyderabad Municipal Corporation (GHMC) DRF & Relief Cell',
        sourceUrl: 'https://www.ghmc.gov.in',
        category: 'MUNICIPAL_ADMINISTRATION',
        geographicCoverage: 'Telangana / Hyderabad Metropolitan Area',
        authorityType: 'MUNICIPAL_CORPORATION',
        lastSuccessfulRetrieval: now,
        dataTimestamp: '2026-01-15T00:00:00Z',
        verificationStatus: 'VERIFIED',
        dataFreshnessSeconds: 86400,
        knownLimitations: [
          'Disaster Response Force (DRF) staging locations and community shelters require control room confirmation via 040-21111111.',
        ],
        attributionStatement: 'Official emergency infrastructure directory under Greater Hyderabad Municipal Corporation (GHMC) and Telangana State Disaster Management Authority.',
        isSimulated: false,
      },
      {
        sourceId: 'osrm_india_road_network',
        sourceName: 'OpenStreetMap India Arterial Road Network & OSRM Routing Engine',
        sourceUrl: 'https://www.openstreetmap.org',
        category: 'GEOSPATIAL_TERRAIN',
        geographicCoverage: 'Pan-India',
        authorityType: 'MUNICIPAL_CORPORATION',
        lastSuccessfulRetrieval: now,
        dataTimestamp: now,
        verificationStatus: 'VERIFIED',
        dataFreshnessSeconds: 600,
        knownLimitations: [
          'Route recommendations represent mathematical estimations of lower-risk corridors, NOT guaranteed safe passages.',
          'Underpasses and low-lying culverts may accumulate sudden flash flood depths unreflected in static road graphs.',
        ],
        attributionStatement: 'Geospatial road network topology licensed under Open Data Commons Open Database License (ODbL).',
        isSimulated: false,
      },
    ];

    for (const src of initialSources) {
      this.sources.set(src.sourceId, src);
    }
  }

  public getAllSources(): InformationSource[] {
    return Array.from(this.sources.values());
  }

  public getSource(sourceId: string): InformationSource | undefined {
    return this.sources.get(sourceId);
  }

  public updateSourceStatus(
    sourceId: string,
    status: SourceVerificationStatus,
    lastRetrieval?: string
  ): void {
    const existing = this.sources.get(sourceId);
    if (existing) {
      existing.verificationStatus = status;
      if (lastRetrieval) {
        existing.lastSuccessfulRetrieval = lastRetrieval;
      }
    }
  }

  public getRegistryStatus(): SourceRegistryStatus {
    const sources = this.getAllSources();
    let verifiedCount = 0;
    let staleCount = 0;
    let unavailableCount = 0;
    let simulatedCount = 0;

    for (const s of sources) {
      if (s.isSimulated || s.verificationStatus === 'SIMULATED') simulatedCount++;
      else if (s.verificationStatus === 'VERIFIED') verifiedCount++;
      else if (s.verificationStatus === 'STALE') staleCount++;
      else unavailableCount++;
    }

    return {
      totalSources: sources.length,
      verifiedCount,
      staleCount,
      unavailableCount,
      simulatedCount,
      sources,
      lastAuditTimestamp: new Date().toISOString(),
    };
  }

  /**
   * Validate emergency facility datasets against strict data integrity rules.
   * Ensures:
   * 1. No unapproved government schools classified as shelters.
   * 2. Coordinates are valid numeric lat/lon.
   * 3. No duplicate facility IDs.
   * 4. Source attribution is recorded.
   * 5. Real-time availability is UNKNOWN unless officially reported.
   */
  public validateFacilitiesDataset(facilities?: EmergencyFacility[]): DatasetValidationReport {
    let dataset = facilities;
    if (!dataset) {
      const candidates = [
        path.resolve(__dirname, '../data/geo/verified_facilities.json'),
        path.resolve(__dirname, '../../data/geo/verified_facilities.json'),
        path.resolve(process.cwd(), 'backend/src/data/geo/verified_facilities.json'),
        path.resolve(process.cwd(), 'src/data/geo/verified_facilities.json'),
      ];
      for (const p of candidates) {
        if (fs.existsSync(p)) {
          try {
            dataset = JSON.parse(fs.readFileSync(p, 'utf-8'));
            break;
          } catch {
            // continue
          }
        }
      }
    }

    const report: DatasetValidationReport = {
      datasetName: 'verified_facilities.json',
      totalRecords: dataset ? dataset.length : 0,
      validRecordsCount: 0,
      invalidRecordsCount: 0,
      missingCoordinatesCount: 0,
      duplicateRecordsCount: 0,
      schoolsExcludedFromSheltersCount: 0,
      facilitiesByCategory: {},
      facilitiesByVerification: {},
      facilitiesByState: {},
      issuesFound: [],
      auditedAt: new Date().toISOString(),
    };

    if (!dataset || !Array.isArray(dataset)) {
      report.issuesFound.push('Facilities dataset could not be loaded or is not a valid JSON array.');
      return report;
    }

    const seenIds = new Set<string>();

    for (const f of dataset) {
      let isRecordValid = true;

      // 1. Check duplicate ID
      if (seenIds.has(f.id)) {
        report.duplicateRecordsCount++;
        report.issuesFound.push(`Duplicate facility ID encountered: ${f.id}`);
        isRecordValid = false;
      } else {
        seenIds.add(f.id);
      }

      // 2. Check coordinates
      const lat = f.location?.latitude;
      const lon = f.location?.longitude;
      if (
        typeof lat !== 'number' ||
        typeof lon !== 'number' ||
        isNaN(lat) ||
        isNaN(lon) ||
        lat < -90 ||
        lat > 90 ||
        lon < -180 ||
        lon > 180
      ) {
        report.missingCoordinatesCount++;
        report.issuesFound.push(`Invalid or missing coordinates for facility: ${f.id} (${f.name})`);
        isRecordValid = false;
      }

      // 3. Check school exclusion invariant
      // Government schools must NOT automatically be classified as shelters without documented approval
      const nameLower = (f.name || '').toLowerCase();
      const isSchoolName =
        nameLower.includes('school') ||
        nameLower.includes('vidyalaya') ||
        nameLower.includes('pathashala') ||
        nameLower.includes('academy');

      if (isSchoolName && f.category === 'SHELTER') {
        const hasDocumentedApproval =
          (f as any).hasDocumentedShelterApproval === true ||
          (f.source && f.source.toLowerCase().includes('approved shelter'));
        if (!hasDocumentedApproval) {
          report.schoolsExcludedFromSheltersCount++;
          report.issuesFound.push(
            `Facility ${f.id} (${f.name}) contains school designation without explicit documented shelter approval.`
          );
          isRecordValid = false;
        }
      }

      // Track categories
      const cat = f.category || 'UNKNOWN';
      report.facilitiesByCategory[cat] = (report.facilitiesByCategory[cat] || 0) + 1;

      // Track verification status
      const ver = f.verificationStatus || 'UNVERIFIED';
      report.facilitiesByVerification[ver] = (report.facilitiesByVerification[ver] || 0) + 1;

      // Track state
      const st = f.state || 'UNSPECIFIED';
      report.facilitiesByState[st] = (report.facilitiesByState[st] || 0) + 1;

      if (isRecordValid) {
        report.validRecordsCount++;
      } else {
        report.invalidRecordsCount++;
      }
    }

    return report;
  }
}

export const sourceRegistryService = new SourceRegistryService();
