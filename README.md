# Terraform Cloud Project: phonehub on AWS

A highly available web store (Next.js + PostgreSQL) deployed on AWS with **reusable Terraform
modules**, **three isolated environments** (dev, test, prod) and a **GitHub Actions pipeline**
that plans every change and gates every deployment behind a manual approval.

Built for the "Projet Terraform 5 | Infrastructure Cloud avec CI/CD" specification (CDC), on an
AWS Academy Learner Lab account (`us-east-1`).

## Architecture

```mermaid
flowchart LR
  user([Internet users]) -->|HTTP 80| alb
  dev([Developer]) -->|pull request| gh[GitHub repo] -->|fmt, validate, plan, gated apply| tf[Terraform]
  tf --> aws

  subgraph aws[AWS us-east-1 - one VPC per environment, 2 Availability Zones]
    alb[Application Load Balancer<br/>public subnets]
    subgraph app[Private app subnets]
      ec2a[EC2 us-east-1a<br/>Docker: app image]
      ec2b[EC2 us-east-1b<br/>Docker: app image]
    end
    rds[(RDS PostgreSQL 16<br/>private DB subnets)]
    nat[NAT gateway] --- igw[Internet Gateway]
    s3e[S3 gateway endpoint]
    logs[(S3 logs bucket)]
    sm[Secrets Manager]
    alb --> ec2a & ec2b
    ec2a & ec2b -->|5432, TLS| rds
    ec2a & ec2b -->|ECR, secrets| nat
    ec2a & ec2b -->|image layers| s3e
    alb -->|access logs| logs
    ec2a & ec2b -.->|read at runtime| sm
  end

  state[(S3 state bucket<br/>dev/ test/ prod/ keys)] -.- tf
  ecr[(ECR phonehub/webapp<br/>tag = git SHA)] -.- ec2a
```

| Layer | Resources | CDC |
|---|---|---|
| Network | VPC `10.20.0.0/16` (dev), 2 public, 2 app, 2 DB subnets over `us-east-1a`/`1b`, Internet Gateway, NAT gateway (1 in dev/test, 1 per AZ in prod), free S3 gateway endpoint | §5, §7 |
| Security | Security groups chained ALB → app (3000) → DB (5432); no SSH; IMDSv2; encryption at rest and in transit | §8 |
| Load balancing | Internet-facing ALB, HTTP listener, target group with `/api/health` health check | §5, §20 |
| Compute | Launch template (Amazon Linux 2023, `t3.micro`), Auto Scaling Group 2–4, CPU target tracking, rolling instance refresh | §5, §18 |
| Database | RDS PostgreSQL 16.16 in private subnets, master password managed by RDS in Secrets Manager, final snapshot on destroy | §5, §20 |
| Storage | S3 bucket for ALB access logs: versioned, encrypted, private, lifecycle rules | §5, §20 |
| State | S3 backend with encryption, versioning and native locking, one key per environment | §16 |
| CI/CD | GitHub Actions: plan on every PR, sequential gated apply from `main` | §19 |

## Repository layout

```
.github/workflows/   terraform.yml (PR checks + promotion), terraform-apply.yml (gated apply)
bootstrap/           state bucket + ECR repository (run once, local state migrated to S3)
modules/             network, security, storage, load-balancer, database, compute
environments/        dev, test, prod: same modules, own variables and state key
webapp/              Next.js application and its Dockerfile (see webapp/README.md)
scripts/             empty-bucket.ps1 (empties the versioned logs bucket before destroy)
docs/                lab-capabilities.md, tests/ (logs and screenshots of the CDC §22 tests)
```

Each module has `main.tf`, `variables.tf` (typed, documented, validated), `outputs.tf`,
`versions.tf` and a `README.md` with inputs, outputs and an example (CDC §11).

## Prerequisites

| Tool | Version | Use |
|---|---|---|
| Terraform | ≥ 1.10 (1.14.6 used) | `use_lockfile` S3 native locking |
| AWS CLI | v2 | credentials, checks |
| Docker | 24+ | build the application image |
| GitHub CLI | 2.x | pull requests, secrets |
| AWS account | Learner Lab or standard | `us-east-1` |

## Authentication (no secret in clear)

- **Workstation:** paste the Learner Lab temporary keys (AWS Details → AWS CLI) into
  `%USERPROFILE%\.aws\credentials`, outside the repository. Check with
  `aws sts get-caller-identity`. They expire with the lab session (about 4 hours).
- **Pipeline:** the same keys are stored as repository secrets `AWS_ACCESS_KEY_ID`,
  `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` (masked in logs). Renew them each session:

  ```powershell
  $f = Join-Path $env:TEMP 'lab-keys.env'; [IO.File]::WriteAllText($f, "AWS_ACCESS_KEY_ID=$(aws configure get aws_access_key_id)`nAWS_SECRET_ACCESS_KEY=$(aws configure get aws_secret_access_key)`nAWS_SESSION_TOKEN=$(aws configure get aws_session_token)`n"); gh secret set -f $f; Remove-Item $f
  ```

  Outside the lab, replace them with a GitHub OIDC role (the lab forbids creating IAM roles).
- **Application:** database and admin passwords live in Secrets Manager; instances only receive
  the secret ARNs and read the values at runtime with their instance profile.

## Deploying

1. **Bootstrap (once):** see [bootstrap/README.md](bootstrap/README.md): creates the state bucket and
   the ECR repository, then migrates its own state into the bucket.
2. **Image:** build and push the application image tagged with the commit SHA
   ([webapp/README.md](webapp/README.md)); set `image_tag` in the environment's `terraform.tfvars`.
3. **Environment:**

   ```powershell
   cd environments/dev
   terraform init
   terraform validate
   terraform plan -out tfplan      # read the plan before applying
   terraform apply tfplan
   terraform output alb_url        # the store, after about 4 minutes
   ```

4. **Destroy (end of each session):**

   ```powershell
   ../../scripts/empty-bucket.ps1 -Bucket (terraform output -raw logs_bucket_name)
   terraform destroy
   ```

   RDS takes a final snapshot (`phonehub-<env>-db-final-<timestamp>`). Set
   `db_restore_from_snapshot = true` in `terraform.tfvars` to restore it at the next apply.

## CI/CD procedure

| Event | Jobs |
|---|---|
| Pull request to `main` | `fmt` (`terraform fmt -check -recursive`), then `plan (dev)`, `plan (test)`, `plan (prod)`: init, validate, plan; readable plan in the run summary and as artifact `plan-<env>` |
| Merge to `main` | `apply-dev` → `apply-test` → `apply-prod`, in sequence; each waits for a reviewer in its GitHub Environment, plans again from `main` and applies |

GitHub Environments `dev`, `test`, `prod` require a reviewer and accept only the `main` branch;
test and prod have no administrator bypass. `main` is protected: changes arrive by pull request
with the four checks green. The binary plan is never uploaded (it contains sensitive values).

## Modules

| Module | Main resources | Key outputs |
|---|---|---|
| [network](modules/network/README.md) | VPC, subnets, IGW, NAT, route tables, S3 endpoint, locked default SG | `vpc_id`, `*_subnet_ids` |
| [security](modules/security/README.md) | ALB, app, DB security groups; optional least-privilege instance role | `*_security_group_id`, `instance_profile_name` |
| [storage](modules/storage/README.md) | Logs bucket (`awscc_s3_bucket`) and its policy | `bucket_name`, `alb_log_prefix` |
| [load-balancer](modules/load-balancer/README.md) | ALB, HTTP listener, target group | `alb_url`, `target_group_arn` |
| [database](modules/database/README.md) | RDS instance, subnet and parameter groups, admin secret | `db_address`, `db_secret_arn`, `admin_secret_arn` |
| [compute](modules/compute/README.md) | Launch template, Auto Scaling Group, scaling policy | `asg_name`, `image` |

## Main variables (per environment)

| Variable | dev | test | prod |
|---|---|---|---|
| `vpc_cidr` | `10.20.0.0/16` | `10.30.0.0/16` | `10.40.0.0/16` |
| `single_nat_gateway` | `true` | `true` | `false` (1 per AZ) |
| `instance_type`, `min_size`, `max_size` | `t3.micro`, 2, 4 | `t3.micro`, 2, 4 | `t3.micro`, 2, 4 |
| `db_instance_class`, `db_multi_az` | `db.t3.micro`, `false` | `db.t3.micro`, `false` | `db.t3.micro`, `true` |
| `image_tag` | commit SHA | same | same |
| `create_iam_roles` | `false` (lab) | `false` | `false` |

Main outputs: `alb_url`, `asg_name`, `db_address`, `logs_bucket_name`, `admin_secret_arn`.

## Cost estimate (us-east-1, on-demand, approximate)

Hourly cost while an environment runs; storage and secrets are billed per month.

| Resource | dev / test | prod |
|---|---|---|
| NAT gateway ($0.045/h each) | $0.045 | $0.090 |
| Public IPv4: NAT EIPs + ALB (2 addresses), $0.005/h each | $0.015 | $0.020 |
| ALB ($0.0225/h + about $0.008/h of LCU at demo traffic) | $0.031 | $0.031 |
| EC2 2 × `t3.micro` ($0.0104/h) | $0.021 | $0.021 |
| RDS `db.t3.micro` (single-AZ about $0.018/h, Multi-AZ about $0.036/h) | $0.018 | $0.036 |
| **Total per hour** | **≈ $0.13** | **≈ $0.20** |
| One 4-hour lab session | ≈ $0.52 | ≈ $0.80 |
| Running 24/7 for a month (730 h) | ≈ $95 | ≈ $145 |
| Monthly storage and secrets (RDS 20 GiB gp3, 2 × 10 GiB EBS, 2 secrets, alarms) | ≈ $5 | ≈ $7 |

Not hourly: NAT data processing ($0.045/GB, mostly avoided by the S3 endpoint), S3 and ECR
storage (a few cents), the bootstrap (under $0.10/month). Cost control: environments are
destroyed after every session; test and prod are only planned, not deployed, in the lab.
Prices are public list prices quoted from memory: check them with the AWS Pricing Calculator.

## Known limits

- HTTP only: no domain or certificate in the lab. Upgrade: ACM certificate, HTTPS listener,
  `COOKIE_SECURE=true`.
- Learner Lab: the provided `LabRole` replaces the least-privilege role (kept in code behind
  `create_iam_roles`); temporary keys instead of GitHub OIDC; an SCP blocks `aws_s3_bucket`, hence
  `awscc_s3_bucket`.
- Next.js 14 is out of support (kept by decision; mitigations in webapp/README.md).
- After a snapshot restore, the admin account keeps its previous password until the application
  syncs it from the secret (planned change in `webapp/src/lib/db.ts`).

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `ExpiredToken` / `InvalidClientTokenId` | Lab keys expired: paste the new ones; re-upload the GitHub secrets |
| `AccessDenied ... GetBucketObjectLockConfiguration` | Lab SCP on `aws_s3_bucket`: use `awscc_s3_bucket` |
| ASG: `Access denied when attempting to assume role AWSServiceRoleForAutoScaling` | First ASG of the account, role not yet propagated: run `plan`/`apply` again (the group is tainted and replaced) |
| ALB answers 503 | No healthy target yet: instances need about 4 minutes after launch |
| `BucketNotEmpty` on destroy | Run `scripts/empty-bucket.ps1`, then `terraform destroy` again |
| `docker login` returns 400 in Windows PowerShell 5.1 | Pipe through cmd: `cmd /c "aws ecr get-login-password ... \| docker login --password-stdin ..."` |
| `Invalid -chdir option` in PowerShell 5.1 | Quote it: `terraform '-chdir=../..' ...` |
| Plan shows a change right after apply | Read it: a value AWS normalises differently (e.g. parameter `apply_method`) must match in code |

## Tests

The nine CDC §22 tests (format, validation, plan, web access, distribution, outage, Auto Scaling,
database security, destruction) and their evidence are in [docs/tests/](docs/tests/).

## License

[MIT](LICENSE)
