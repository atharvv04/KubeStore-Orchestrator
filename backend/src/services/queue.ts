import PQueue from 'p-queue';
import { config } from '../lib/config';
import { logger } from '../lib/logger';

// p-queue v8 is ESM-only, so we use a dynamic import wrapper
let queue: PQueue | null = null;

export async function getQueue(): Promise<PQueue> {
  if (!queue) {
    const { default: PQ } = await import('p-queue');
    queue = new PQ({ concurrency: config.provisionConcurrency });
    queue.on('error', (err) => {
      logger.error('Queue task error', { error: err.message });
    });
    logger.info(`Provisioning queue initialized (concurrency=${config.provisionConcurrency})`);
  }
  return queue;
}
