output "alb_security_group_id" {
  description = "Security group of the load balancer."
  value       = aws_security_group.alb.id
}

output "app_security_group_id" {
  description = "Security group of the application instances."
  value       = aws_security_group.app.id
}

output "db_security_group_id" {
  description = "Security group of the database."
  value       = aws_security_group.db.id
}

output "instance_profile_name" {
  description = "Instance profile for the launch template: the created one, or the existing one in the Learner Lab."
  value       = var.create_iam_roles ? aws_iam_instance_profile.app[0].name : var.existing_instance_profile_name
}