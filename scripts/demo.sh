#!/bin/bash
# Demo helper script — creates stores and opens URLs for demo walkthrough

BASE_URL="${API_URL:-http://api.urumi.local}"

echo "============================================"
echo "  Urumi Demo Script"
echo "============================================"

echo ""
echo "Step 1: Creating 'my-shop' store..."
curl -s -X POST "$BASE_URL/api/stores" \
  -H "Content-Type: application/json" \
  -d '{"name":"my-shop","engine":"woocommerce"}' | python3 -m json.tool

echo ""
echo "Step 2: Creating 'second-shop' store (concurrent)..."
curl -s -X POST "$BASE_URL/api/stores" \
  -H "Content-Type: application/json" \
  -d '{"name":"second-shop","engine":"woocommerce"}' | python3 -m json.tool

echo ""
echo "Step 3: List all stores..."
curl -s "$BASE_URL/api/stores" | python3 -m json.tool

echo ""
echo "Step 4: Watch namespaces (press Ctrl+C to stop)..."
echo "  kubectl get ns -w"
echo ""
echo "Step 5: Open in browser:"
echo "  Dashboard: http://dashboard.urumi.local"
echo "  Store 1:   http://store-XXXX.urumi.local"
echo "  Store 2:   http://store-YYYY.urumi.local"
echo ""
echo "Step 6: Place order flow:"
echo "  1. Open store URL"
echo "  2. Click on 'Sample T-Shirt'"
echo "  3. Add to Cart"
echo "  4. Proceed to Checkout"
echo "  5. Fill billing details"
echo "  6. Select 'Cash on Delivery'"
echo "  7. Place Order"
echo "  8. Verify in wp-admin > WooCommerce > Orders"
