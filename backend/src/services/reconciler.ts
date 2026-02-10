import { prisma } from '../lib/prisma';
import { config } from '../lib/config';
import { logger } from '../lib/logger';
import { helmStatus } from '../lib/helm';
import { namespaceExists } from '../lib/k8s';
import { getQueue } from './queue';

/**
 * Reconciliation loop: runs on startup and periodically.
 * Handles stores stuck in provisioning/deleting after an orchestrator restart.
 */
export async function startReconciler(): Promise<void> {
  logger.info('Starting reconciliation loop');
  await reconcile();

  setInterval(async () => {
    try {
      await reconcile();
    } catch (err: any) {
      logger.error(`Reconciliation error: ${err.message}`);
    }
  }, config.reconcileIntervalSec * 1000);
}

async function reconcile(): Promise<void> {
  // Find stores stuck in provisioning
  const provisioningStores = await prisma.store.findMany({
    where: { status: 'provisioning', deletedAt: null },
  });

  for (const store of provisioningStores) {
    logger.info(`Reconciling provisioning store: ${store.id} (${store.namespace})`);

    const releaseStatus = await helmStatus(store.namespace, store.namespace);
    if (releaseStatus) {
      // Release exists — check if it's deployed
      try {
        const parsed = JSON.parse(releaseStatus);
        if (parsed.info?.status === 'deployed') {
          logger.info(`Store ${store.id} has a deployed release, marking as ready`);
          await prisma.store.update({
            where: { id: store.id },
            data: {
              status: 'ready',
              storeUrl: `http://${store.namespace}.${config.baseDomain}`,
              adminUrl: `http://${store.namespace}.${config.baseDomain}/wp-admin`,
            },
          });
        }
      } catch {
        // JSON parse error, leave as-is
      }
    } else {
      // Check creation age — if stuck for longer than timeout, mark failed
      const ageMs = Date.now() - store.createdAt.getTime();
      if (ageMs > config.provisionTimeoutSec * 1000 * 2) {
        logger.warn(`Store ${store.id} stuck in provisioning for ${Math.round(ageMs / 1000)}s, marking failed`);
        await prisma.store.update({
          where: { id: store.id },
          data: { status: 'failed', errorMessage: 'Provisioning timed out (reconciler)' },
        });
      }
    }
  }

  // Find stores stuck in deleting
  const deletingStores = await prisma.store.findMany({
    where: { status: 'deleting', deletedAt: null },
  });

  for (const store of deletingStores) {
    logger.info(`Reconciling deleting store: ${store.id} (${store.namespace})`);

    const nsExists = await namespaceExists(store.namespace);
    if (!nsExists) {
      logger.info(`Store ${store.id} namespace gone, marking as deleted`);
      await prisma.store.update({
        where: { id: store.id },
        data: { deletedAt: new Date() },
      });
    }
  }
}
