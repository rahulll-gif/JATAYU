import { fetchJson } from './api';
import {
  HazardType,
  MultiHazardSummaryResponse,
  SingleHazardAssessment,
} from '../types/multi-hazard.types';

export async function getMultiHazardSummary(
  lat: number,
  lon: number,
  name?: string,
  options?: { isSimulated?: boolean; scenarioId?: string }
): Promise<MultiHazardSummaryResponse> {
  const params = new URLSearchParams({
    lat: lat.toString(),
    lon: lon.toString(),
  });

  if (name) params.append('name', name);
  if (options?.isSimulated) params.append('isSimulated', 'true');
  if (options?.scenarioId) params.append('scenarioId', options.scenarioId);

  return fetchJson<MultiHazardSummaryResponse>(`/hazards/summary?${params.toString()}`);
}

export async function getSingleHazard(
  hazardType: HazardType,
  lat: number,
  lon: number,
  name?: string,
  options?: { isSimulated?: boolean; scenarioId?: string }
): Promise<SingleHazardAssessment> {
  const params = new URLSearchParams({
    lat: lat.toString(),
    lon: lon.toString(),
  });

  if (name) params.append('name', name);
  if (options?.isSimulated) params.append('isSimulated', 'true');
  if (options?.scenarioId) params.append('scenarioId', options.scenarioId);

  return fetchJson<SingleHazardAssessment>(
    `/hazards/single/${hazardType.toLowerCase()}?${params.toString()}`
  );
}
