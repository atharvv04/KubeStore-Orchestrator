# Urumi — Kubernetes Store Orchestration Platform

A store provisioning platform that runs on local Kubernetes and deploys to production (VPS with k3s) using the **same Helm charts** with configuration-only changes.

**Create a store -> Store becomes reachable -> Place an order -> Delete store cleans up everything.**

---

## Architecture Overview

```
┌──────────────────────────────────────────────────────────────┐
│  Namespace: urumi-platform                                   │
│  ┌──────────────┐  ┌──────────────────┐  ┌───────────────┐  │
│  │  Dashboard    │  │  Orchestrator    │  │  PostgreSQL   │  │
│  │  (React SPA)  │  │  (Node.js API)   │  │  (Platform DB)│  │
│  └──────┬───────┘  └────────┬─────────┘  └───────────────┘  │
│         │                   │                                │
└─────────┼───────────────────┼────────────────────────────────┘
          │                   │ helm install / uninstall
          │                   ▼
┌─────────────────┐  ┌─────────────────┐
│ store-abc123    │  │ store-def456    │
│ ┌─────────────┐ │  │ ┌─────────────┐ │
│ │ WordPress   │ │  │ │ WordPress   │ │
│ │ +WooCommerce│ │  │ │ +WooCommerce│ │
│ ├─────────────┤ │  │ ├─────────────┤ │
│ │ MariaDB     │ │  │ │ MariaDB     │ │
│ ├─────────────┤ │  │ ├─────────────┤ │
│ │ Bootstrap   │ │  │ │ Bootstrap   │ │
│ │ Job (WP-CLI)│ │  │ │ Job (WP-CLI)│ │
│ └─────────────┘ │  │ └─────────────┘ │
└─────────────────┘  └─────────────────┘
```

**Components:**
- **Dashboard** — React SPA for managing stores (create, view, delete)
- **Orchestrator** — Node.js/Express API that provisions stores via Helm
- **Platform DB** — PostgreSQL storing store metadata and audit logs
- **Per-Store Namespace** — Isolated WordPress + WooCommerce + MariaDB

---

## Prerequisites

- **Docker** (Docker Desktop or Docker Engine)
- **Kind** — `go install sigs.k8s.io/kind@latest` or [install guide](https://kind.sigs.k8s.io/docs/user/quick-start/)
- **kubectl** — [install guide](https://kubernetes.io/docs/tasks/tools/)
- **Helm 3** — [install guide](https://helm.sh/docs/intro/install/)
- **Node.js 20+** (for local development only)

---

## Local Setup (Kind)

### Quick Start

```bash
# 1. Create Kind cluster with ingress support
kind create cluster --name urumi --config kind-config.yaml

# 2. Install NGINX Ingress Controller
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml
kubectl wait --namespace ingress-nginx \
  --for=condition=ready pod \
  --selector=app.kubernetes.io/component=controller \
  --timeout=120s

# 3. Build Docker images
docker build -t urumi-orchestrator:local -f Dockerfile.orchestrator .
docker build -t urumi-dashboard:local ./dashboard

# 4. Load images into Kind
kind load docker-image urumi-orchestrator:local --name urumi
kind load docker-image urumi-dashboard:local --name urumi

# 5. Deploy the platform
helm upgrade --install urumi-platform ./charts/platform \
  -n urumi-platform --create-namespace \
  -f charts/platform/values-local.yaml \
  --wait --timeout 3m

# 6. Add hosts entries
# Add to /etc/hosts (Linux/Mac) or C:\Windows\System32\drivers\etc\hosts (Windows):
#   127.0.0.1 dashboard.urumi.local api.urumi.local

# 7. Open the dashboard
# http://dashboard.urumi.local
```

### Using the Makefile

```bash
make all        # Full setup: cluster + ingress + build + load + deploy
make clean      # Full teardown
make smoke-test # Run smoke tests
```

### DNS / Hosts

Add entries to your hosts file for each store created:

```
127.0.0.1 dashboard.urumi.local api.urumi.local
127.0.0.1 store-XXXXXXXX.urumi.local   # Replace with actual store namespace
```

---

## VPS / Production Setup (k3s)

### 1. Install k3s

```bash
curl -sfL https://get.k3s.io | sh -
export KUBECONFIG=/etc/rancher/k3s/k3s.yaml
```

### 2. Install Helm

```bash
curl https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | bash
```

### 3. DNS Setup

Create a wildcard DNS A record:
```
*.urumi.yourdomain.com → YOUR_VPS_IP
```

### 4. Build and Push Images

```bash
docker build -t ghcr.io/YOU/urumi-orchestrator:v1 -f Dockerfile.orchestrator .
docker build -t ghcr.io/YOU/urumi-dashboard:v1 ./dashboard
docker push ghcr.io/YOU/urumi-orchestrator:v1
docker push ghcr.io/YOU/urumi-dashboard:v1
```

### 5. Update values-prod.yaml

Edit `charts/platform/values-prod.yaml`:
- Set `global.baseDomain` to your domain
- Set image names to your registry URLs

### 6. Deploy

```bash
helm upgrade --install urumi-platform ./charts/platform \
  -n urumi-platform --create-namespace \
  -f charts/platform/values-prod.yaml \
  --wait --timeout 5m
```

### 7. (Optional) TLS with cert-manager

```bash
kubectl apply -f https://github.com/cert-manager/cert-manager/releases/latest/download/cert-manager.yaml
```

### What Changes Between Local and Prod

| Setting | Local (Kind) | Prod (k3s) |
|---------|-------------|------------|
| `global.baseDomain` | `urumi.local` | `urumi.yourdomain.com` |
| `global.storageClass` | `standard` | `local-path` |
| `global.ingressClass` | `nginx` | `traefik` |
| `ingress.tls` | `false` | `true` |
| Image pull policy | `Never` | `Always` |
| Images | `*:local` | `ghcr.io/...` |

---

## How to Create a Store and Place an Order

### 1. Create a Store

1. Open `http://dashboard.urumi.local`
2. Click **"Create New Store"**
3. Enter a name (e.g., `my-shop`) and select **WooCommerce**
4. Click **Create Store**
5. Wait for status to change from **Provisioning** to **Ready** (~2-4 minutes)

### 2. Place an Order

1. Click the **Store URL** link on the dashboard (e.g., `http://store-abc12345.urumi.local`)
2. Add the **"Sample T-Shirt"** product to your cart
3. Proceed to **Checkout**
4. Fill in billing details (any test data)
5. Select **"Cash on Delivery"** as payment method
6. Click **Place Order**
7. Order confirmation appears

### 3. Verify in Admin

1. Click the **Admin URL** link (e.g., `http://store-abc12345.urumi.local/wp-admin`)
2. Log in with username `admin` and the generated password
3. Go to **WooCommerce > Orders** — your order is listed

### 4. Delete a Store

1. On the dashboard, click **Delete** on a store
2. Confirm deletion
3. All Kubernetes resources (namespace, pods, PVCs) are cleaned up

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Health check |
| `GET` | `/api/stores` | List all stores |
| `GET` | `/api/stores/:id` | Get store details |
| `POST` | `/api/stores` | Create store (`{ name, engine }`) |
| `POST` | `/api/stores/:id/retry` | Retry failed provisioning |
| `DELETE` | `/api/stores/:id` | Delete store |
| `GET` | `/api/audit-log` | View audit log |

---

## Project Structure

```
urumi/
├── README.md                    # This file
├── DESIGN.md                    # System design & tradeoffs
├── Makefile                     # Build/deploy automation
├── kind-config.yaml             # Kind cluster config
├── Dockerfile.orchestrator      # Root-level Dockerfile for orchestrator
├── backend/                     # Orchestrator API (Node.js/Express)
│   ├── src/
│   │   ├── index.ts             # App entrypoint
│   │   ├── routes/              # API routes
│   │   ├── services/            # Provisioner, reconciler, queue
│   │   ├── lib/                 # Helm, K8s, config, Prisma
│   │   └── middleware/          # Rate limiting, error handling
│   └── prisma/                  # Schema + migrations
├── dashboard/                   # React Dashboard
│   └── src/
│       ├── components/          # UI components
│       ├── hooks/               # React Query hooks
│       └── api/                 # API client
├── charts/
│   ├── platform/                # Platform Helm chart
│   ├── store-woocommerce/       # Per-store WooCommerce chart
│   └── store-medusa/            # Stub chart for MedusaJS
└── scripts/                     # Setup & test scripts
```

---

## Teardown

```bash
# Delete all stores first (via dashboard or API)
# Then:
make clean
# Or manually:
helm uninstall urumi-platform -n urumi-platform
kubectl delete namespace urumi-platform
kind delete cluster --name urumi
```
