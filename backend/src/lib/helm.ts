import { execFile } from 'child_process';
import { promisify } from 'util';
import { logger } from './logger';

const execFileAsync = promisify(execFile);

export interface HelmInstallOptions {
  releaseName: string;
  chartPath: string;
  namespace: string;
  values: Record<string, string>;
  timeout?: string;
  createNamespace?: boolean;
}

function flattenValues(values: Record<string, string>): string[] {
  const args: string[] = [];
  for (const [key, val] of Object.entries(values)) {
    args.push('--set', `${key}=${val}`);
  }
  return args;
}

export async function helmInstall(opts: HelmInstallOptions): Promise<string> {
  const args = [
    'upgrade', '--install',
    opts.releaseName,
    opts.chartPath,
    '--namespace', opts.namespace,
    '--timeout', opts.timeout || '8m',
    '--wait',
  ];

  if (opts.createNamespace) {
    args.push('--create-namespace');
  }

  args.push(...flattenValues(opts.values));

  logger.info(`helm ${args.join(' ')}`);

  try {
    const { stdout, stderr } = await execFileAsync('helm', args, {
      timeout: 600_000, // 10 minutes hard limit
    });
    if (stderr) logger.warn(`helm stderr: ${stderr}`);
    return stdout;
  } catch (err: any) {
    logger.error(`helm install failed: ${err.message}`);
    throw new Error(`Helm install failed: ${err.stderr || err.message}`);
  }
}

export async function helmUninstall(releaseName: string, namespace: string): Promise<string> {
  const args = ['uninstall', releaseName, '--namespace', namespace, '--wait'];
  logger.info(`helm ${args.join(' ')}`);

  try {
    const { stdout, stderr } = await execFileAsync('helm', args, {
      timeout: 120_000,
    });
    if (stderr) logger.warn(`helm stderr: ${stderr}`);
    return stdout;
  } catch (err: any) {
    // If release not found, that's fine (idempotent)
    if (err.stderr?.includes('not found')) {
      logger.info(`Release ${releaseName} already removed`);
      return 'already removed';
    }
    logger.error(`helm uninstall failed: ${err.message}`);
    throw new Error(`Helm uninstall failed: ${err.stderr || err.message}`);
  }
}

export async function helmStatus(releaseName: string, namespace: string): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync('helm', [
      'status', releaseName,
      '--namespace', namespace,
      '-o', 'json',
    ], { timeout: 15_000 });
    return stdout;
  } catch {
    return null;
  }
}

export async function helmList(namespace?: string): Promise<string> {
  const args = ['list', '-o', 'json'];
  if (namespace) {
    args.push('--namespace', namespace);
  } else {
    args.push('--all-namespaces');
  }
  const { stdout } = await execFileAsync('helm', args, { timeout: 15_000 });
  return stdout;
}
