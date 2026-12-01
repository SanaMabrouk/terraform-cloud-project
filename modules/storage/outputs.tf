output "bucket_name" {
  description = "Name of the bucket (empty-bucket script, console)."
  value       = awscc_s3_bucket.this.bucket_name
}

output "bucket_arn" {
  description = "ARN of the bucket."
  value       = awscc_s3_bucket.this.arn
}

output "alb_log_prefix" {
  description = "Prefix the load balancer must use for its access logs."
  value       = var.alb_log_prefix
}