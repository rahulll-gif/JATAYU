/**
 * JATAYU Disaster Intelligence & Action Plan Route
 * Implements POST /api/disaster/action-plan and source registry queries.
 */

import { Router, Request, Response } from 'express';
import { actionPlanService } from '../services/action-plan.service.js';
import { sourceRegistryService } from '../services/source-registry.service.js';
import { simulationService } from '../services/simulation.service.js';
import { ActionPlanLocationRequest } from '../types/action-plan.types.js';

export const disasterRouter = Router();

// POST /api/disaster/action-plan - Generate personalized disaster action plan
disasterRouter.post('/action-plan', async (req: Request, res: Response) => {
  try {
    const body: ActionPlanLocationRequest = req.body || {};

    if (
      body.latitude !== undefined &&
      (typeof body.latitude !== 'number' || isNaN(body.latitude) || body.latitude < -90 || body.latitude > 90)
    ) {
      res.status(400).json({
        error: 'Latitude must be a valid number between -90 and 90.',
        code: 'INVALID_COORDINATES',
      });
      return;
    }

    if (
      body.longitude !== undefined &&
      (typeof body.longitude !== 'number' || isNaN(body.longitude) || body.longitude < -180 || body.longitude > 180)
    ) {
      res.status(400).json({
        error: 'Longitude must be a valid number between -180 and 180.',
        code: 'INVALID_COORDINATES',
      });
      return;
    }

    const plan = await actionPlanService.generateActionPlan(body);
    res.status(200).json(plan);
  } catch (err: any) {
    res.status(500).json({
      error: err.message || 'Failed to generate disaster action plan.',
      code: 'ACTION_PLAN_GENERATION_FAILED',
    });
  }
});

// GET /api/disaster/sources - Query authoritative source registry and validation status
disasterRouter.get('/sources', (_req: Request, res: Response) => {
  try {
    const status = sourceRegistryService.getRegistryStatus();
    res.status(200).json(status);
  } catch (err: any) {
    res.status(500).json({
      error: err.message || 'Failed to query source registry.',
      code: 'SOURCE_REGISTRY_ERROR',
    });
  }
});

// GET /api/disaster/validate-datasets - Audit and validate emergency datasets without modifying original files
disasterRouter.get('/validate-datasets', (_req: Request, res: Response) => {
  try {
    const report = sourceRegistryService.validateFacilitiesDataset();
    res.status(200).json(report);
  } catch (err: any) {
    res.status(500).json({
      error: err.message || 'Failed to audit datasets.',
      code: 'DATASET_AUDIT_ERROR',
    });
  }
});

// GET /api/disaster/simulation-scenarios - Retrieve available simulation scenarios
disasterRouter.get('/simulation-scenarios', (_req: Request, res: Response) => {
  try {
    const scenarios = simulationService.getAvailableScenarios();
    res.status(200).json({
      scenarios,
      count: scenarios.length,
      primaryScenarioId: 'hyderabad_musi_flood',
    });
  } catch (err: any) {
    res.status(500).json({
      error: err.message || 'Failed to list simulation scenarios.',
      code: 'SIMULATION_SCENARIOS_ERROR',
    });
  }
});

// POST /api/disaster/simulate - Execute an end-to-end disaster simulation run
disasterRouter.post('/simulate', async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const result = await simulationService.executeSimulation({
      scenarioId: body.scenarioId || 'hyderabad_musi_flood',
      customSeverity: body.severity,
      customPrecipitationMmH: body.precipitationMmH ? parseFloat(body.precipitationMmH) : undefined,
      preferredLanguage: body.language || 'en',
      selectedChannels: body.channels,
      operatorUsername: (req as any).user?.username || 'evaluator_researcher',
    });
    res.status(200).json(result);
  } catch (err: any) {
    res.status(500).json({
      error: err.message || 'Failed to execute disaster simulation.',
      code: 'SIMULATION_EXECUTION_ERROR',
    });
  }
});

// GET /api/disaster/simulation-history - Retrieve recent simulation execution summaries
disasterRouter.get('/simulation-history', (_req: Request, res: Response) => {
  try {
    const history = simulationService.getRunHistory();
    res.status(200).json({
      history,
      count: history.length,
    });
  } catch (err: any) {
    res.status(500).json({
      error: err.message || 'Failed to get simulation history.',
      code: 'SIMULATION_HISTORY_ERROR',
    });
  }
});
