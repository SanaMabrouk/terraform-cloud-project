terraform {
  # >= 1.10: validations below compare several variables (1.9+), and the
  # environments use the S3 native lockfile (1.10+).
  required_version = ">= 1.10.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}