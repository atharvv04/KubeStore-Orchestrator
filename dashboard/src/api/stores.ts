const API_BASE = '/api';

export interface Store {
  id: string;
  name: string;
  engine: string;
  status: 'provisioning' | 'ready' | 'failed' | 'deleting';
  namespace: string;
  storeUrl: string | null;
  adminUrl: string | null;
  adminUser: string | null;
  adminPass: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: number;
  storeId: string | null;
  action: string;
  detail: Record<string, unknown> | null;
  createdAt: string;
}

export async function fetchStores(): Promise<Store[]> {
  const res = await fetch(`${API_BASE}/stores`);
  if (!res.ok) throw new Error('Failed to fetch stores');
  return res.json();
}

export async function fetchStore(id: string): Promise<Store> {
  const res = await fetch(`${API_BASE}/stores/${id}`);
  if (!res.ok) throw new Error('Failed to fetch store');
  return res.json();
}

export async function createStore(name: string, engine: string): Promise<Store> {
  const res = await fetch(`${API_BASE}/stores`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, engine }),
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || 'Failed to create store');
  }
  return res.json();
}

export async function deleteStore(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/stores/${id}`, { method: 'DELETE' });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || 'Failed to delete store');
  }
}

export async function retryStore(id: string): Promise<Store> {
  const res = await fetch(`${API_BASE}/stores/${id}/retry`, { method: 'POST' });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || 'Failed to retry store');
  }
  return res.json();
}

export async function fetchAuditLog(): Promise<AuditLogEntry[]> {
  const res = await fetch(`${API_BASE}/audit-log`);
  if (!res.ok) throw new Error('Failed to fetch audit log');
  return res.json();
}
