# syntax=docker/dockerfile:1
# Multi-stage build: heavy tools (npm, TypeScript, Tailwind) stay in the build stages;
# the final image only contains Node + the standalone server (~275 MB instead of ~1.2 GB).

ARG NODE_IMAGE=node:22-alpine

# ---- 1. deps: install ALL dependencies (dev deps are needed to build) -------------------
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# npm ci = exact versions from package-lock.json -> reproducible builds
RUN npm ci

# ---- 2. builder: compile the Next.js app ------------------------------------------------
FROM ${NODE_IMAGE} AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---- 3. runner: the image that runs on EC2 -----------------------------------------------
FROM ${NODE_IMAGE} AS runner
WORKDIR /app

# Security patches: install the Alpine package fixes published after the node:22-alpine
# image was built (found by the ECR scan on push).
RUN apk upgrade --no-cache

# HOSTNAME=0.0.0.0 -> the standalone server listens on all interfaces (required in a
#   container; it does NOT change os.hostname(), which is set with `docker run --hostname`).
# NODE_EXTRA_CA_CERTS -> Node trusts the Amazon RDS certificate authority, so the TLS
#   connection to RDS is verified (protects against man-in-the-middle).
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    NODE_EXTRA_CA_CERTS=/etc/ssl/certs/rds-global-bundle.pem

# Official Amazon RDS CA bundle (public certificates, not a secret). Stored in /etc/ssl/certs,
# an existing world-readable directory: ADD --chmod into a NEW directory also applies the mode
# to that directory, which the non-root "node" user then cannot open (seen as "Permission denied").
ADD --chmod=644 https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem /etc/ssl/certs/rds-global-bundle.pem

COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static

# Least privilege: never run the app as root inside the container.
USER node

EXPOSE 3000

# Lets `docker ps` show healthy/unhealthy (the ALB has its own check on the same endpoint).
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health > /dev/null || exit 1

CMD ["node", "server.js"]
