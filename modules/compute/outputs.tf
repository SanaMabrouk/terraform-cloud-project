output "asg_name" {
  description = "Name of the Auto Scaling Group (scaling and outage tests)."
  value       = aws_autoscaling_group.app.name
}

output "image" {
  description = "Image the instances run."
  value       = local.image
}
