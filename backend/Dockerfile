# ── Build stage ──────────────────────────────────────────────────────
FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci || npm install

COPY prisma ./prisma
RUN npx prisma generate

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# ── Production stage ─────────────────────────────────────────────────
FROM node:20-alpine
RUN apk add --no-cache curl bash git

# Install Helm
RUN curl -fsSL https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | bash

# Install kubectl
RUN curl -LO "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl" \
    && chmod +x kubectl && mv kubectl /usr/local/bin/

WORKDIR /app

# Copy production deps
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev

# Copy Prisma client + schema
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY prisma ./prisma

# Copy compiled app
COPY --from=builder /app/dist ./dist

# Non-root user
RUN addgroup -S app && adduser -S app -G app
# Charts directory will be mounted or copied at deploy time
RUN mkdir -p /app/charts && chown -R app:app /app

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

# Run as root for helm/kubectl (needs kubeconfig access from SA)
# In production, the ServiceAccount token is mounted at /var/run/secrets
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
