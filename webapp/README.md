# phonehub: Next.js demo store for the Terraform / AWS project

A full-stack **Next.js 14** phone store used as the workload of the Terraform + CI/CD project.

**Storefront (public)**
- A **"served by" bar** on every page: `os.hostname()`, EC2 instance ID and Availability Zone, so
  refreshing behind the Application Load Balancer shows the requests being distributed;
- **catalog** with search, brand / colour / price / on-sale / in-stock filters with live counts,
  quick brand buttons, sorting, pagination; every filtered view is a shareable URL;
- **product page** (price, old price and saving, stock, specifications), **cart** and **wishlist**
  (kept in the browser; prices and stock always reloaded from the server);
- Tailwind CSS + NextUI, **dark / light mode**.

**Administration (sign-in required)**
- `/admin`: dashboard (stats) and products table with search;
- **create, edit, delete** products (full CRUD), with server-side validation.

No payments and no checkout (demo store). No external APIs.

| Layer | Choice |
|---|---|
| Framework | Next.js 14.2 (App Router), React 18, TypeScript |
| UI | Tailwind CSS 3, NextUI 2.6, next-themes |
| Database | PostgreSQL 16 (Docker locally, Amazon RDS in AWS), `pg` driver, versioned migrations |
| Auth | Server-side sessions in PostgreSQL, scrypt password hashing (Node built-in crypto) |
| Secrets in AWS | AWS Secrets Manager (DB password, first admin account) |
| Packaging | Docker multi-stage image, Next.js `standalone` output |

---

## 1. Quick start (local)

Prerequisites: Docker Desktop running.

```powershell
cd webapp
Copy-Item .env.example .env      # then edit .env: POSTGRES_PASSWORD, ADMIN_EMAIL, ADMIN_PASSWORD (12+), WEB_PORT
docker compose up --build -d
```

Open http://localhost:3000 (or the `WEB_PORT` you chose). Admin: http://localhost:3000/admin, sign
in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from your `.env`.

On first start the app applies the database migrations, adds the demo catalog (21 phones) and
creates the admin account. To start again from an empty database: `docker compose down -v`.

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

**Pages**

| Path | Access | Content |
|---|---|---|
| `/` | public | Catalog (`?q=&brand=&color=&min=&max=&sale=1&stock=1&sort=&page=`) |
| `/phones/:id` | public | Product page |
| `/cart`, `/wishlist` | public | Stored in the browser (localStorage) |
| `/admin/login` | public | Admin sign-in |
| `/admin`, `/admin/products/new`, `/admin/products/:id/edit` | **admin** | Dashboard and CRUD forms (redirect to login without a session) |

**API**

| Method + path | Access | Purpose | Responses |
|---|---|---|---|
| `GET /api/health` | public | **ALB health check**, never touches the DB | 200 |
| `GET /api/db` | public | DB connectivity check (demo) | 200 / 503 |
| `GET /api/phones` | public | Search with the same filters as the catalog, or `?ids=1,2,3` | 200 / 503 |
| `GET /api/phones/:id` | public | One product | 200 / 400 / 404 / 503 |
| `POST /api/phones` | **admin** | Create | 201 / 400 / 401 / 403 / 503 |
| `PUT /api/phones/:id` | **admin** | Replace all editable fields | 200 / 400 / 401 / 403 / 404 / 503 |
| `DELETE /api/phones/:id` | **admin** | Delete | 204 / 401 / 403 / 404 / 503 |
| `POST /api/auth/login` | public | `{email, password}` → session cookie | 200 / 400 / 401 / 403 / 429 / 503 |
| `POST /api/auth/logout` | public | Deletes the session | 200 |
| `GET /api/auth/me` | public | Current admin | 200 / 401 |

Product fields: `brand`, `model`, `color`, `storageGb`, `price`, `compareAtPrice` (old price,
optional, must be higher than `price`: shows the Sale badge), `stock`, `description`, `imageUrl`
(optional, `https://` only; otherwise a drawing of the phone in its colour is shown).

## 3. Configuration (runtime environment variables only)

| Variable | Local | AWS | Meaning |
|---|---|---|---|
| `DATABASE_URL` | yes | – | Full connection string (local only) |
| `DB_HOST`, `DB_PORT`, `DB_NAME` | – | yes | RDS endpoint, port, database name |
| `DB_SECRET_ARN` | – | yes | ARN of the RDS-managed secret holding username/password |
| `DB_SSL` | – | `true` | Verified TLS to RDS |
| `AWS_REGION` | – | yes | Region of the secrets (`us-east-1` in AWS Academy Learner Lab) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | yes (`.env`) | – | First admin account, created once if none exists |
| `ADMIN_SECRET_ARN` | – | yes | Secret `{"email": "...", "password": "..."}` for the first admin account |
| `COOKIE_SECURE` | `false` | `false` until the ALB serves HTTPS, then `true` | `Secure` flag of the session cookie |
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
  so TLS to RDS is verified. These are public certificates, not secrets. The file goes into the
  existing `/etc/ssl/certs` directory: a first version used `ADD --chmod=444` into a new
  `/app/certs` directory, which left that directory unreadable for the non-root `node` user
  ("Ignoring extra certs … Permission denied" in the logs). Locally nothing broke (no TLS), but on
  AWS every RDS connection would have failed certificate verification. Fixed and verified: the
  `node` user reads all 114 certificates.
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

### Step 9: From a single page to a store with admin and CRUD (version 2)

**What / how**

| Area | Files | What was added |
|---|---|---|
| Database | `src/lib/migrations.ts`, `src/lib/db.ts` | **Versioned migrations** (`schema_migrations` table): new product columns (colour, old price, stock, description, image URL, `updated_at`) with `CHECK` constraints, `admin_users`, `admin_sessions`, demo catalog. First admin created from config |
| Products | `src/lib/phones.ts`, `src/lib/types.ts` | Filters, facet counts, sorting, pagination, CRUD queries, validation |
| Auth | `src/lib/auth.ts`, `src/lib/password.ts`, `src/lib/rate-limit.ts`, `src/lib/http.ts` | Login, server-side sessions, admin guard, CSRF check, login rate limit |
| API | `src/app/api/phones/**`, `src/app/api/auth/**` | REST CRUD and auth endpoints (section 2) |
| Storefront | `src/app/page.tsx`, `src/app/phones/[id]`, `src/app/cart`, `src/app/wishlist`, `src/components/store/*` | Header with search, category bar, filters, brand buttons, sort, pagination, product page, cart, wishlist |
| Admin | `src/app/admin/**`, `src/components/admin/*` | Login page, dashboard, products table, create/edit form with live preview, delete confirmation |

**Why each design decision**

| Decision | Reason |
|---|---|
| Versioned migrations, each in a transaction, under an advisory lock | The schema evolves (v1 → v2) without manual SQL; every environment and every instance converges to the same schema; a failed migration is rolled back entirely. The local database kept its existing phones |
| Demo catalog inserted with `WHERE NOT EXISTS` | Idempotent: never duplicates a product that already exists |
| **Server-side sessions** (random 256-bit token; only its SHA-256 stored in the DB) | Logout really revokes the session (tested: the old cookie is refused). A stolen database doesn't contain usable tokens. A stateless JWT can't be revoked before it expires |
| Cookie `HttpOnly` + `SameSite=Strict` (+ `Secure` with HTTPS) | JavaScript can't read the token (XSS), and the browser never sends it from another site (CSRF) |
| Origin check on every state-changing request | CSRF defence in depth; tested: a request with a foreign `Origin` gets 403 |
| **scrypt** password hashing with a random salt, constant-time comparison | Slow and memory-hard against brute force; built into Node (no dependency) |
| Same error and same timing for "unknown email" and "wrong password" | Doesn't reveal which accounts exist |
| Login rate limit: 10 attempts per IP per 15 minutes | Makes password guessing impractical (tested: the 11th attempt gets 429) |
| First admin from `ADMIN_EMAIL`/`ADMIN_PASSWORD` locally, `ADMIN_SECRET_ARN` in AWS | No password in Git or in the image; created only if no admin exists, never overwritten |
| Each admin page and each write API checks the session itself | No reliance on hidden links or on middleware (Next.js 14 middleware has advisories, see section 7) |
| Filters in the URL, rendered on the server | Shareable/bookmarkable views, works with the back button, and the page always reflects the database |
| All SQL parameterised (`$1, $2…`), `LIKE` wildcards escaped | No SQL injection (tested with `%' OR 1=1 --`) |
| Cart and wishlist in `localStorage`, reloaded from `GET /api/phones?ids=` | No account needed; prices and stock are always current; deleted products disappear |
| Image URL restricted to `https://`, otherwise a drawn picture | No mixed content, no broken images, no third-party photos needed |
| Security headers (`X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`) | Basic browser hardening for an internet-facing app |
| Breadcrumbs through a small client component (`src/components/crumbs.tsx`) | NextUI `Breadcrumbs` inspects its children, which doesn't work across the Server/Client Component boundary (rendered empty). Found and fixed during testing |

**Results**

| Test | Result |
|---|---|
| `next build` (types + lint) | OK, 16 routes, all dynamic |
| Migrations on the existing local DB | v1 to v4 applied in order, existing phones kept, admin account created |
| Automated API suite (filters, SQL injection, CRUD, validation, auth, CSRF, logout revocation, rate limit, pages, headers) | **50 / 50 passed** |
| Browser: filters (Apple + On sale → 2 results), cart (2 × iPhone 14 = €1,398.00), wishlist, product page, light/dark | OK, no console errors |
| Browser: `/admin` without a session | Redirects to `/admin/login` |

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
| First admin account | A secret `{"email": "...", "password": "..."}` (password generated by Terraform `random_password`), its ARN passed as `ADMIN_SECRET_ARN`; same read permission as the DB secret |
| Pull the image | Instance role: ECR read-only on the app repository; outbound HTTPS via NAT (or VPC endpoints) |
| PostgreSQL 16 with TLS | RDS `engine = "postgres"`, `engine_version = "16.x"`, `manage_master_user_password = true`, DB SG allows 5432 **only from the app SG** |
| Env vars | `DB_HOST`, `DB_PORT`, `DB_NAME=phones`, `DB_SECRET_ARN`, `ADMIN_SECRET_ARN`, `DB_SSL=true`, `COOKIE_SECURE=false` (HTTP ALB), `AWS_REGION` passed to `docker run -e …` |
| Real client IP for the login rate limit | Nothing to add: the ALB sets `X-Forwarded-For` |

## 6. Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| `docker compose up` → "Copy .env.example to .env…" | Create `.env` from `.env.example` |
| "port is already allocated" | Set another `WEB_PORT` in `.env` |
| Page shows "database is unreachable" | `curl /api/db` and `docker compose logs web`; in AWS check DB SG, secret permission, `DB_SSL` |
| Instance / AZ show `local` / `n/a` on EC2 | IMDS hop limit is 1 (must be 2) or IMDS disabled in the launch template |
| Every refresh shows the same host on AWS | Normal if only one target is healthy, or if the ALB has stickiness enabled |
| Target group stays *unhealthy* | Container not started (user_data log: `/var/log/cloud-init-output.log`), wrong port, or SG doesn't allow 3000 from the ALB SG |
| Admin login: "Invalid email or password" | Credentials differ from the account created on first start (it is never overwritten). Locally: `docker compose down -v` recreates it from `.env` |
| Admin login: "Too many login attempts" | 10 failures in 15 minutes from your IP; wait, or restart the container (the limit is in memory) |
| Signed in but immediately signed out on AWS | `COOKIE_SECURE=true` while the ALB serves plain HTTP: the browser drops a `Secure` cookie over HTTP |

## 7. Known limitations

- **Next.js 14 is out of support.** 14.2.35 (the last 14.x) still has published advisories
  (`npm audit`). Mitigations here: image optimizer disabled, no Server Actions, no middleware, no
  rewrites, no i18n. Most of the advisories target those features. For anything beyond a short,
  destroyed-after-use demo, upgrade to a supported major version (the code needs only small changes).
- No HTTPS on the ALB (no domain name / ACM certificate in the lab), so the session cookie travels
  over plain HTTP. With a domain: add an HTTPS listener with an ACM certificate, redirect HTTP to
  HTTPS, set `COOKIE_SECURE=true`.
- The login rate limit is kept in memory, per instance (2 to 4 behind the ALB). A shared store
  (e.g. ElastiCache Redis) would make it global.
- No checkout or payment (demo store). Single admin role (no customer accounts).
- Migrations run at application start under a lock. A larger system would run them once, as a
  dedicated pipeline step, before deploying the new version.
