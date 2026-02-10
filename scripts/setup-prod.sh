#!/bin/bash
set -e

echo "============================================"
echo "  Urumi - Production Setup (k3s)"
echo "============================================"

# Check prerequisites
command -v helm >/dev/null 2>&1 || { echo "Helm is required. Install: curl https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | bash"; exit 1; }
command -v kubectl >/dev/null 2>&1 || { echo "kubectl is required"; exit 1; }

echo ""
echo "=== Prerequisites ==="
echo "Before running this script:"
echo "  1. k3s must be installed: curl -sfL https://get.k3s.io | sh -"
echo "  2. KUBECONFIG must be set: export KUBECONFIG=/etc/rancher/k3s/k3s.yaml"
echo "  3. DNS wildcard *.YOUR_DOMAIN must point to this server's IP"
echo "  4. Images must be pushed to a registry and values-prod.yaml updated"
echo ""

read -p "Continue? (y/N) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
  exit 1
fi

echo ""
echo "=== Step 1: Installing platform Helm chart ==="
helm upgrade --install urumi-platform ./charts/platform \
  -n urumi-platform --create-namespace \
  -f charts/platform/values-prod.yaml \
  --wait --timeout 5m

echo ""
echo "=== Step 2: Waiting for platform pods ==="
kubectl wait -n urumi-platform --for=condition=ready pod --all --timeout=180s

echo ""
echo "=== (Optional) Step 3: Install cert-manager for TLS ==="
echo "Run manually if you want TLS:"
echo "  kubectl apply -f https://github.com/cert-manager/cert-manager/releases/latest/download/cert-manager.yaml"

echo ""
echo "============================================"
echo "  Production Setup Complete!"
echo "  Dashboard: https://dashboard.YOUR_DOMAIN"
echo "============================================"
