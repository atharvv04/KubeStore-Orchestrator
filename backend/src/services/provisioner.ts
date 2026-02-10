import { prisma } from '../lib/prisma';
import { config } from '../lib/config';
import { logger } from '../lib/logger';
import { helmInstall, helmUninstall, helmStatus } from '../lib/helm';
import { deleteNamespace, waitForNamespaceDeletion, allPodsReady, getJobStatus } from '../lib/k8s';
import { getQueue } from './queue';
import { v4 as uuidv4 } from 'uuid';

function storeNamespace(storeId: string): string {
  return `store-${storeId.substring(0, 8)}`;
}

function chartPath(engine: string): string {
  switch (engine) {
    case 'woocommerce':
      return config.woocommerceChartPath;
    case 'medusa':
      return config.medusaChartPath;
    default:
      throw new Error(`Unknown engine: ${engine}`);
  }
}

export async function createStore(name: string, engine: string = 'woocommerce') {
  // Check max stores
  const activeCount = await prisma.store.count({
    where: { deletedAt: null, status: { not: 'deleting' } },
  });
  if (activeCount >= config.maxStores) {
    throw new Error(`Maximum store limit reached (${config.maxStores})`);
  }

  // Idempotency: check if store with same name exists
  const existing = await prisma.store.findFirst({
    where: { name, deletedAt: null },
  });
  if (existing) {
    if (existing.status === 'provisioning' || existing.status === 'ready') {
      return existing;
    }
    // If failed, allow re-creation by generating new id
  }

  const id = uuidv4();
  const namespace = storeNamespace(id);

  const store = await prisma.store.create({
    data: {
      id,
      name,
      engine,
      status: 'provisioning',
      namespace,
    },
  });

  // Audit log
  await prisma.auditLog.create({
    data: { storeId: id, action: 'create', detail: { name, engine } },
  });

  // Enqueue provisioning
  const queue = await getQueue();
  queue.add(() => provisionStore(id)).catch((err) => {
    logger.error(`Provisioning failed for store ${id}`, { error: err.message });
  });

  return store;
}

async function provisionStore(storeId: string): Promise<void> {
  const store = await prisma.store.findUnique({ where: { id: storeId } });
  if (!store || store.status !== 'provisioning') return;

  const chart = chartPath(store.engine);
  const ns = store.namespace;
  const releaseName = ns;

  try {
    logger.info(`Provisioning store ${storeId} (${store.engine}) in namespace ${ns}`);

    // Check if release already exists (restart recovery)
    const existingStatus = await helmStatus(releaseName, ns);
    if (existingStatus) {
      logger.info(`Release ${releaseName} already exists, checking status...`);
    }

    const helmValues: Record<string, string> = {
      'storeName': store.name,
      'storeId': storeId,
      'baseDomain': config.baseDomain,
      'ingressClass': config.ingressClass,
      'storageClass': config.storageClass,
    };

    await helmInstall({
      releaseName,
      chartPath: chart,
      namespace: ns,
      values: helmValues,
      createNamespace: true,
      timeout: `${config.provisionTimeoutSec}s`,
    });

    // Poll for readiness
    const ready = await waitForStoreReady(ns, config.provisionTimeoutSec * 1000);

    if (ready) {
      const storeUrl = `http://${ns}.${config.baseDomain}`;
      const adminUrl = `http://${ns}.${config.baseDomain}/wp-admin`;

      await prisma.store.update({
        where: { id: storeId },
        data: {
          status: 'ready',
          storeUrl,
          adminUrl,
          adminUser: 'admin',
        },
      });

      await prisma.auditLog.create({
        data: { storeId, action: 'status_change', detail: { from: 'provisioning', to: 'ready' } },
      });

      logger.info(`Store ${storeId} is READY at ${storeUrl}`);
    } else {
      throw new Error('Store did not become ready within timeout');
    }
  } catch (err: any) {
    logger.error(`Store ${storeId} provisioning failed: ${err.message}`);

    await prisma.store.update({
      where: { id: storeId },
      data: { status: 'failed', errorMessage: err.message },
    });

    await prisma.auditLog.create({
      data: { storeId, action: 'status_change', detail: { from: 'provisioning', to: 'failed', error: err.message } },
    });
  }
}

async function waitForStoreReady(namespace: string, timeoutMs: number): Promise<boolean> {
  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    const podsReady = await allPodsReady(namespace);
    const bootstrapJob = await getJobStatus(namespace, 'woo-bootstrap');

    const jobSucceeded = bootstrapJob?.status?.succeeded && bootstrapJob.status.succeeded > 0;
    const jobFailed = bootstrapJob?.status?.failed && bootstrapJob.status.failed > 0;

    if (podsReady && jobSucceeded) {
      return true;
    }

    if (jobFailed) {
      throw new Error('Bootstrap job failed');
    }

    await new Promise((r) => setTimeout(r, 5000));
  }

  return false;
}

export async function deleteStore(storeId: string): Promise<void> {
  const store = await prisma.store.findUnique({ where: { id: storeId } });
  if (!store) throw new Error('Store not found');
  if (store.deletedAt) throw new Error('Store already deleted');

  await prisma.store.update({
    where: { id: storeId },
    data: { status: 'deleting' },
  });

  await prisma.auditLog.create({
    data: { storeId, action: 'delete', detail: { name: store.name } },
  });

  const queue = await getQueue();
  queue.add(() => teardownStore(storeId)).catch((err) => {
    logger.error(`Teardown failed for store ${storeId}`, { error: err.message });
  });
}

async function teardownStore(storeId: string): Promise<void> {
  const store = await prisma.store.findUnique({ where: { id: storeId } });
  if (!store) return;

  const ns = store.namespace;
  const releaseName = ns;

  try {
    logger.info(`Tearing down store ${storeId} (namespace ${ns})`);

    await helmUninstall(releaseName, ns);
    await deleteNamespace(ns);
    await waitForNamespaceDeletion(ns);

    await prisma.store.update({
      where: { id: storeId },
      data: { status: 'deleting', deletedAt: new Date() },
    });

    await prisma.auditLog.create({
      data: { storeId, action: 'status_change', detail: { from: 'deleting', to: 'deleted' } },
    });

    logger.info(`Store ${storeId} fully deleted`);
  } catch (err: any) {
    logger.error(`Teardown error for store ${storeId}: ${err.message}`);
    await prisma.store.update({
      where: { id: storeId },
      data: { errorMessage: `Teardown error: ${err.message}` },
    });
  }
}

export async function retryStore(storeId: string) {
  const store = await prisma.store.findUnique({ where: { id: storeId } });
  if (!store) throw new Error('Store not found');
  if (store.status !== 'failed') throw new Error('Only failed stores can be retried');

  await prisma.store.update({
    where: { id: storeId },
    data: { status: 'provisioning', errorMessage: null },
  });

  await prisma.auditLog.create({
    data: { storeId, action: 'retry', detail: {} },
  });

  const queue = await getQueue();
  queue.add(() => provisionStore(storeId)).catch((err) => {
    logger.error(`Retry provisioning failed for store ${storeId}`, { error: err.message });
  });

  return prisma.store.findUnique({ where: { id: storeId } });
}
