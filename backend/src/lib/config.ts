export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/urumi',

  // Platform
  baseDomain: process.env.BASE_DOMAIN || 'urumi.local',
  ingressClass: process.env.INGRESS_CLASS || 'nginx',
  storageClass: process.env.STORAGE_CLASS || 'standard',

  // Provisioning
  maxStores: parseInt(process.env.MAX_STORES || '20', 10),
  provisionTimeoutSec: parseInt(process.env.PROVISION_TIMEOUT_SEC || '480', 10),
  provisionConcurrency: parseInt(process.env.PROVISION_CONCURRENCY || '3', 10),
  reconcileIntervalSec: parseInt(process.env.RECONCILE_INTERVAL_SEC || '60', 10),

  // Charts paths
  woocommerceChartPath: process.env.WOO_CHART_PATH || '/app/charts/store-woocommerce',
  medusaChartPath: process.env.MEDUSA_CHART_PATH || '/app/charts/store-medusa',

  // Rate limiting
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
  rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX || '30', 10),
};
