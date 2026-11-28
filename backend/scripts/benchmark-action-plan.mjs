/**
 * JATAYU Action Plan Performance Benchmark & Stage Profiler
 * Measures cold-cache vs warm-cache latency, median, and P95 across repeated runs.
 */

import { performance } from 'node:perf_hooks';
import { actionPlanService } from '../dist/services/action-plan.service.js';
import { WeatherService } from '../dist/services/weather.service.js';
import { AlertService } from '../dist/services/alert.service.js';
import { RiskService } from '../dist/services/risk.service.js';
import { routeService } from '../dist/services/route.service.js';

const weatherService = new WeatherService();
const alertService = new AlertService();
const riskService = new RiskService();

async function profileStages() {
  console.log('--- 1. PROFILING INDIVIDUAL STAGES (Hyderabad Coordinates: 17.385, 78.4867) ---');
  
  // A. Geocoding / Reverse geocode
  const t0 = performance.now();
  await routeService.reverseGeocode(17.385, 78.4867);
  const geocodingMs = performance.now() - t0;
  console.log(`- Geocoding / Location Resolution: ${geocodingMs.toFixed(1)} ms`);

  // B. Weather Retrieval
  const t1 = performance.now();
  try {
    await weatherService.getCurrentWeather(17.385, 78.4867, 'Hyderabad');
  } catch {}
  const weatherMs = performance.now() - t1;
  console.log(`- Weather Retrieval (Open-Meteo): ${weatherMs.toFixed(1)} ms`);

  // C. Official Warnings
  const t2 = performance.now();
  try {
    await alertService.getAlerts(17.385, 78.4867, 'Hyderabad');
  } catch {}
  const alertMs = performance.now() - t2;
  console.log(`- Official Warnings Retrieval (IMD RSS): ${alertMs.toFixed(1)} ms`);

  // D. Risk Calculation
  const t3 = performance.now();
  try {
    await riskService.assessRisk(17.385, 78.4867, 'Hyderabad');
  } catch {}
  const riskMs = performance.now() - t3;
  console.log(`- Risk Calculation (Decision Support Engine): ${riskMs.toFixed(1)} ms`);

  // E. Facility Lookup
  const t4 = performance.now();
  try {
    await routeService.discoverNearbyFacilities(17.385, 78.4867, 15000, 'ALL');
  } catch {}
  const facilityMs = performance.now() - t4;
  console.log(`- Emergency Facility Lookup: ${facilityMs.toFixed(1)} ms`);

  // F. Route Evaluation
  const t5 = performance.now();
  try {
    await routeService.planSafeRoute({
      origin: { latitude: 17.385, longitude: 78.4867 },
      destination: { latitude: 17.4247, longitude: 78.5044 },
      travelMode: 'driving',
    });
  } catch {}
  const routeMs = performance.now() - t5;
  console.log(`- Route Evaluation (Safe Corridor Planning): ${routeMs.toFixed(1)} ms`);

  const sequentialTheoreticalMs = geocodingMs + weatherMs + alertMs + riskMs + facilityMs + routeMs;
  console.log(`Theoretical Unoptimized Sequential Latency: ${sequentialTheoreticalMs.toFixed(1)} ms\n`);
}

async function benchmarkRuns() {
  console.log('--- 2. BENCHMARKING ACTION PLAN GENERATION (N=20) ---');
  actionPlanService.clearCache();

  const latencies = [];
  const req = {
    latitude: 17.385,
    longitude: 78.4867,
    district: 'Hyderabad',
    state: 'Telangana',
    preferredLanguage: 'en',
  };

  // Run 1: Cold Cache
  const tStartCold = performance.now();
  const planCold = await actionPlanService.generateActionPlan(req);
  const coldDuration = performance.now() - tStartCold;
  latencies.push(coldDuration);
  console.log(`Run 1 (COLD CACHE, PARALLEL FETCH): ${coldDuration.toFixed(2)} ms (Plan ID: ${planCold.planId})`);

  // Runs 2..20: Warm Cache
  for (let i = 2; i <= 20; i++) {
    const t0 = performance.now();
    await actionPlanService.generateActionPlan(req);
    const duration = performance.now() - t0;
    latencies.push(duration);
  }

  const warmLatencies = latencies.slice(1);
  warmLatencies.sort((a, b) => a - b);

  const warmMedian = warmLatencies[Math.floor(warmLatencies.length / 2)];
  const p95Idx = Math.floor(warmLatencies.length * 0.95);
  const warmP95 = warmLatencies[p95Idx];
  const warmMin = warmLatencies[0];
  const warmMax = warmLatencies[warmLatencies.length - 1];

  console.log('\n--- 3. PERFORMANCE SUMMARY (N=20 Runs) ---');
  console.log(`- Cold Cache Initial Latency: ${coldDuration.toFixed(2)} ms`);
  console.log(`- Warm Cache Median Latency:  ${warmMedian.toFixed(2)} ms`);
  console.log(`- Warm Cache P95 Latency:     ${warmP95.toFixed(2)} ms`);
  console.log(`- Warm Cache Min / Max:       ${warmMin.toFixed(2)} ms / ${warmMax.toFixed(2)} ms`);
  console.log(`- Test Environment:           Node.js ${process.version} on Windows (x64)`);
}

async function main() {
  await profileStages();
  await benchmarkRuns();
}

main().catch(console.error);
