import { Router } from 'express';
import { config } from '@/config/index.js';

export function buildConfigRouter(): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json({ data: { terminalEnabled: config.terminalEnabled } });
  });

  return router;
}
