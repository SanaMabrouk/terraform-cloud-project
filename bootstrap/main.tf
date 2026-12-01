
# ============================================================
# BOOTSTRAP - Shared infrastructure
# ============================================================
# CDC §16 - Remote backend and bootstrap
#
# Creates:
#   1. S3 bucket for Terraform state (dev, test, prod).
#   2. ECR repository for the application's Docker images.
#
# Bootstrap state starts locally and is later migrated to S3.
# ============================================================


# ============================================================
# COMMON TAGS
# ============================================================

locals {
  common_tags = {
    Project     = var.project_name
    Environment = "shared"
    Owner       = var.owner
    ManagedBy   = "Terraform"
  }

  # AWSCC requires tags as a list of key/value objects.
  common_tags_list = [
    for k, v in local.common_tags : {
      key   = k
      value = v
    }
  ]
}


# ============================================================
# RANDOM SUFFIX
# ============================================================

# S3 bucket names must be globally unique.
resource "random_id" "suffix" {
  byte_length = 4
}


# ============================================================
# S3 REMOTE STATE BUCKET
# ============================================================

# AWSCC is used instead of aws_s3_bucket because AWS Academy
# Learner Lab denies s3:GetBucketObjectLockConfiguration.
#
# AWSCC uses the AWS Cloud Control API as an alternative
# resource management mechanism.

resource "awscc_s3_bucket" "state" {
  bucket_name = "${var.project_name}-tfstate-${random_id.suffix.hex}"

  # Protection 1: Versioning
  # Keeps previous versions of Terraform state files.
  versioning_configuration = {
    status = "Enabled"
  }

  # Protection 2: Encryption at rest
  bucket_encryption = {
    server_side_encryption_configuration = [{
      server_side_encryption_by_default = {
        sse_algorithm = "AES256"
      }
    }]
  }

  # Protection 3: Block public access
  public_access_block_configuration = {
    block_public_acls       = true
    block_public_policy     = true
    ignore_public_acls      = true
    restrict_public_buckets = true
  }

  # Protection 4: Disable ACLs
  ownership_controls = {
    rules = [{
      object_ownership = "BucketOwnerEnforced"
    }]
  }

  # Automatic cleanup of old state versions
  lifecycle_configuration = {
    rules = [{
      id     = "expire-old-state-versions"
      status = "Enabled"

      noncurrent_version_expiration = {
        noncurrent_days = var.noncurrent_state_retention_days
      }

      abort_incomplete_multipart_upload = {
        days_after_initiation = 7
      }
    }]
  }

  tags = local.common_tags_list

  # Protection 5: Prevent accidental Terraform destruction
  lifecycle {
    prevent_destroy = true
  }
}


# ============================================================
# S3 HTTPS-ONLY SECURITY POLICY
# ============================================================

# Protection 6: Encryption in transit
# Reject all requests that do not use HTTPS.

data "aws_iam_policy_document" "state_tls_only" {
  statement {
    sid     = "DenyInsecureTransport"
    effect  = "Deny"
    actions = ["s3:*"]

    resources = [
      awscc_s3_bucket.state.arn,
      "${awscc_s3_bucket.state.arn}/*",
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
}


# Attach the HTTPS-only policy to the S3 bucket.

resource "aws_s3_bucket_policy" "state" {
  bucket = awscc_s3_bucket.state.bucket_name
  policy = data.aws_iam_policy_document.state_tls_only.json
}


# ============================================================
# AMAZON ECR REPOSITORY
# ============================================================

resource "aws_ecr_repository" "app" {
  name = "${var.project_name}/webapp"

  # Prevent existing image tags from being overwritten.
  # Build once, deploy the same image to dev, test and prod.
  image_tag_mutability = "IMMUTABLE"

  # Automatically scan pushed images for vulnerabilities.
  image_scanning_configuration {
    scan_on_push = true
  }

  # Encrypt Docker images at rest.
  encryption_configuration {
    encryption_type = "AES256"
  }
}


# ============================================================
# ECR LIFECYCLE POLICY
# ============================================================

# Automatically remove old images to control storage costs.

resource "aws_ecr_lifecycle_policy" "app" {
  repository = aws_ecr_repository.app.name

  policy = jsonencode({
    rules = [
      {
        rulePriority = 1
        description  = "Delete untagged images after 1 day"

        selection = {
          tagStatus   = "untagged"
          countType   = "sinceImagePushed"
          countUnit   = "days"
          countNumber = 1
        }

        action = {
          type = "expire"
        }
      },
      {
        rulePriority = 2
        description  = "Keep only the most recent images"

        selection = {
          tagStatus   = "any"
          countType   = "imageCountMoreThan"
          countNumber = var.ecr_images_to_keep
        }

        action = {
          type = "expire"
        }
      },
    ]
  })
}
