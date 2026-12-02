output "vpc_id" {
  description = "ID of the environment's VPC."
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

#Secuity 
output "alb_security_group_id" {
  description = "Security group of the load balancer."
  value       = module.security.alb_security_group_id
}

output "app_security_group_id" {
  description = "Security group of the application instances."
  value       = module.security.app_security_group_id
}

output "db_security_group_id" {
  description = "Security group of the database."
  value       = module.security.db_security_group_id
}

output "logs_bucket_name" {
  description = "Bucket of the load balancer access logs (empty it before terraform destroy)."
  value       = module.storage.bucket_name
}

output "alb_url" {
  description = "URL of the application."
  value       = module.load_balancer.alb_url
}


output "db_address" {
  description = "Database host name (private: resolvable only inside the VPC)."
  value       = module.database.db_address
}

output "admin_secret_arn" {
  description = "Secret of the first admin account (read it to sign in to /admin)."
  value       = module.database.admin_secret_arn
}

output "asg_name" {
  description = "Auto Scaling Group of the application."
  value       = module.compute.asg_name
}

output "image" {
  description = "Image the instances run."
  value       = module.compute.image
}