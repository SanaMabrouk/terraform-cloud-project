output "alb_dns_name" {
  description = "Public DNS name of the load balancer."
  value       = aws_lb.this.dns_name
}

output "alb_url" {
  description = "URL of the application (CDC §9: working load balancer URL)."
  value       = "http://${aws_lb.this.dns_name}"
}

output "target_group_arn" {
  description = "Target group the Auto Scaling Group registers its instances in (compute module)."
  value       = aws_lb_target_group.app.arn
}