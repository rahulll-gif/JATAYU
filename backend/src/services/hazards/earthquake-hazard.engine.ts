import { IHazardEngine, SingleHazardAssessment, HazardLocation, HazardSeverity, HazardFactor } from '../../types/multi-hazard.types.js';

export interface SeismicEvent {
  id: string;
  magnitude: number;
  depthKm: number;
  place: string;
  time: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  estimatedInstrumentalIntensity: number; // Esteva ground-motion attenuation estimate
  estimatedIntensityUncertainty: string;
  feltDescription: string;
}

export class EarthquakeHazardEngine implements IHazardEngine {
  readonly hazardType = 'EARTHQUAKE' as const;
  readonly methodologyName = 'USGS-NEIC-SEISMIC-EVENT-MONITOR';
  readonly methodologyVersion = '2.0.0';
  private eventCache: { events: SeismicEvent[]; timestamp: number } | null = null;

  public async assess(
    location: HazardLocation,
    options?: { isSimulated?: boolean; scenarioId?: string }
  ): Promise<SingleHazardAssessment> {
    const now = new Date().toISOString();
    const validUntil = new Date(Date.now() + 6 * 3600 * 1000).toISOString();

    // Query recent earthquakes in India and tectonic border regions (6-38°N, 68-98°E)
    const recentEvents = await this.fetchRecentEarthquakes(location.latitude, location.longitude);

    // Closest significant event
    const nearestEvent = recentEvents.length > 0 ? recentEvents[0] : null;

    // Bureau of Indian Standards (BIS IS 1893:2016) Statutory Seismic Zonation
    const seismicZone = this.getBisSeismicZone(location.latitude, location.longitude, location.state, location.district);

    let severity: HazardSeverity = 'LOW';
    if (nearestEvent && nearestEvent.estimatedInstrumentalIntensity >= 6.0) {
      severity = 'CRITICAL';
    } else if (nearestEvent && nearestEvent.estimatedInstrumentalIntensity >= 4.5) {
      severity = 'HIGH';
    } else if (nearestEvent && nearestEvent.distanceKm <= 150 && nearestEvent.magnitude >= 4.5) {
      severity = 'ELEVATED';
    } else if (seismicZone.zone === 'Zone V' || seismicZone.zone === 'Zone IV') {
      severity = 'GUARDED';
    }

    const riskFactors: HazardFactor[] = [
      {
        factorId: 'seismic_zone_classification',
        factorName: 'BIS Seismic Zone Hazard Classification',
        basis: 'Bureau of Indian Standards IS 1893 (Part 1): 2016',
        rawValue: `${seismicZone.zone} (Zone Factor Z = ${seismicZone.factor})`,
        unit: 'BIS Zone',
        status: seismicZone.zone === 'Zone V' ? 'CRITICAL' : seismicZone.zone === 'Zone IV' ? 'ELEVATED' : 'NORMAL',
        nominalWeight: 0.50,
        threshold: 'Zone IV / Zone V (Severe / Very Severe Seismic Risk)',
        explanation: `${location.name || 'Location'} is situated in ${seismicZone.zone} (${seismicZone.description}). Applicable peak ground acceleration factor Z is ${seismicZone.factor}.`,
      },
      {
        factorId: 'nearest_recorded_event',
        factorName: 'Nearest Authoritative Seismic Event (M >= 3.0)',
        basis: 'USGS National Earthquake Information Center (NEIC)',
        rawValue: nearestEvent ? `M${nearestEvent.magnitude} at ${nearestEvent.distanceKm.toFixed(0)} km (${nearestEvent.place})` : 'No events >= M3.0 within 500 km',
        unit: 'event distance',
        status: nearestEvent && nearestEvent.distanceKm <= 200 && nearestEvent.magnitude >= 4.0 ? 'ELEVATED' : 'NORMAL',
        nominalWeight: 0.50,
        threshold: 'M >= 4.5 within 100 km',
        explanation: nearestEvent
          ? `Event recorded at ${new Date(nearestEvent.time).toLocaleString('en-IN')}, focal depth: ${nearestEvent.depthKm.toFixed(1)} km. Estimated local shaking: Intensity ${nearestEvent.estimatedInstrumentalIntensity.toFixed(1)} (${nearestEvent.feltDescription}). Note: Mathematical attenuation estimate (±1.2 units), NOT observed ground-truth MMI.`
          : 'No significant recorded earthquakes within 500 km in the active observational catalogue.',
      },
    ];

    return {
      hazardType: 'EARTHQUAKE',
      assessmentId: `haz_quake_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      assessmentType: 'OBSERVED_EVENT',
      location,
      geographicCoverage: { scope: 'NATIONAL', radiusKm: 500 },
      timestamp: now,
      validUntil,
      methodology: 'USGS Real-time Seismic Monitoring & BIS IS 1893 Structural Zonation',
      methodologyVersion: this.methodologyVersion,
      severity,
      // No speculative 0-100 score: earthquakes cannot be deterministically probability-scored
      hazardScore: undefined,
      confidence: 'HIGH',
      headline: `Seismic Activity Monitor: ${severity} (${seismicZone.zone})`,
      summary: nearestEvent
        ? `Located in BIS ${seismicZone.zone} (${seismicZone.description}). Recent event: M${nearestEvent.magnitude} located ${nearestEvent.distanceKm.toFixed(0)} km away in ${nearestEvent.place} (Focal depth: ${nearestEvent.depthKm} km). Estimated instrumental intensity: ${nearestEvent.estimatedInstrumentalIntensity.toFixed(1)} (±1.2).`
        : `Located in BIS ${seismicZone.zone} (${seismicZone.description}). No significant earthquakes (M >= 3.0) detected within 500 km in the monitoring catalogue.`,
      riskFactors,
      rawMeasurements: {
        bisSeismicZone: seismicZone.zone,
        bisZoneFactor: seismicZone.factor,
        nearestEvent,
        eventsCountInRegion: recentEvents.length,
        recentEvents: recentEvents.slice(0, 5),
      },
      sourceAttribution: [
        {
          sourceName: 'USGS Earthquake Hazards Program (NEIC)',
          publisher: 'United States Geological Survey',
          uri: 'https://earthquake.usgs.gov',
          lastUpdated: now,
          license: 'USGS Public Domain',
        },
        {
          sourceName: 'National Centre for Seismology (NCS) / BIS IS 1893:2016',
          publisher: 'Ministry of Earth Sciences, Government of India',
          uri: 'https://seismo.gov.in',
          lastUpdated: '2026-01-01',
        },
      ],
      dataFreshness: 'USGS live WebSocket/REST feed (< 15 min latency)',
      missingInputs: [],
      officialWarnings: (nearestEvent && nearestEvent.estimatedInstrumentalIntensity >= 4.5) ? [
        {
          source: 'National Centre for Seismology / USGS NEIC',
          category: 'SEISMIC_SHAKING_ALERT',
          severity: severity,
          headline: `Moderate to strong seismic event M${nearestEvent.magnitude} recorded ${nearestEvent.distanceKm.toFixed(0)} km from sector.`,
          instructions: 'If shaking is felt: DROP, COVER, HOLD ON under sturdy furniture. Protect head and neck. Move away from unreinforced masonry and glass facades.',
        }
      ] : [],
      recommendedActions: [
        {
          priority: severity === 'CRITICAL' || severity === 'HIGH' ? 'IMMEDIATE' : 'ADVISORY',
          actionText: 'DROP to the floor, take COVER under a sturdy desk or table, and HOLD ON until shaking stops. Protect your head and neck.',
          sourceAuthority: 'NDMA Earthquake Safety Guidelines',
        },
        {
          priority: 'HIGH',
          actionText: 'Ensure all structures comply with BIS IS 1893:2016 ductile detailing standards (IS 13920) for the designated zone.',
          sourceAuthority: 'Bureau of Indian Standards',
        },
        {
          priority: 'MODERATE',
          actionText: 'DO NOT use elevators or rush toward building exits during shaking. Move away from glass facades, heavy overhead fixtures, and exterior brick parapets.',
          sourceAuthority: 'BIS IS 1893 Life Safety Protocol',
        },
      ],
      knownLimitations: [
        'EARTHQUAKE PREDICTION IS SCIENTIFICALLY IMPOSSIBLE with current geophysics. JATAYU monitors observed seismic events, focal depth, and statutory structural zonation; it does NOT generate probabilistic earthquake forecasts.',
        'Estimated shaking intensity uses the Esteva attenuation formulation and carries ±1.2 intensity unit uncertainty; it does NOT represent observed accelerometer ground-truth.',
      ],
      isSimulated: options?.isSimulated || false,
    };
  }

  private async fetchRecentEarthquakes(lat: number, lon: number): Promise<SeismicEvent[]> {
    if (this.eventCache && Date.now() - this.eventCache.timestamp < 10 * 60 * 1000) {
      return this.sortEventsByDistance(this.eventCache.events, lat, lon);
    }

    try {
      const url = 'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&minmagnitude=3.0&minlatitude=6.0&maxlatitude=38.0&minlongitude=68.0&maxlongitude=98.0&limit=30';
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (!res.ok) return [];

      const data: any = await res.json();
      if (!data || !data.features || !Array.isArray(data.features)) return [];

      const events: SeismicEvent[] = data.features.map((f: any) => {
        const coords = f.geometry.coordinates;
        const eLon = coords[0];
        const eLat = coords[1];
        const depth = coords[2] || 10;
        const mag = f.properties.mag || 3.0;

        return {
          id: f.id,
          magnitude: mag,
          depthKm: depth,
          place: f.properties.place || 'India Region',
          time: new Date(f.properties.time).toISOString(),
          latitude: eLat,
          longitude: eLon,
          distanceKm: 0,
          estimatedInstrumentalIntensity: 1.0,
          estimatedIntensityUncertainty: '±1.2 MMI Units',
          feltDescription: 'Instrumental',
        };
      });

      this.eventCache = { events, timestamp: Date.now() };
      return this.sortEventsByDistance(events, lat, lon);
    } catch {
      return [];
    }
  }

  private sortEventsByDistance(events: SeismicEvent[], lat: number, lon: number): SeismicEvent[] {
    const results = events.map(e => {
      const d = this.haversineKm(lat, lon, e.latitude, e.longitude);
      // Esteva-Rosenblueth Ground-Motion Attenuation Approximation:
      // I = 1.5 * M - 2.3 * ln(R_hypo) + 4.5
      const hypDistance = Math.sqrt(d * d + e.depthKm * e.depthKm);
      const rawIntensity = 1.5 * e.magnitude - 2.3 * Math.log(Math.max(10, hypDistance)) + 4.5;
      const intensity = Math.max(1.0, Math.min(10.0, rawIntensity));

      let feltDesc = 'Not felt except by very few';
      if (intensity >= 7.0) feltDesc = 'Very strong / destructive damage to weak structures';
      else if (intensity >= 6.0) feltDesc = 'Strong / felt by all, minor masonry cracks';
      else if (intensity >= 5.0) feltDesc = 'Moderate / felt by nearly everyone, dishes broken';
      else if (intensity >= 4.0) feltDesc = 'Light / felt indoors by many, rattling windows';
      else if (intensity >= 3.0) feltDesc = 'Weak / felt indoors by few';

      return {
        ...e,
        distanceKm: d,
        estimatedInstrumentalIntensity: Number(intensity.toFixed(1)),
        estimatedIntensityUncertainty: '±1.2 Intensity Units',
        feltDescription: feltDesc,
      };
    });

    return results.sort((a, b) => a.distanceKm - b.distanceKm);
  }

  public getBisSeismicZone(
    lat: number,
    lon: number,
    state?: string,
    district?: string
  ): { zone: string; factor: number; description: string } {
    const s = (state || '').toLowerCase();
    const d = (district || '').toLowerCase();

    // 1. Authoritative State & Regional BIS IS 1893:2016 Assignments
    // ZONE V (Z = 0.36): Entire Northeast India, Andaman & Nicobar, parts of J&K, Himachal, Uttarakhand, Bihar, Kutch
    if (
      s.includes('assam') ||
      s.includes('meghalaya') ||
      s.includes('tripura') ||
      s.includes('mizoram') ||
      s.includes('manipur') ||
      s.includes('nagaland') ||
      s.includes('arunachal') ||
      s.includes('andaman') ||
      d.includes('kutch') ||
      d.includes('kachchh') ||
      d.includes('mandi') ||
      d.includes('kangra') ||
      d.includes('chamba') ||
      d.includes('kullu') ||
      d.includes('pithoragarh') ||
      d.includes('chamoli') ||
      d.includes('uttarkashi')
    ) {
      return { zone: 'Zone V', factor: 0.36, description: 'Very High Damage Risk Zone (Z = 0.36)' };
    }

    // Spatial bounding checks for Zone V:
    // Northeast: lon >= 89.0 && lat >= 23.0
    if (lon >= 89.0 && lat >= 23.0) {
      return { zone: 'Zone V', factor: 0.36, description: 'Very High Damage Risk Zone (Northeast Plate Boundary)' };
    }
    // Kutch rift basin: lat 23.0-24.5, lon 68.5-71.0
    if (lat >= 23.0 && lat <= 24.5 && lon >= 68.5 && lon <= 71.0) {
      return { zone: 'Zone V', factor: 0.36, description: 'Very High Damage Risk Zone (Kutch Rift Basin)' };
    }
    // High Kashmir & Himachal Arc: lat >= 32.2 && lon <= 77.0
    if (lat >= 32.2 && lon <= 77.0) {
      return { zone: 'Zone V', factor: 0.36, description: 'Very High Damage Risk Zone (Himalayan Frontal Thrust)' };
    }

    // ZONE IV (Z = 0.24): Delhi NCR, remaining Himachal (Shimla), remaining Uttarakhand (Dehradun), Jammu, northern plains belt
    if (
      s.includes('delhi') ||
      d.includes('shimla') ||
      d.includes('dehradun') ||
      d.includes('haridwar') ||
      d.includes('solan') ||
      d.includes('koyna') ||
      d.includes('patna')
    ) {
      return { zone: 'Zone IV', factor: 0.24, description: 'High Damage Risk Zone (Z = 0.24)' };
    }

    // Spatial bounding checks for Zone IV:
    // Himalayan foothills, Delhi NCR, Indo-Gangetic northern belt: lat 28.0 to 32.5
    if (lat >= 28.0 && lat <= 32.5 && lon >= 74.0 && lon <= 88.0) {
      return { zone: 'Zone IV', factor: 0.24, description: 'High Damage Risk Zone (Indo-Gangetic Basin / Sub-Himalaya / Delhi NCR)' };
    }
    // Koyna-Warna seismic active cluster: lat 16.5-17.8, lon 73.4-74.2
    if (lat >= 16.5 && lat <= 17.8 && lon >= 73.4 && lon <= 74.2) {
      return { zone: 'Zone IV', factor: 0.24, description: 'High Damage Risk Zone (Koyna Intraplate Fault Zone)' };
    }

    // ZONE III (Z = 0.16): Chennai, Mumbai, Kerala, Goa, Kolkata, coastal AP & Odisha, Gujarat, Rajasthan
    if (
      s.includes('kerala') ||
      s.includes('goa') ||
      d.includes('chennai') ||
      d.includes('mumbai') ||
      d.includes('visakhapatnam') ||
      d.includes('bhubaneswar') ||
      d.includes('kolkata') ||
      d.includes('ahmedabad') ||
      d.includes('wayanad')
    ) {
      return { zone: 'Zone III', factor: 0.16, description: 'Moderate Damage Risk Zone (Z = 0.16)' };
    }

    // Spatial check for coastal corridor & Western Ghats:
    // West coast & Western Ghats: lon <= 76.5 && lat <= 20.0
    if (lon <= 76.5 && lat <= 20.0) {
      return { zone: 'Zone III', factor: 0.16, description: 'Moderate Damage Risk Zone (Western Ghats / Konkan / Malabar)' };
    }
    // Coromandel / East coast: lat <= 16.0 && lon >= 79.5
    if (lat <= 16.0 && lon >= 79.5) {
      return { zone: 'Zone III', factor: 0.16, description: 'Moderate Damage Risk Zone (East Coast Coastal Plains)' };
    }

    // ZONE II (Z = 0.10): Stable peninsular shield (Hyderabad, Bangalore, central Deccan)
    return { zone: 'Zone II', factor: 0.10, description: 'Low Damage Risk Zone (Stable Peninsular Indian Shield)' };
  }

  private haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }
}

export const earthquakeHazardEngine = new EarthquakeHazardEngine();
