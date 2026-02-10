#!/bin/bash
set -e

CLUSTER_NAME="${CLUSTER_NAME:-urumi}"

echo "============================================"
echo "  Urumi - Local Setup (Kind)"
echo "============================================"

# 1. Create Kind cluster
echo ""
echo "=== Step 1: Creating Kind cluster ==="
if kind get clusters 2>/dev/null | grep -q "$CLUSTER_NAME"; then
  echo "Cluster '$CLUSTER_NAME' already exists, skipping..."
else
  kind create cluster --name "$CLUSTER_NAME" --config kind-config.yaml
fi

echo ""
echo "=== Step 2: Installing NGINX Ingress Controller ==="
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml
echo "Waiting for ingress controller..."
kubectl wait --namespace ingress-nginx \
  --for=condition=ready pod \
  --selector=app.kubernetes.io/component=controller \
  --timeout=120s

echo ""
echo "=== Step 3: Building Docker images ==="
docker build -t urumi-orchestrator:local ./backend
docker build -t urumi-dashboard:local ./dashboard

echo ""
echo "=== Step 4: Loading images into Kind ==="
kind load docker-image urumi-orchestrator:local --name "$CLUSTER_NAME"
kind load docker-image urumi-dashboard:local --name "$CLUSTER_NAME"

echo ""
echo "=== Step 5: Installing platform Helm chart ==="
helm upgrade --install urumi-platform ./charts/platform \
  -n urumi-platform --create-namespace \
  -f charts/platform/values-local.yaml \
  --wait --timeout 3m

echo ""
echo "=== Step 6: Waiting for platform pods ==="
kubectl wait -n urumi-platform --for=condition=ready pod --all --timeout=120s

echo ""
echo "============================================"
echo "  Setup Complete!"
echo ""
echo "  Add to /etc/hosts (or C:\\Windows\\System32\\drivers\\etc\\hosts):"
echo "    127.0.0.1 dashboard.urumi.local api.urumi.local"
echo ""
echo "  Then open: http://dashboard.urumi.local"
echo "============================================"
