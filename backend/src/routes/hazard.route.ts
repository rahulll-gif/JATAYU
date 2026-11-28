import { Router, Request, Response } from 'express';
import { multiHazardService } from '../services/hazards/multi-hazard.service.js';
import { HazardType } from '../types/multi-hazard.types.js';

export function createHazardRouter(): Router {
  const router = Router();

  // GET /api/hazards/summary — Multi-Hazard Assessment & Compound Matrix
  router.get('/summary', async (req: Request, res: Response) => {
    try {
      const lat = parseFloat(req.query.lat as string) || 17.385;
      const lon = parseFloat(req.query.lon as string) || 78.4867;
      const name = (req.query.name as string) || 'Hyderabad Metropolitan Region';
      const scenarioId = req.query.scenarioId as string | undefined;
      const isSimulated = req.query.isSimulated === 'true' || Boolean(scenarioId);

      const summary = await multiHazardService.evaluateAllHazards(lat, lon, name, {
        isSimulated,
        scenarioId,
      });

      res.status(200).json(summary);
    } catch (err: any) {
      res.status(500).json({
        error: err.message || 'Failed to evaluate multi-hazard matrix',
        code: 'MULTI_HAZARD_EVAL_ERROR',
      });
    }
  });

  // GET /api/hazards/single/:hazardType — Targeted Single Hazard Assessment
  router.get('/single/:hazardType', async (req: Request, res: Response) => {
    try {
      const hazardType = req.params.hazardType.toUpperCase() as HazardType;
      const lat = parseFloat(req.query.lat as string) || 17.385;
      const lon = parseFloat(req.query.lon as string) || 78.4867;
      const name = (req.query.name as string) || 'Target Location';
      const scenarioId = req.query.scenarioId as string | undefined;
      const isSimulated = req.query.isSimulated === 'true' || Boolean(scenarioId);

      const assessment = await multiHazardService.evaluateSingleHazard(hazardType, lat, lon, name, {
        isSimulated,
        scenarioId,
      });

      res.status(200).json(assessment);
    } catch (err: any) {
      res.status(500).json({
        error: err.message || 'Failed to evaluate single hazard assessment',
        code: 'SINGLE_HAZARD_EVAL_ERROR',
      });
    }
  });

  return router;
}

export const hazardRouter = createHazardRouter();
