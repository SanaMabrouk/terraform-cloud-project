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
  description = "Tags of the bucket. The awscc provider does not apply the aws provider's default_tags, so the common tags are passed explicitly."
  type        = map(string)
  default     = {}
}

variable "alb_log_prefix" {
  description = "Folder of the bucket where the load balancer writes its access logs."
  type        = string
  default     = "alb"

  validation {
    condition     = can(regex("^[a-z0-9-]+$", var.alb_log_prefix))
    error_message = "alb_log_prefix must contain only lowercase letters, digits or hyphens (no slash)."
  }
}

variable "log_retention_days" {
  description = "Days after which log files are deleted."
  type        = number
  default     = 30

  validation {
    condition     = var.log_retention_days >= 1 && var.log_retention_days <= 365
    error_message = "log_retention_days must be between 1 and 365."
  }
}

variable "noncurrent_version_retention_days" {
  description = "Days an overwritten or deleted version is kept before being removed."
  type        = number
  default     = 7

  validation {
    condition     = var.noncurrent_version_retention_days >= 1 && var.noncurrent_version_retention_days <= 365
    error_message = "noncurrent_version_retention_days must be between 1 and 365."
  }
}