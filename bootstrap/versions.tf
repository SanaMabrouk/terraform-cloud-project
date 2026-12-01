# Terraform and provider constraints (CDC §13, §14).
terraform {
  # >= 1.10 is required for S3 native state locking (use_lockfile), used by every environment.
  required_version = ">= 1.10.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}

provider "aws" {
  region = var.aws_region

  # Mandatory tags (CDC §12) added automatically to every resource that supports tags.
  default_tags {
    tags = local.common_tags
  }
}

provider "awscc" {
  region = var.aws_region
}
