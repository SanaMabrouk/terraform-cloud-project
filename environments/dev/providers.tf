provider "aws" {
  region = var.aws_region

  # The four tags required by CDC §12, added to every resource of every module.
  default_tags {
    tags = local.common_tags
  }
}

# Cloud Control provider (S3 buckets in the Learner Lab). It has no default_tags:
# modules receive local.common_tags explicitly.
provider "awscc" {
  region = var.aws_region
}