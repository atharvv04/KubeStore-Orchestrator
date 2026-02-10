.PHONY: cluster-up cluster-down ingress build load deploy undeploy smoke-test all clean

CLUSTER_NAME ?= urumi
PLATFORM_NS  ?= urumi-platform
LOCAL_VALUES ?= charts/platform/values-local.yaml

# ─── Cluster ────────────────────────────────────────────────────────
cluster-up:
	kind create cluster --name $(CLUSTER_NAME) --config kind-config.yaml
	@echo "Waiting for node to be ready..."
	kubectl wait --for=condition=ready node --all --timeout=120s

cluster-down:
	kind delete cluster --name $(CLUSTER_NAME)

# ─── Ingress Controller ────────────────────────────────────────────
ingress:
	kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml
	@echo "Waiting for ingress-nginx controller..."
	kubectl wait --namespace ingress-nginx \
		--for=condition=ready pod \
		--selector=app.kubernetes.io/component=controller \
		--timeout=120s

# ─── Build Docker Images ───────────────────────────────────────────
build:
	docker build -t urumi-orchestrator:local -f Dockerfile.orchestrator .
	docker build -t urumi-dashboard:local ./dashboard

# ─── Load Images into Kind ─────────────────────────────────────────
load:
	kind load docker-image urumi-orchestrator:local --name $(CLUSTER_NAME)
	kind load docker-image urumi-dashboard:local --name $(CLUSTER_NAME)

# ─── Deploy Platform ───────────────────────────────────────────────
deploy:
	helm upgrade --install urumi-platform ./charts/platform \
		-n $(PLATFORM_NS) --create-namespace \
		-f $(LOCAL_VALUES) \
		--wait --timeout 3m

# ─── Undeploy Platform ─────────────────────────────────────────────
undeploy:
	helm uninstall urumi-platform -n $(PLATFORM_NS) || true
	kubectl delete namespace $(PLATFORM_NS) --ignore-not-found

# ─── Full Local Setup ──────────────────────────────────────────────
all: cluster-up ingress build load deploy
	@echo ""
	@echo "Platform deployed. Add to /etc/hosts (or C:\\Windows\\System32\\drivers\\etc\\hosts):"
	@echo "  127.0.0.1 dashboard.urumi.local api.urumi.local"
	@echo ""
	@echo "Then open: http://dashboard.urumi.local"

# ─── Teardown ──────────────────────────────────────────────────────
clean: undeploy cluster-down

# ─── Smoke Test ────────────────────────────────────────────────────
smoke-test:
	bash scripts/smoke-test.sh
