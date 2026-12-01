output "state_bucket_name" {
  description = "Name of the S3 bucket holding the Terraform state of every environment."
  value       = awscc_s3_bucket.state.bucket_name
}

output "ecr_repository_url" {
  description = "URL of the ECR repository to push the application image to."
  value       = aws_ecr_repository.app.repository_url
}

output "aws_region" {
  description = "Region of the shared resources."
  value       = var.aws_region
}

# Ready-to-use backend block for the bootstrap state migration.
output "backend_hcl" {
  description = "Backend block that moves the bootstrap state into the state bucket."

  value = <<-EOT
    terraform {
      backend "s3" {
        bucket       = "${awscc_s3_bucket.state.bucket_name}"
        key          = "bootstrap/terraform.tfstate"
        region       = "${var.aws_region}"
        encrypt      = true
        use_lockfile = true
      }
    }
  EOT
}