# Bootstrap: remote state backend and image registry

Creates, **once**, the shared resources every environment depends on (CDC §16 "Bootstrap"):

| Resource | Name | Purpose |
|---|---|---|
| S3 bucket | `phonehub-tfstate-<random>` | Terraform state of `bootstrap/`, `dev/`, `test/`, `prod/` (one key each) |
| ECR repository | `phonehub/webapp` | Docker image of the application |

Run it before any environment. Never destroy it while an environment exists.

## Why a separate configuration

The environments store their state in the S3 bucket, so the bucket must exist **before** their
`terraform init`. That is a chicken-and-egg problem: this small configuration creates the bucket
with a **local** state first, then **migrates its own state into the bucket** it just created.
Nothing is created by hand in the console, so everything stays reproducible.

## Security and reliability choices

| Setting | Why | CDC |
|---|---|---|
| Versioning enabled | Every state write keeps the previous version: a corrupted state can be restored | §16.1 |
| Encryption at rest (SSE-S3, AES-256) | State files can contain sensitive values | §8, §16.1 |
| Public access block (4 settings) | The bucket can never become public, even by mistake | §8 |
| Bucket policy: deny non-HTTPS | Encryption in transit enforced | §8 |
| ACLs disabled (`BucketOwnerEnforced`) | Access controlled only by IAM and the policy | §8 |
| `use_lockfile = true` (S3 native lock) | Two runs can't modify the same state at once. No DynamoDB table needed (Terraform ≥ 1.10) | §16.1 |
| One key per environment (`dev/…`, `test/…`, `prod/…`) | Separate states: a mistake in dev can't touch prod | §16.1, §17.1 |
| `prevent_destroy` on the bucket | Terraform refuses to delete it | §16 |
| Old versions expire after 90 days | Recovery window without unlimited storage cost | §5 costs |
| Random name suffix | Bucket names are global; the suffix avoids exposing the account number in this public repo | |
| ECR `IMMUTABLE` tags | An image tag (the commit SHA) can't be overwritten: the image tested in dev is the one promoted to prod | §19 |
| ECR scan on push | Free basic vulnerability scan of each image | §8 |
| ECR lifecycle policy | Keeps the last 10 images, untagged ones 1 day: limits storage cost | §5 costs |

Encryption uses SSE-S3 (no extra cost). A customer-managed KMS key (about $1/month) would add a
key policy and audit of every decryption: documented upgrade.

### AWS Academy Learner Lab note

The GitHub OIDC identity provider and its IAM role (the preferred pipeline authentication, CDC
§19.3) are **not** created here: the lab forbids creating IAM roles and identity providers. The
pipeline uses the lab's temporary keys stored as GitHub Environment secrets instead (the CDC's
fallback). See `docs/lab-capabilities.md`.

**Why `awscc_s3_bucket` and not `aws_s3_bucket`:** the lab's Service Control Policy denies
`s3:GetBucketObjectLockConfiguration`, which the classic `aws_s3_bucket` resource reads after
creating a bucket, so the apply failed. The state bucket uses the `awscc` provider (AWS Cloud
Control API) instead, with every setting declared inline: versioning, encryption, public access
block, ownership controls and lifecycle. The bucket policy stays an `aws_s3_bucket_policy` (that
API is allowed). Outside the lab, either resource works.

## Usage

Prerequisites: Terraform ≥ 1.10, AWS CLI signed in (`aws sts get-caller-identity` works).

```powershell
cd bootstrap
Copy-Item terraform.tfvars.example terraform.tfvars   # set owner (no secret in this file)
terraform fmt -check
terraform init
terraform validate
terraform plan -out tfplan
terraform apply tfplan
```

Then move this configuration's own state into the bucket:

```powershell
terraform output -raw backend_hcl | Set-Content -Encoding ascii backend.tf
terraform init -migrate-state        # answer "yes"
aws s3 ls "s3://$(terraform output -raw state_bucket_name)/bootstrap/"
```

`backend.tf` is committed: it contains no secret, only the bucket name and the key.

## Inputs

| Name | Type | Default | Description |
|---|---|---|---|
| `aws_region` | string | `us-east-1` | Region of the shared resources |
| `project_name` | string | `phonehub` | Naming prefix (3–20 lowercase characters) |
| `owner` | string | (required) | Owner tag |
| `noncurrent_state_retention_days` | number | `90` | Retention of old state versions (7–365) |
| `ecr_images_to_keep` | number | `10` | Images kept in ECR (3–100) |

## Outputs

| Name | Description |
|---|---|
| `state_bucket_name` | Bucket used by every environment's `backend "s3"` block |
| `ecr_repository_url` | Where the pipeline pushes the application image |
| `aws_region` | Region of the shared resources |
| `backend_hcl` | Backend block for the bootstrap state migration |

## Cost

S3: a few KB of state, negligible. ECR: about $0.10 per GB-month of images; 10 images of about
100 MB compressed ≈ $0.10/month. No hourly cost.

## Destroying (end of the project only)

Destroy every environment first. Then remove `prevent_destroy`, migrate the state back to local
(`terraform init -migrate-state` after deleting `backend.tf`), empty the bucket (all versions) and
run `terraform destroy`.
