# System Design & Tradeoffs

## Architecture Choice

### Orchestrator Pattern (not CRD/Operator)

We chose a **centralized orchestrator** (Node.js API that shells out to `helm`) over a Kubernetes Operator with CRDs for several reasons:

1. **Simplicity** — No need to write a custom controller, define CRDs, or manage controller reconciliation loops. Helm is a well-understood tool.
2. **Time-to-demo** — An API + Helm approach can be built and demonstrated quickly while still being Kubernetes-native.
3. **State management** — Platform PostgreSQL provides durable state for store metadata, audit logs, and error tracking. Kubernetes itself is not designed to be a general-purpose database.
4. **Tradeoff** — This approach is less "Kubernetes-native" than a CRD-based operator. For a production multi-tenant SaaS, we would migrate to an Operator pattern using `kubebuilder` or `operator-sdk` for better reconciliation, status reporting, and integration with the Kubernetes API.

### Namespace-per-Store Isolation

Each store runs in its own Kubernetes namespace (`store-{uuid-prefix}`):

- **Resource isolation** via `ResourceQuota` and `LimitRange`
- **Network isolation** via `NetworkPolicy` (deny-by-default)
- **Secret isolation** — each store's DB and admin credentials are scoped to its namespace
- **Clean teardown** — deleting the namespace removes all resources
- **Blast radius** — a compromised or misbehaving store cannot affect others

### Helm-per-Store

Each store is a separate Helm release. This gives us:

- **Independent lifecycle** — install, upgrade, rollback per store
- **Values-driven configuration** — same chart, different values
- **Atomic operations** — `--atomic` flag rolls back on failure
- **Version pinning** — each store can run a different chart version during upgrades

---

## Idempotency / Failure Handling / Cleanup

### Store Creation Idempotency

1. **Name-based deduplication** — `POST /api/stores` checks if a store with the same name already exists and is not deleted. Returns the existing record.
2. **Helm upgrade --install** — If a Helm release already exists (e.g., orchestrator restarted mid-provision), `helm upgrade --install` is idempotent.
3. **Database transaction** — Store record is created in the DB before Helm install starts. If the process crashes, the reconciliation loop picks it up.

### Failure Handling

1. **Helm `--atomic`** — If Helm install fails (pods don't become ready), Helm automatically rolls back and deletes the release.
2. **Provisioning timeout** — Stores stuck in `provisioning` for longer than the configured timeout (default 5 minutes) are marked `failed`.
3. **Bootstrap Job `backoffLimit: 3`** — The WooCommerce setup job retries up to 3 times before being marked failed.
4. **Reconciliation loop** — Runs every 60 seconds. Catches stores stuck in `provisioning` or `deleting` and either resumes or marks them appropriately.

### Cleanup Guarantees

1. Delete flow: `status=deleting` -> `helm uninstall` -> `kubectl delete namespace` -> `deletedAt=now()`
2. If `helm uninstall` fails (release not found), it's treated as already cleaned.
3. If namespace deletion takes time (finalizers), the reconciler polls and updates when done.
4. PVCs within the namespace are deleted along with the namespace (no `reclaimPolicy: Retain` for store PVCs).

---

## What Changes for Production

### DNS & Ingress

| Aspect | Local | Production |
|--------|-------|------------|
| Domain | `*.urumi.local` via `/etc/hosts` | `*.urumi.example.com` via wildcard DNS A record |
| Ingress class | `nginx` (Kind) | `traefik` (k3s built-in) |
| TLS | None | cert-manager + Let's Encrypt |
| Store URLs | `http://store-xxx.urumi.local` | `https://store-xxx.urumi.example.com` |

### Storage Class

| Local | Production |
|-------|------------|
| `standard` (Kind default) | `local-path` (k3s default) |

For a proper production setup, we would use a cloud-backed StorageClass (e.g., `gp3` on AWS EKS, or `pd-ssd` on GKE).

### Secrets Strategy

- **Local**: Helm generates random secrets on first install using `randAlphaNum` + `lookup` to avoid regeneration.
- **Production**: Same approach, but secrets could also be managed via:
  - External Secrets Operator (ESO) pulling from AWS Secrets Manager or Vault
  - Sealed Secrets for GitOps
  - The current approach (Helm-generated) is acceptable for a single-VPS deployment.

### Image Registry

- **Local**: Images built locally, loaded into Kind with `kind load docker-image`
- **Production**: Images pushed to a container registry (GHCR, Docker Hub, ECR) and pulled by k3s

### Scaling Considerations

- **Orchestrator**: Can be scaled horizontally (multiple replicas) with a shared PostgreSQL database. The `p-queue` concurrency limit is per-process; for multi-replica, we would use a distributed queue (Redis/BullMQ).
- **Dashboard**: Stateless, horizontally scalable.
- **PostgreSQL**: Single instance for the platform DB. For production, use a managed database (RDS, Cloud SQL) or a HA PostgreSQL operator (CloudNativePG).
- **Per-store**: Each store is independently scalable. WordPress replicas can be increased with a shared filesystem (NFS/EFS) or by using a CDN.

---

## Security Posture

### RBAC

- Orchestrator runs with a dedicated ServiceAccount (`urumi-orchestrator`) bound to a ClusterRole.
- The ClusterRole grants permissions to manage namespaces and resources in `store-*` namespaces.
- Dashboard and store pods use the default ServiceAccount with no extra permissions.

### Secrets

- No secrets hardcoded in source code.
- All secrets generated at Helm install time and stored as Kubernetes Secrets.
- The `lookup` function prevents secret regeneration on `helm upgrade`.

### Network Isolation

- Each store namespace has deny-by-default NetworkPolicies.
- Allowed traffic: ingress from NGINX controller, intra-namespace (WordPress <-> MariaDB), DNS egress.

### Container Hardening

- Bitnami images run as non-root by default.
- The orchestrator image creates a non-root user (though it runs as root for `helm`/`kubectl` access to ServiceAccount tokens — this is a known tradeoff).

---

## Abuse Prevention

1. **Max stores limit** — Configurable via `MAX_STORES` env var (default 20). Rejects creation beyond the limit.
2. **Provisioning timeout** — 5-minute timeout per store. Failed stores must be explicitly retried.
3. **Rate limiting** — Express rate limiter on all API endpoints (30 req/min general, 10 req/min for mutations).
4. **ResourceQuota per namespace** — CPU, memory, PVC, and pod limits per store namespace.
5. **Audit log** — Every create, delete, retry, and status change is logged with timestamps.

---

## Upgrade / Rollback Story

### Store Upgrades

```bash
# Upgrade a single store's chart version
helm upgrade store-abc12345 ./charts/store-woocommerce \
  -n store-abc12345 \
  --set wordpress.image=bitnami/wordpress:6.8 \
  --reuse-values

# Rollback if something goes wrong
helm rollback store-abc12345 -n store-abc12345
```

### Platform Upgrades

```bash
# Upgrade platform components
helm upgrade urumi-platform ./charts/platform \
  -n urumi-platform \
  -f charts/platform/values-prod.yaml \
  --wait

# Rollback
helm rollback urumi-platform -n urumi-platform
```

### Helm History

```bash
helm history urumi-platform -n urumi-platform
helm history store-abc12345 -n store-abc12345
```
