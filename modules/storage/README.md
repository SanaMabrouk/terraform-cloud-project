# Module `storage`

S3 bucket of one environment (CDC §5, §8, §20). It receives the access logs of the
Application Load Balancer under the `alb/` prefix.

| Setting | Value | Why |
|---|---|---|
| Versioning | Enabled | A deleted or overwritten log can be recovered |
| Encryption | SSE-S3 (AES-256) | The encryption supported by load balancer access logs |
| Public access block | 4 settings `true` | The bucket can never become public |
| Object ownership | `BucketOwnerEnforced` (ACLs disabled) | Access is controlled by IAM and the bucket policy only |
| Lifecycle | Logs deleted after 30 days, old versions after 7, incomplete uploads after 7 | Bounded storage cost |
| Bucket policy | Deny non-HTTPS requests; only the regional ELB service account may write, only under `alb/AWSLogs/<account>/` | Encryption in transit, least privilege |

## Why `awscc_s3_bucket`

The AWS Academy Learner Lab denies `s3:GetBucketObjectLockConfiguration`, which the classic
`aws_s3_bucket` resource reads after every create and refresh. The Cloud Control resource does
not, so every setting is declared inline. The awscc provider does not apply the aws provider's
`default_tags`: the common tags are passed through the `tags` variable.

## Destroying

A bucket that still holds objects cannot be deleted, and `awscc_s3_bucket` has no
`force_destroy`. Empty it first (every version), then destroy:

```powershell
./scripts/empty-bucket.ps1 -Bucket (terraform output -raw logs_bucket_name)
terraform destroy
```

If the load balancer wrote a last log in between, `destroy` stops on the bucket only: run the
script again, then `terraform destroy` again.

## Usage

```hcl
module "storage" {
  source = "../../modules/storage"

  project_name = "phonehub"
  environment  = "dev"
  tags         = local.common_tags
}
```

## Inputs

| Name | Type | Default | Description |
|---|---|---|---|
| `project_name` | string | (required) | Naming prefix |
| `environment` | string | (required) | `dev`, `test` or `prod` |
| `tags` | map(string) | `{}` | Tags of the bucket |
| `alb_log_prefix` | string | `alb` | Folder of the load balancer logs |
| `log_retention_days` | number | `30` | Days before logs are deleted |
| `noncurrent_version_retention_days` | number | `7` | Days old versions are kept |

## Outputs

| Name | Description |
|---|---|
| `bucket_name` | Bucket name |
| `bucket_arn` | Bucket ARN |
| `alb_log_prefix` | Prefix for the load balancer access logs |

## Cost

About $0.023 per GB-month of logs; a demo environment produces a few MB. No hourly cost.