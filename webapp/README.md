# Phone Catalog: Next.js demo app for the Terraform / AWS project

A minimal full-stack **Next.js 14** application used as the workload of the Terraform + CI/CD
project. A single page:

- shows **which server answered** (`os.hostname()`, plus EC2 instance ID and Availability Zone),
  so refreshing behind the Application Load Balancer shows the requests being distributed;
- lists **phones stored in PostgreSQL** as cards;
- has a **form to add a phone**: it calls an API route that writes to the DB, then the new phone
  appears in the list;
- uses **Tailwind CSS + NextUI** with a **dark / light mode toggle**.

No authentication, no payments, no external APIs.

| Layer | Choice |
|---|---|
| Framework | Next.js 14.2 (App Router), React 18, TypeScript |
| UI | Tailwind CSS 3, NextUI 2.6, next-themes |
| Database | PostgreSQL 16 (Docker locally, Amazon RDS in AWS), `pg` driver |
| Secrets in AWS | AWS Secrets Manager (RDS-managed master password) |
| Packaging | Docker multi-stage image, Next.js `standalone` output |

---

## 1. Quick start (local)

Prerequisites: Docker Desktop running.

```powershell
cd webapp
Copy-Item .env.example .env      # then edit .env: set POSTGRES_PASSWORD (and WEB_PORT if 3000 is taken)
docker compose up --build -d
```

Open http://localhost:3000 (or the `WEB_PORT` you chose).

```powershell
docker compose ps                # both services should be "healthy"
docker compose logs -f web       # application logs
docker compose down              # stop (keeps the data volume)
docker compose down -v           # stop AND delete the database volume
```

Running without Docker for the app (hot reload while coding):

```powershell
docker compose up -d db          # only Postgres, published on 127.0.0.1:5433
$env:DATABASE_URL="postgres://phones:<password>@127.0.0.1:5433/phones"; $env:IMDS_DISABLED="true"; npm run dev
```

## 2. Endpoints

| Method + path | Purpose | Touches DB? | Success / failure |
|---|---|---|---|
| `GET /` | The phone catalog page (rendered per request) | yes (page still renders if DB is down) | 200 |
| `GET /api/health` | **ALB target group health check** | **no** | 200 |
| `GET /api/db` | DB connectivity check (demo, troubleshooting) | yes | 200 / 503 |
| `GET /api/phones` | List phones (JSON) | yes | 200 / 503 |
| `POST /api/phones` | Add a phone `{brand, model, storageGb, price}` | yes | 201 / 400 (validation) / 503 |

## 3. Configuration (runtime environment variables only)

| Variable | Local | AWS | Meaning |
|---|---|---|---|
| `DATABASE_URL` | yes | – | Full connection string (local only) |
| `DB_HOST`, `DB_PORT`, `DB_NAME` | – | yes | RDS endpoint, port, database name |
| `DB_SECRET_ARN` | – | yes | ARN of the RDS-managed secret holding username/password |
| `DB_SSL` | – | `true` | Verified TLS to RDS |
| `AWS_REGION` | – | yes | Region of the secret (e.g. `eu-west-3`) |
| `IMDS_DISABLED` | `true` | – | Skip EC2 metadata lookup when not on EC2 |
| `POSTGRES_PASSWORD`, `WEB_PORT` | yes (`.env`) | – | docker compose only |

`.env` is git-ignored; `.env.example` is the committed template. **No secret is ever committed.**

---

## 4. How this app was built (step by step, and why)

### Step 1: Scaffold Next.js 14

**What / how**

```powershell
npx --yes create-next-app@14.2.35 webapp --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm
Remove-Item -Recurse -Force webapp\.git   # create-next-app runs `git init`
```

**Why**
- The version is **pinned** (`@14.2.35`, the last 14.x release) so that anyone re-running the
  command gets the same result: reproducibility is a project requirement.
- `--ts`: types catch errors at build time, before they reach a server. `--app`: App Router lets
  the page be a **Server Component** that reads the database directly.
- The nested `.git` folder was removed because the **project repository** is created one level up
  (it will hold `webapp/`, `modules/`, `environments/`…). A repo inside a repo breaks `git add`.

### Step 2: Tailwind CSS + NextUI + dark mode

**What / how**

```powershell
npm install @nextui-org/react@2.6.11 framer-motion@11 next-themes@0.4.6
```

- `tailwind.config.ts`: added `nextui()` plugin, `darkMode: "class"`, and the NextUI theme path in
  `content`.
- `src/app/providers.tsx`: `NextUIProvider` + `ThemeProvider` from next-themes
  (`attribute="class"`, `defaultTheme="dark"`).
- `src/app/layout.tsx`: wraps the app in `Providers`; `suppressHydrationWarning` on `<html>`.
- `src/components/theme-toggle.tsx`: a NextUI `Switch` that calls `setTheme()`.

**Why**
- NextUI components are styled *with Tailwind classes*, so Tailwind must **scan NextUI's files**
  (`content` path); otherwise the classes are purged and components appear unstyled.
- `darkMode: "class"` + next-themes: the theme is a class on `<html>` chosen by the user and
  remembered in `localStorage`, instead of following the OS setting.
- The toggle renders only after mount: the server cannot know the user's saved theme, and
  rendering it on the server would cause a **hydration mismatch** warning.
- Note: NextUI was renamed **HeroUI** in 2025. 2.6.11 is the last NextUI release; it is the one
  compatible with Next.js 14 + Tailwind 3 (HeroUI ≥ 2.8 requires Tailwind 4).

### Step 3: Database layer (PostgreSQL, `pg`, Secrets Manager)

**What / how**

```powershell
npm install pg@8 @aws-sdk/client-secrets-manager@3 server-only
npm install -D @types/pg
```

- `src/lib/db.ts`: connection pool, configuration, schema creation, secret loading.
- `src/lib/phones.ts`: `listPhones()`, `createPhone()`, `validateNewPhone()`.

**Why PostgreSQL + plain `pg` (no ORM)**
- The project requires **RDS**. PostgreSQL is open-source, has the same engine locally (Docker) and
  in AWS, and RDS PostgreSQL is free-tier eligible on `db.t3.micro`.
- One table does not justify an ORM. Prisma, for example, adds a query-engine binary (bigger image,
  OpenSSL/Alpine issues) and a migration workflow. Plain SQL is also easier to explain at the defence.

**Why each design decision in `db.ts`**

| Decision | Reason |
|---|---|
| `import "server-only"` | The build fails if DB code is ever imported in browser code (credentials can't leak to the client bundle). |
| Credentials from **Secrets Manager** (`DB_SECRET_ARN`) | Terraform will use `manage_master_user_password = true`: RDS generates the password and stores it in Secrets Manager. The instance's IAM role is allowed to read *that one secret*. The password is never in Git, tfvars, user_data, env vars or the Terraform state. |
| Re-read the secret on error `28P01` (invalid password) | RDS **rotates** that password automatically (every 7 days by default). A password read once at boot would break after rotation; the app reloads it and retries once. |
| `ssl: { rejectUnauthorized: true }` when `DB_SSL=true` | RDS PostgreSQL 15+ forces TLS. Verifying the certificate (with the RDS CA bundle in the image) protects against man-in-the-middle, not just "encrypts". |
| Pool `max: 5`, `connectionTimeoutMillis: 5000` | `db.t3.micro` accepts a limited number of connections, shared by all instances of the Auto Scaling Group (max 4 × 5 = 20). Fail fast instead of hanging requests. |
| `pool.on("error")` | When RDS reboots or fails over, idle connections are cut; without this handler, Node would crash. |
| `CREATE TABLE IF NOT EXISTS` on first use, inside `pg_advisory_lock` | No manual migration step for the demo. Two or more instances start **at the same time** behind the ALB; the advisory lock ensures only one creates the table/seed data at a time. |
| Parameterised queries (`$1, $2…`) | User input is never concatenated into SQL: no SQL injection. |
| `price::float8` | Postgres `NUMERIC` is returned as a string by `pg`; the cast gives the app a number. |
| Server-side validation in `validateNewPhone` | The HTML form can be bypassed (curl, Postman); the API is the real security boundary. |

### Step 4: The page and the API routes

**What / how**
- `src/app/page.tsx`: Server Component, `export const dynamic = "force-dynamic"`. Reads the
  instance info + phone list, renders the cards and the form.
- `src/components/phone-form.tsx`: client component: `fetch("POST /api/phones")`, then
  `router.refresh()`.
- `src/components/phone-card.tsx`: NextUI `Card` for one phone.
- `src/lib/instance.ts`: `os.hostname()` + instance ID and AZ from EC2 metadata (IMDSv2).
- `src/app/api/health/route.ts`, `api/db/route.ts`, `api/phones/route.ts`.

**Why**
- **`force-dynamic` is critical for the load-balancing test.** By default Next.js pre-renders
  pages at **build time**: the page would show the hostname of the *build machine* (the CI runner)
  on every instance, and a frozen phone list. Forcing dynamic rendering makes each request render
  on the instance that receives it.
- **Form → API route → `router.refresh()`**: the API writes the row; `router.refresh()` asks the
  server to re-render the Server Component, which re-reads the list, so the new phone appears
  without a full page reload. (Server Actions were *not* used: Next.js 14 has open advisories on
  them, and an explicit API route is easier to test with curl.)
- **`/api/health` never touches the database.** If RDS had a short outage, a DB-dependent health
  check would mark *every* instance unhealthy, and the Auto Scaling Group would terminate and replace
  all of them: a small DB hiccup would become a full outage. The page also degrades gracefully: if the
  DB is down it still renders (with the hostname) and shows an "unreachable" message.
- **IMDSv2** (token-based metadata): the launch template will enforce IMDSv2-only, which blocks
  SSRF-style theft of instance credentials. The metadata result is cached per process (an instance
  never changes ID/AZ) and times out after 1 s when not on EC2.
- **Generic error messages** in API responses (`"Database unreachable"`), details only in the logs:
  an internet-facing app must not reveal internal hostnames or stack traces.

### Step 5: Production configuration (`next.config.mjs`)

```js
output: "standalone",
poweredByHeader: false,
images: { unoptimized: true },
experimental: { serverComponentsExternalPackages: ["pg", "@aws-sdk/client-secrets-manager"] },
```

**Why**
- `output: "standalone"`: `next build` produces `.next/standalone/` with a minimal `server.js` and
  **only the node_modules really used**. This is what makes a small Docker image possible.
- `poweredByHeader: false`: do not advertise "Next.js" in response headers.
- `images.unoptimized`: the app has no images; disabling the image optimizer removes the part of
  Next.js 14 with the most serious open advisories (see section 7).
- `serverComponentsExternalPackages`: `pg` (optional native bindings) and the AWS SDK are loaded as
  normal Node modules instead of being bundled by webpack (avoids warnings and huge bundles).

### Step 6: Dockerfile (multi-stage)

**What / how**: `Dockerfile` + `.dockerignore`

| Stage | Content |
|---|---|
| `deps` | `npm ci`: exact versions from `package-lock.json` |
| `builder` | `npm run build` |
| `runner` | `node:22-alpine` + `.next/standalone` + `.next/static` + RDS CA bundle, runs as user `node` |

**Why**
- **Multi-stage**: build tools (TypeScript, Tailwind, ESLint, dev dependencies) are needed to build
  but not to run. The final image is **~275 MB** instead of ~1.2 GB, so it downloads faster from ECR
  when the Auto Scaling Group launches a new instance.
- **Build in CI, not on EC2**: a t3.micro (1 GB RAM) building Next.js would be slow and may run out
  of memory; and building once gives **one tested image** promoted unchanged dev → test → prod.
- `npm ci` (not `npm install`): reproducible, fails if the lockfile is out of sync.
- `node:22-alpine`: Node 22 is the current LTS line; Alpine keeps the base small.
- `HOSTNAME=0.0.0.0`: the standalone server listens on the `HOSTNAME` env var. Inside a container it
  must listen on all interfaces, otherwise the ALB → container traffic is refused. This does
  **not** change `os.hostname()`.
- `ADD …/global-bundle.pem` + `NODE_EXTRA_CA_CERTS`: Node trusts the Amazon RDS certificate authority
  so TLS to RDS is verified. These are public certificates, not secrets.
- `USER node`: the process does not run as root (least privilege, even inside the container).
- `HEALTHCHECK` on `/api/health`: `docker ps` shows healthy/unhealthy (same endpoint as the ALB).
- `.dockerignore` excludes `node_modules`, `.next`, `.git` and **`.env`**: smaller build context, and
  no local secret can end up inside an image layer.
- x86_64 image: matches `t3.micro`. (Graviton `t4g` would need `docker buildx --platform linux/arm64`.)

### Step 7: docker compose with a local PostgreSQL

**What / how**: `docker-compose.yml`, `.env.example`, `.gitignore` (adds `.env`).

**Why**
- Reproduces the AWS topology on a laptop: **app container + PostgreSQL**, same image as in AWS.
- `postgres:16-alpine`: same major version as the RDS instance we will create.
- Password read from `.env` (`${POSTGRES_PASSWORD:?…}`): compose **refuses to start** without it,
  so not even a local password is committed.
- `depends_on: condition: service_healthy` + `pg_isready`: the app starts only once Postgres
  accepts connections.
- `hostname: phone-catalog-local`: in a container `os.hostname()` returns the *container ID*. On EC2
  the container will be started with `--hostname "$(hostname)"` so the page shows the EC2 hostname.
- Ports bound to `127.0.0.1` only, `WEB_PORT` configurable: nothing exposed to the local network, and
  no clash with other apps already using port 3000.

### Step 8: Local verification (results)

```powershell
docker compose up --build -d
```

| Test | Result |
|---|---|
| `next build` (types + lint) | OK, `/` marked `ƒ (Dynamic)` |
| Containers | `db` and `web` both **healthy** |
| `GET /api/health` | 200 `{"status":"ok","hostname":"phone-catalog-local",…}` |
| `GET /api/db` | 200, PostgreSQL 16.x, ~20 ms |
| Schema + seed data created on first request | 3 phones |
| `POST /api/phones` valid | 201, phone returned with `id` |
| `POST /api/phones` invalid (`brand:""`, `storageGb:1.5`, `price:-3`) | 400 with one message per field |
| `POST /api/phones` body not JSON | 400 |
| Add a phone via the form in the browser | appears at the top of the list without full reload |
| Dark ↔ light toggle | OK, no console errors |
| **DB stopped** (`docker compose stop db`) | `/api/health` **200**, `/api/db` 503, page 200 with "unreachable" message |
| DB restarted | recovers automatically, no app restart |
| `X-Powered-By` header | absent |

---

## 5. What the infrastructure must provide (contract for the Terraform phase)

The app expects the following; each item becomes a Terraform setting:

| Requirement | Terraform side |
|---|---|
| Container listens on **port 3000** | App security group: allow 3000 **only from the ALB security group**; target group port 3000 |
| Health check **`GET /api/health` → 200** | Target group `health_check { path = "/api/health" matcher = "200" }` |
| `docker run --hostname "$(hostname)"` | user_data, so the page shows the EC2 hostname |
| IMDSv2 reachable **from a container** | Launch template `metadata_options { http_tokens = "required", http_put_response_hop_limit = 2 }`, since the container adds one network hop (hop limit 1 would block it) |
| Read the DB secret | Instance role: `secretsmanager:GetSecretValue` on **that secret's ARN only** (+ `kms:Decrypt` if a customer-managed KMS key is used) |
| Pull the image | Instance role: ECR read-only on the app repository; outbound HTTPS via NAT (or VPC endpoints) |
| PostgreSQL 16 with TLS | RDS `engine = "postgres"`, `engine_version = "16.x"`, `manage_master_user_password = true`, DB SG allows 5432 **only from the app SG** |
| Env vars | `DB_HOST`, `DB_PORT`, `DB_NAME=phones`, `DB_SECRET_ARN`, `DB_SSL=true`, `AWS_REGION` passed to `docker run -e …` |

## 6. Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| `docker compose up` → "Copy .env.example to .env…" | Create `.env` from `.env.example` |
| "port is already allocated" | Set another `WEB_PORT` in `.env` |
| Page shows "database is unreachable" | `curl /api/db` and `docker compose logs web`; in AWS check DB SG, secret permission, `DB_SSL` |
| Instance / AZ show `local` / `n/a` on EC2 | IMDS hop limit is 1 (must be 2) or IMDS disabled in the launch template |
| Every refresh shows the same host on AWS | Normal if only one target is healthy, or if the ALB has stickiness enabled |
| Target group stays *unhealthy* | Container not started (user_data log: `/var/log/cloud-init-output.log`), wrong port, or SG doesn't allow 3000 from the ALB SG |

## 7. Known limitations

- **Next.js 14 is out of support.** 14.2.35 (the last 14.x) still has published advisories
  (`npm audit`). Mitigations here: image optimizer disabled, no Server Actions, no middleware, no
  rewrites, no i18n. Most of the advisories target those features. For anything beyond a short,
  destroyed-after-use demo, upgrade to a supported major version (the code needs only small changes).
- No authentication: anyone with the URL can add phones (acceptable for the demo, by design).
- Schema creation on first request is fine for one table; a real application would use versioned
  migrations run once by the pipeline.
