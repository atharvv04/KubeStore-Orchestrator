# MedusaJS Store Chart — Stub

## Interface Contract

This chart must accept the same values as `store-woocommerce`:

| Value | Type | Description |
|-------|------|-------------|
| `storeName` | string | Human-readable store name |
| `storeId` | string | Unique store identifier (UUID prefix) |
| `baseDomain` | string | Platform base domain |
| `ingressClass` | string | Ingress controller class name |
| `storageClass` | string | Kubernetes storage class |

## To Implement

1. MedusaJS backend (Node.js) Deployment + Service
2. PostgreSQL StatefulSet + PVC for Medusa backend
3. Redis Deployment for Medusa session/cache
4. Medusa Admin UI (React) Deployment + Service
5. Medusa Storefront (Next.js starter) Deployment + Service
6. Ingress for storefront and admin
7. Bootstrap Job to seed products and configure payment provider
8. Secrets for DB, admin, and API keys

## Architecture Notes

- Medusa v2 uses PostgreSQL (not MySQL/MariaDB)
- Medusa has a headless API; storefront is a separate app
- Seed data via `medusa seed` CLI command
- Payment: use manual payment provider for testing
