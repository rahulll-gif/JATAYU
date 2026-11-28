/**
 * JATAYU Spatial Terrain & Digital Elevation Service
 * Computes empirical ground elevation and neighborhood slope gradients
 * from Copernicus 90m Digital Elevation Model (DEM) data without hardcoding.
 */

export interface TerrainProfile {
  latitude: number;
  longitude: number;
  centerElevationMslMeters: number | null;
  localReliefMeters: number | null;
  /** @deprecated Use localSlopeDegrees */
  neighborhoodSlopeDegrees: number | null;
  /** Alias for neighborhoodSlopeDegrees — Copernicus DEM 9-point spatial slope gradient */
  localSlopeDegrees: number | null;
  status: 'MEASURED' | 'INSUFFICIENT_DATA';
  resolutionMeters: number;
  methodology: string;
  provenance: string;
  dataFreshness: string;
  missingInputs: string[];
}

export class TerrainService {
  private cache = new Map<string, { profile: TerrainProfile; timestamp: number }>();
  private readonly CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24-hour spatial cache

  private getGridKey(lat: number, lon: number): string {
    // 3 decimal places ~ 110 meters spatial binning
    return `${lat.toFixed(3)}_${lon.toFixed(3)}`;
  }

  public async getTerrainProfile(lat: number, lon: number): Promise<TerrainProfile> {
    const key = this.getGridKey(lat, lon);
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL_MS) {
      return cached.profile;
    }

    // 9-point spatial cross spanning 1 km local neighborhood (offsets ~350m / 0.0035 deg)
    const d = 0.0035;
    const offsets = [-d, 0, d];
    const points: Array<{ lat: number; lon: number }> = [];

    for (const dy of offsets) {
      for (const dx of offsets) {
        points.push({
          lat: Number((lat + dy).toFixed(4)),
          lon: Number((lon + dx).toFixed(4)),
        });
      }
    }

    const lats = points.map((p) => p.lat).join(',');
    const lons = points.map((p) => p.lon).join(',');

    try {
      const url = `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lons}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) });

      if (!res.ok) {
        return this.createInsufficientDataProfile(lat, lon, `Upstream DEM error HTTP ${res.status}`);
      }

      const data: any = await res.json();
      if (!data || !Array.isArray(data.elevation) || data.elevation.length < 9) {
        return this.createInsufficientDataProfile(lat, lon, 'Malformed DEM elevation array');
      }

      const elevs: number[] = data.elevation.map((e: any) => (typeof e === 'number' && Number.isFinite(e) ? e : 0));
      const centerElev = elevs[4]; // Center index (0,0)
      const minElev = Math.min(...elevs);
      const maxElev = Math.max(...elevs);
      const reliefMeters = Number((maxElev - minElev).toFixed(1));

      // Calculate localized slope across the 1 km spatial neighborhood
      // Approx 1000m span between opposite sample points
      const slopeRad = Math.atan(reliefMeters / 1000.0);
      const slopeDegrees = Number(((slopeRad * 180.0) / Math.PI).toFixed(1));

      const profile: TerrainProfile = {
        latitude: lat,
        longitude: lon,
        centerElevationMslMeters: centerElev,
        localReliefMeters: reliefMeters,
        neighborhoodSlopeDegrees: slopeDegrees,
        localSlopeDegrees: slopeDegrees,
        status: 'MEASURED',
        resolutionMeters: 90,
        methodology: 'Copernicus 90m DEM 9-Point Spatial Neighborhood Slope Gradient',
        provenance: 'European Space Agency (ESA) Copernicus DEM via Open-Meteo',
        dataFreshness: new Date().toISOString(),
        missingInputs: [],
      };

      this.cache.set(key, { profile, timestamp: Date.now() });
      return profile;
    } catch (err: any) {
      return this.createInsufficientDataProfile(lat, lon, err.message || 'Network timeout');
    }
  }

  private createInsufficientDataProfile(lat: number, lon: number, reason: string): TerrainProfile {
    return {
      latitude: lat,
      longitude: lon,
      centerElevationMslMeters: null,
      localReliefMeters: null,
      neighborhoodSlopeDegrees: null,
      localSlopeDegrees: null,
      status: 'INSUFFICIENT_DATA',
      resolutionMeters: 90,
      methodology: 'Copernicus 90m DEM Spatial Slope Gradient',
      provenance: 'European Space Agency (ESA) Copernicus DEM via Open-Meteo',
      dataFreshness: 'UNAVAILABLE',
      missingInputs: [`Digital Elevation Model (DEM) data unavailable (${reason})`],
    };
  }
}

export const terrainService = new TerrainService();
