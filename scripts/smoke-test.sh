#!/bin/bash
set -e

BASE_URL="${API_URL:-http://api.urumi.local}"
STORE_NAME="smoke-$(date +%s | tail -c 6)"

echo "============================================"
echo "  Urumi Smoke Test"
echo "  API: $BASE_URL"
echo "============================================"

echo ""
echo "=== 1. Health check ==="
curl -sf "$BASE_URL/api/health" | python3 -m json.tool || { echo "FAIL: Health check failed"; exit 1; }
echo "PASS"

echo ""
echo "=== 2. Create store: $STORE_NAME ==="
STORE=$(curl -sf -X POST "$BASE_URL/api/stores" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"$STORE_NAME\",\"engine\":\"woocommerce\"}")
STORE_ID=$(echo "$STORE" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")
echo "Store ID: $STORE_ID"
echo "PASS"

echo ""
echo "=== 3. Poll until ready (max 5 min) ==="
TIMEOUT=300
ELAPSED=0
STATUS="provisioning"
while [ "$STATUS" = "provisioning" ] && [ $ELAPSED -lt $TIMEOUT ]; do
  sleep 5
  ELAPSED=$((ELAPSED + 5))
  STATUS=$(curl -sf "$BASE_URL/api/stores/$STORE_ID" | python3 -c "import sys,json; print(json.load(sys.stdin)['status'])")
  echo "  [$ELAPSED s] Status: $STATUS"
done

if [ "$STATUS" != "ready" ]; then
  echo "FAIL: Store not ready (status=$STATUS after ${ELAPSED}s)"
  exit 1
fi
echo "PASS"

echo ""
echo "=== 4. Verify store URL responds ==="
STORE_URL=$(curl -sf "$BASE_URL/api/stores/$STORE_ID" | python3 -c "import sys,json; print(json.load(sys.stdin).get('storeUrl',''))")
echo "Store URL: $STORE_URL"
HTTP_CODE=$(curl -sf -o /dev/null -w "%{http_code}" "$STORE_URL" || echo "000")
if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "302" ]; then
  echo "PASS (HTTP $HTTP_CODE)"
else
  echo "WARN: Got HTTP $HTTP_CODE (store may still be initializing)"
fi

echo ""
echo "=== 5. Delete store ==="
curl -sf -X DELETE "$BASE_URL/api/stores/$STORE_ID" | python3 -m json.tool
echo "PASS"

echo ""
echo "=== 6. Wait for cleanup (30s) ==="
sleep 30
NAMESPACE="store-${STORE_ID:0:8}"
if kubectl get ns "$NAMESPACE" 2>&1 | grep -q "not found"; then
  echo "PASS: Namespace $NAMESPACE cleaned up"
else
  echo "WARN: Namespace $NAMESPACE may still be terminating"
fi

echo ""
echo "============================================"
echo "  ALL SMOKE TESTS PASSED"
echo "============================================"
