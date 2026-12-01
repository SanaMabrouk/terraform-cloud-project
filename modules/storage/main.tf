locals {
  name_prefix = "${var.project_name}-${var.environment}"

  # awscc expects tags as a list of {key, value}; Name added for the console.
  tags_list = [
    for k, v in merge(var.tags, { Name = "${local.name_prefix}-logs" }) : { key = k, value = v }
  ]
}

data "aws_caller_identity" "current" {}

# AWS account that operates the load balancers of this region: the only writer allowed
# for access logs (regions opened before August 2022, such as us-east-1, use this account).
data "aws_elb_service_account" "this" {}

# Bucket names are global: a random suffix avoids collisions and keeps the account
# number out of the name.
resource "random_id" "suffix" {
  byte_length = 4
}

# ------------------------------------------------------------------- Bucket ----------
# awscc_s3_bucket (Cloud Control API): the Learner Lab policy denies
# s3:GetBucketObjectLockConfiguration, which the classic aws_s3_bucket always reads.
resource "awscc_s3_bucket" "this" {
  bucket_name = "${local.name_prefix}-logs-${random_id.suffix.hex}"

  versioning_configuration = {
    status = "Enabled"
  }

  # SSE-S3: the encryption supported by load balancer access logs.
  bucket_encryption = {
    server_side_encryption_configuration = [{
      server_side_encryption_by_default = {
        sse_algorithm = "AES256"
      }
    }]
  }

  public_access_block_configuration = {
    block_public_acls       = true
    block_public_policy     = true
    ignore_public_acls      = true
    restrict_public_buckets = true
  }

  ownership_controls = {
    rules = [{
      object_ownership = "BucketOwnerEnforced"
    }]
  }

  lifecycle_configuration = {
    rules = [{
      id                 = "expire-logs"
      status             = "Enabled"
      expiration_in_days = var.log_retention_days
      noncurrent_version_expiration = {
        noncurrent_days = var.noncurrent_version_retention_days
      }
      abort_incomplete_multipart_upload = {
        days_after_initiation = 7
      }
    }]
  }

  tags = local.tags_list
}

# ------------------------------------------------------------------- Policy ----------
data "aws_iam_policy_document" "this" {
  # Encryption in transit: any request over plain HTTP is refused.
  statement {
    sid     = "DenyInsecureTransport"
    effect  = "Deny"
    actions = ["s3:*"]
    resources = [
      awscc_s3_bucket.this.arn,
      "${awscc_s3_bucket.this.arn}/*",
    ]

    principals {
      type        = "*"
      identifiers = ["*"]
    }

    condition {
      test     = "Bool"
      variable = "aws:SecureTransport"
      values   = ["false"]
    }
  }

  # Only the load balancer service may write, only under its prefix, only for this account.
  statement {
    sid       = "AllowAlbAccessLogs"
    effect    = "Allow"
    actions   = ["s3:PutObject"]
    resources = ["${awscc_s3_bucket.this.arn}/${var.alb_log_prefix}/AWSLogs/${data.aws_caller_identity.current.account_id}/*"]

    principals {
      type        = "AWS"
      identifiers = [data.aws_elb_service_account.this.arn]
    }
  }
}

resource "aws_s3_bucket_policy" "this" {
  bucket = awscc_s3_bucket.this.bucket_name
  policy = data.aws_iam_policy_document.this.json
}