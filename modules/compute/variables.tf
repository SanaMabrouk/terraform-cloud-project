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

variable "tags" {
  description = "Common tags for the instances, their volumes and the Auto Scaling Group (the provider's default_tags do not reach them)."
  type        = map(string)
  default     = {}
}

# ------------------------------------------------------------------ Placement ----------
variable "app_subnet_ids" {
  description = "Private application subnets, one per AZ (network module output)."
  type        = list(string)

  validation {
    condition     = length(var.app_subnet_ids) >= 2
    error_message = "At least two application subnets in different AZs are required (high availability)."
  }
}

variable "app_security_group_id" {
  description = "Security group of the instances (security module output)."
  type        = string
}

variable "instance_profile_name" {
  description = "Instance profile of the instances (security module output)."
  type        = string
}

variable "target_group_arn" {
  description = "Target group the instances register in (load-balancer module output)."
  type        = string
}

# ------------------------------------------------------------------- Capacity ----------
variable "instance_type" {
  description = "EC2 instance type (CDC §18)."
  type        = string
  default     = "t3.micro"

  validation {
    condition     = can(regex("^t3\\.(micro|small|medium)$", var.instance_type))
    error_message = "instance_type must be t3.micro, t3.small or t3.medium (x86_64, like the image)."
  }
}

variable "min_size" {
  description = "Minimum number of instances (CDC §18: 2, one per AZ)."
  type        = number
  default     = 2

  validation {
    condition     = var.min_size >= 2
    error_message = "min_size must be at least 2 so that the loss of one instance or one AZ keeps the service up."
  }
}

variable "max_size" {
  description = "Maximum number of instances (CDC §18: 4)."
  type        = number
  default     = 4

  validation {
    condition     = var.max_size >= var.min_size && var.max_size <= 6
    error_message = "max_size must be between min_size and 6."
  }
}

variable "cpu_target_percent" {
  description = "Average CPU the scaling policy keeps the group at, by adding or removing instances."
  type        = number
  default     = 50

  validation {
    condition     = var.cpu_target_percent >= 10 && var.cpu_target_percent <= 90
    error_message = "cpu_target_percent must be between 10 and 90."
  }
}

variable "health_check_grace_period" {
  description = "Seconds after launch before failed health checks count (Docker install and image pull)."
  type        = number
  default     = 300
}

variable "root_volume_size" {
  description = "Root disk size in GiB (operating system, Docker and the image)."
  type        = number
  default     = 10
}

# ---------------------------------------------------------------- Application ----------
variable "ecr_repository_name" {
  description = "ECR repository of the application image (created by bootstrap/)."
  type        = string
  default     = "phonehub/webapp"
}

variable "image_tag" {
  description = "Image tag to run: the git commit SHA it was built from (tags are immutable)."
  type        = string

  validation {
    condition     = can(regex("^[0-9a-f]{7,40}$", var.image_tag))
    error_message = "image_tag must be a git commit SHA (7 to 40 hexadecimal characters), never latest."
  }
}

variable "app_port" {
  description = "Port of the application on the instance (target group port)."
  type        = number
  default     = 3000
}

variable "db_host" {
  description = "Database host name (database module output)."
  type        = string
}

variable "db_port" {
  description = "Database port (database module output)."
  type        = number
}

variable "db_name" {
  description = "Application database name (database module output)."
  type        = string
}

variable "db_secret_arn" {
  description = "Secret of the database credentials, managed by RDS (database module output)."
  type        = string
}

variable "admin_secret_arn" {
  description = "Secret of the first admin account (database module output)."
  type        = string
}
