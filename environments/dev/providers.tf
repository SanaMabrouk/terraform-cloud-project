provider "aws" {
  region = var.aws_region

  # The four tags required by CDC §12, added to every resource of every module.
  default_tags {
    tags = local.common_tags
  }
}