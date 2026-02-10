import * as k8s from '@kubernetes/client-node';
import { logger } from './logger';

const kc = new k8s.KubeConfig();
kc.loadFromDefault();

export const coreApi = kc.makeApiClient(k8s.CoreV1Api);
export const batchApi = kc.makeApiClient(k8s.BatchV1Api);

export async function deleteNamespace(namespace: string): Promise<void> {
  try {
    await coreApi.deleteNamespace({ name: namespace });
    logger.info(`Namespace ${namespace} deletion initiated`);
  } catch (err: any) {
    if (err.statusCode === 404 || err?.response?.statusCode === 404) {
      logger.info(`Namespace ${namespace} already gone`);
      return;
    }
    throw err;
  }
}

export async function namespaceExists(namespace: string): Promise<boolean> {
  try {
    await coreApi.readNamespace({ name: namespace });
    return true;
  } catch {
    return false;
  }
}

export async function waitForNamespaceDeletion(namespace: string, timeoutMs: number = 120_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (!(await namespaceExists(namespace))) {
      logger.info(`Namespace ${namespace} deleted`);
      return;
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error(`Timeout waiting for namespace ${namespace} deletion`);
}

export async function getPodsInNamespace(namespace: string): Promise<k8s.V1Pod[]> {
  try {
    const res = await coreApi.listNamespacedPod({ namespace });
    return res.items;
  } catch {
    return [];
  }
}

export async function getJobStatus(namespace: string, jobName: string): Promise<k8s.V1Job | null> {
  try {
    const job = await batchApi.readNamespacedJob({ name: jobName, namespace });
    return job;
  } catch {
    return null;
  }
}

export async function allPodsReady(namespace: string): Promise<boolean> {
  const pods = await getPodsInNamespace(namespace);
  if (pods.length === 0) return false;

  return pods
    .filter((p) => !p.metadata?.labels?.['job-name']) // exclude Job pods
    .every((pod) => {
      const conditions = pod.status?.conditions || [];
      return conditions.some((c) => c.type === 'Ready' && c.status === 'True');
    });
}
