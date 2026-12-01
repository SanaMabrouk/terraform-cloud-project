# AWS Academy Learner Lab: capability checks (block 3A)

Date: 2026-11-29 · Account type: AWS Academy Learner Lab · Region: `us-east-1`

Before writing any Terraform, every AWS service the architecture needs was checked with a
**read-only** AWS CLI command. Nothing was created. Purpose: find a lab restriction in minutes
instead of in the middle of a `terraform apply`.

## Identity and region

| Check | Command | Result | Meaning |
|---|---|---|---|
| Caller identity | `aws sts get-caller-identity --query Arn --output text` | `arn:aws:sts::<account>:assumed-role/voclabs/<user>` | Temporary role credentials (about 4 h), no long-lived keys (CDC §19.3) |
| Region | `aws configure set region us-east-1` | `us-east-1` | The Learner Lab allows only `us-east-1` and `us-west-2` |
| Default VPC | `aws ec2 describe-vpcs --filters Name=is-default,Values=true` | exists | Account works normally. Not used: the project builds its own VPC `10.20.0.0/16` (CDC §7) |

Credentials are stored in `%USERPROFILE%\.aws\credentials`, outside the repository, and replaced at
every lab session.

## Service checks, one per part of the architecture

| # | Architecture part (CDC) | Command (`--query`) | Result | Verdict |
|---|---|---|---|---|
| 1 | VPC over at least 2 AZs (§5) | `ec2 describe-availability-zones` | `us-east-1a` to `us-east-1f` (6) | Allowed |
| 2 | IAM role for EC2 (§5, §8) | `iam get-instance-profile --instance-profile-name LabInstanceProfile` | `LabRole` | Allowed (provided role) |
| 3 | Launch template + ASG, `t3.micro` (§5, §18) | `ec2 describe-instance-type-offerings` (t3.micro) | 1a, 1b, 1c, 1d, 1f (not 1e) | Allowed |
| 4 | RDS PostgreSQL (§5) | `rds describe-db-engine-versions --engine postgres` (16.x) | 16.9 to 16.16 | Allowed |
| 5 | Secrets Manager (§8) | `secretsmanager list-secrets` | `0` | Allowed |
| 6 | Application Load Balancer (§5) | `elbv2 describe-load-balancers` | `0` | Allowed |
| 7 | S3: state backend + app bucket (§5, §16) | `s3api list-buckets` | `0` | Allowed |
| 8 | ECR: application image (§6) | `ecr describe-repositories` | `0` | Allowed |

All eight read-only checks passed. One restriction only appeared at `terraform apply` time (see below).
## Restriction found during block 3B (bootstrap apply)

| What happened | Cause | Fix |
|---|---|---|
| `aws_s3_bucket` (provider `hashicorp/aws` 5.100) created the bucket, then failed with `AccessDenied`; the bucket was left *tainted* | The lab's Service Control Policy explicitly denies `s3:GetBucketObjectLockConfiguration`, which this resource reads after every create and refresh | The bucket became an `awscc_s3_bucket` (provider `hashicorp/awscc`, AWS Cloud Control API), which does not read that setting. The existing bucket was kept: `terraform state rm`, then `terraform import`, with no deletion |

Lesson: a read-only check proves that a service is allowed, not that every API call a Terraform
resource makes is allowed. The application bucket (storage module) uses the same `awscc_s3_bucket`.

## Decisions taken from these results

| Decision | Reason |
|---|---|
| Region `us-east-1` | Allowed by the lab; most services and lowest prices of the two allowed regions |
| Availability Zones **`us-east-1a` and `us-east-1b`** | Both offer `t3.micro`. `us-east-1e` does not: an Auto Scaling Group placed there would fail to launch instances |
| RDS engine **PostgreSQL 16.16** | Latest 16.x in the region; same version as the local Docker database (16.16) |
| Passwords in **Secrets Manager** (DB master password managed by RDS, first admin account) | Service allowed: no fallback needed |
| EC2 instances use **`LabInstanceProfile` / `LabRole`** | The lab forbids creating IAM roles. The least-privilege role is still written in Terraform behind `create_iam_roles = false` and documented |
| Pipeline authentication with the lab's temporary keys stored as **GitHub Environment secrets** | GitHub OIDC needs an IAM identity provider and role, which the lab forbids. CDC §19.3 allows the CI/CD secret store as fallback |

## Lab constraints to respect in every session

- Sessions last about 4 hours: re-copy the keys into `%USERPROFILE%\.aws\credentials` (and into the
  GitHub secrets once the pipeline exists) at each new session.
- Run `terraform destroy` before ending a session: NAT Gateway and RDS keep consuming the lab credit.
- Note the lab credit at the start and end of each session for the cost estimate (CDC §5).
- Hide the account number and email in screenshots used in the report.

**Why `awscc_s3_bucket` and not `aws_s3_bucket`:** the lab's Service Control Policy denies
`s3:GetBucketObjectLockConfiguration`, which the classic `aws_s3_bucket` resource reads after
creating a bucket, so the apply failed. The state bucket uses the `awscc` provider (AWS Cloud
Control API) instead, with every setting declared inline: versioning, encryption, public access
block, ownership controls and lifecycle. The bucket policy stays an `aws_s3_bucket_policy` (that
API is allowed). Outside the lab, either resource works.