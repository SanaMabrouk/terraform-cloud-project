variable "project_name" {
  description = "Project prefix used in resource names (<project>-<environment>-<resource>)."
  type        = string

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{2,19}$", var.project_name))
    error_message = "project_name must be 3-20 lowercase letters, digits or hyphens, starting with a letter."
  }
}

variable "environment" {
  description = "Environment name: dev, test or prod."
  type        = string

  validation {
    condition     = contains(["dev", "test", "prod"], var.environment)
    error_message = "environment must be dev, test or prod."
  }
}

variable "vpc_id" {
  description = "ID of the VPC the security groups belong to (network module output)."
  type        = string

  validation {
    condition     = startswith(var.vpc_id, "vpc-")
    error_message = "vpc_id must be a VPC ID (vpc-...)."
  }
}

variable "app_port" {
  description = "Port the application container listens on."
  type        = number
  default     = 3000

  validation {
    condition     = var.app_port >= 1024 && var.app_port <= 65535
    error_message = "app_port must be an unprivileged port (1024-65535)."
  }
}

variable "db_port" {
  description = "Port of the database engine (PostgreSQL: 5432)."
  type        = number
  default     = 5432
}

variable "enable_https" {
  description = "Open port 443 on the load balancer. Keep false while no TLS certificate is attached."
  type        = bool
  default     = false
}

variable "create_iam_roles" {
  description = "true: create the least-privilege instance role. false: use an existing instance profile (AWS Academy Learner Lab forbids creating roles)."
  type        = bool
  default     = false
}

variable "existing_instance_profile_name" {
  description = "Instance profile used when create_iam_roles is false."
  type        = string
  default     = "LabInstanceProfile"
}

variable "ecr_repository_arn" {
  description = "ARN of the ECR repository the instances pull from. Required when create_iam_roles is true."
  type        = string
  default     = null

  validation {
    condition     = !var.create_iam_roles || var.ecr_repository_arn != null
    error_message = "ecr_repository_arn is required when create_iam_roles is true."
  }
}

variable "secret_arns" {
  description = "Secrets Manager ARNs the instances may read (database credentials, first admin account)."
  type        = list(string)
  default     = []
}