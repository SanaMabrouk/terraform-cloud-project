output "vpc_id" {
  description = "ID of the VPC (security groups, target group)."
  value       = aws_vpc.this.id
}

output "vpc_cidr_block" {
  description = "CIDR block of the VPC."
  value       = aws_vpc.this.cidr_block
}

output "public_subnet_ids" {
  description = "Public subnet IDs, in the order of azs (load balancer)."
  value       = [for az in var.azs : aws_subnet.public[az].id]
}

output "app_subnet_ids" {
  description = "Private application subnet IDs, in the order of azs (Auto Scaling Group)."
  value       = [for az in var.azs : aws_subnet.app[az].id]
}

output "db_subnet_ids" {
  description = "Private database subnet IDs, in the order of azs (RDS subnet group)."
  value       = [for az in var.azs : aws_subnet.db[az].id]
}

output "nat_public_ips" {
  description = "Public IPs the private instances use for outbound traffic."
  value       = [for az in local.nat_azs : aws_eip.nat[az].public_ip]
}