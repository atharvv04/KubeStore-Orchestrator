import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './lib/config';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import healthRouter from './routes/health';
import storesRouter from './routes/stores';
import { apiLimiter, mutationLimiter } from './middleware/rateLimiter';
import { errorHandler } from './middleware/errorHandler';
import { startReconciler } from './services/reconciler';

const app = express();

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(apiLimiter);

// Routes
app.use('/api', healthRouter);
app.use('/api', storesRouter);

// Apply stricter rate limiting to mutations
app.use('/api/stores', mutationLimiter);

// Error handler
app.use(errorHandler);

// Start server
async function main() {
  try {
    await prisma.$connect();
    logger.info('Connected to database');

    app.listen(config.port, () => {
      logger.info(`Orchestrator API listening on port ${config.port}`);
      logger.info(`Base domain: ${config.baseDomain}`);
      logger.info(`Max stores: ${config.maxStores}`);
    });

    // Start reconciliation loop
    await startReconciler();
  } catch (err) {
    logger.error('Failed to start', { error: err });
    process.exit(1);
  }
}

main();
