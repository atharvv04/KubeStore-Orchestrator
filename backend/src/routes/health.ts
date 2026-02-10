import { Router, Request, Response } from 'express';

const router = Router();

router.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'urumi-orchestrator',
    timestamp: new Date().toISOString(),
  });
});

export default router;
