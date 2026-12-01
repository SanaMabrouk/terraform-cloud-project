output "bucket_name" {
  description = "Name of the bucket, available only once its policy exists (the load balancer checks it can write logs when it is created)."
  value       = awscc_s3_bucket.this.bucket_name

  depends_on = [aws_s3_bucket_policy.this]
}

output "bucket_arn" {
  description = "ARN of the bucket."
  value       = awscc_s3_bucket.this.arn
}

output "alb_log_prefix" {
  description = "Prefix the load balancer must use for its access logs."
  value       = var.alb_log_prefix
}