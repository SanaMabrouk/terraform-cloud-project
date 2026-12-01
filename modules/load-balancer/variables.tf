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
  description = "VPC of the target group (network module output)."
  type        = string
}

variable "public_subnet_ids" {
  description = "Public subnets of the load balancer, at least two in different AZs (network module output)."
  type        = list(string)

  validation {
    condition     = length(var.public_subnet_ids) >= 2
    error_message = "An Application Load Balancer needs at least two subnets in different Availability Zones."
  }
}

variable "alb_security_group_id" {
  description = "Security group of the load balancer (security module output)."
  type        = string
}

variable "app_port" {
  description = "Port the application listens on in the instances."
  type        = number
  default     = 3000
}

variable "health_check_path" {
  description = "Path the target group calls to decide whether an instance is healthy. It must not depend on the database."
  type        = string
  default     = "/api/health"

  validation {
    condition     = startswith(var.health_check_path, "/")
    error_message = "health_check_path must start with /."
  }
}

variable "deregistration_delay" {
  description = "Seconds the load balancer lets in-flight requests finish before removing an instance."
  type        = number
  default     = 30

  validation {
    condition     = var.deregistration_delay >= 0 && var.deregistration_delay <= 3600
    error_message = "deregistration_delay must be between 0 and 3600 seconds."
  }
}

variable "access_logs_bucket" {
  description = "Bucket receiving the access logs (storage module output). null disables access logs."
  type        = string
  default     = null
}

variable "access_logs_prefix" {
  description = "Folder of the bucket for the access logs (storage module output)."
  type        = string
  default     = "alb"
}

variable "enable_deletion_protection" {
  description = "Refuse to delete the load balancer. Keep false in environments destroyed after each session."
  type        = bool
  default     = false
}