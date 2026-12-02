locals {
  # CDC §15: tags common to every resource, applied by the provider's default_tags.
  common_tags = {
    Project     = var.project_name
    Environment = var.environment
    Owner       = var.owner
    ManagedBy   = "Terraform"
  }
}

module "network" {
  source = "../../modules/network"

  project_name        = var.project_name
  environment         = var.environment
  vpc_cidr            = var.vpc_cidr
  azs                 = var.azs
  public_subnet_cidrs = var.public_subnet_cidrs
  app_subnet_cidrs    = var.app_subnet_cidrs
  db_subnet_cidrs     = var.db_subnet_cidrs
  single_nat_gateway  = var.single_nat_gateway
}

module "security" {
  source = "../../modules/security"

  project_name = var.project_name
  environment  = var.environment
  vpc_id       = module.network.vpc_id

  create_iam_roles               = var.create_iam_roles
  existing_instance_profile_name = var.existing_instance_profile_name
}

module "storage" {
  source = "../../modules/storage"

  project_name = var.project_name
  environment  = var.environment
  tags         = local.common_tags
}

module "load_balancer" {
  source = "../../modules/load-balancer"

  project_name          = var.project_name
  environment           = var.environment
  vpc_id                = module.network.vpc_id
  public_subnet_ids     = module.network.public_subnet_ids
  alb_security_group_id = module.security.alb_security_group_id
  access_logs_bucket    = module.storage.bucket_name
  access_logs_prefix    = module.storage.alb_log_prefix
}


module "database" {
  source = "../../modules/database"

  project_name         = var.project_name
  environment          = var.environment
  db_subnet_ids        = module.network.db_subnet_ids
  db_security_group_id = module.security.db_security_group_id
  instance_class       = var.db_instance_class
  multi_az             = var.db_multi_az
  admin_email          = var.admin_email

  # Prod: a week of automated backups, a final snapshot at deletion and a 7-day recovery
  # window for a deleted secret. deletion_protection stays false only because the lab
  # environment must remain destroyable; outside the lab it is true.
  backup_retention_days        = 7
  skip_final_snapshot          = false
  restore_from_latest_snapshot = var.db_restore_from_snapshot
  secret_recovery_window_days  = 7
}

module "compute" {
  source = "../../modules/compute"

  project_name          = var.project_name
  environment           = var.environment
  tags                  = local.common_tags
  app_subnet_ids        = module.network.app_subnet_ids
  app_security_group_id = module.security.app_security_group_id
  instance_profile_name = module.security.instance_profile_name
  target_group_arn      = module.load_balancer.target_group_arn
  instance_type         = var.instance_type
  min_size              = var.min_size
  max_size              = var.max_size
  image_tag             = var.image_tag
  db_host               = module.database.db_address
  db_port               = module.database.db_port
  db_name               = module.database.db_name
  db_secret_arn         = module.database.db_secret_arn
  admin_secret_arn      = module.database.admin_secret_arn
}