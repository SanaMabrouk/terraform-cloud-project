output "vpc_id" {
  description = "ID of the dev VPC."
  value       = module.network.vpc_id
}

output "public_subnet_ids" {
  description = "Public subnets (load balancer)."
  value       = module.network.public_subnet_ids
}

output "app_subnet_ids" {
  description = "Private application subnets (instances)."
  value       = module.network.app_subnet_ids
}

output "db_subnet_ids" {
  description = "Private database subnets (RDS)."
  value       = module.network.db_subnet_ids
}

output "nat_public_ips" {
  description = "Outbound public IP of the private instances."
  value       = module.network.nat_public_ips
}