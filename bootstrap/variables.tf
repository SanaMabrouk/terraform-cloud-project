variable "aws_region" {
  description = "AWS region of the shared resources. AWS Academy Learner Lab allows us-east-1 and us-west-2."
  type        = string
  default     = "us-east-1"

  validation {
    condition     = can(regex("^[a-z]{2}-[a-z]+-[0-9]$", var.aws_region))
    error_message = "aws_region must look like us-east-1."
  }
}

variable "project_name" {
  description = "Naming prefix of every resource (<project>-<environment>-<resource>, CDC §12)."
  type        = string
  default     = "phonehub"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{2,19}$", var.project_name))
    error_message = "project_name: 3 to 20 characters, lowercase letters, digits and hyphens, starting with a letter."
  }
}

variable "owner" {
  description = "Person or team responsible for the resources (Owner tag, CDC §12)."
  type        = string

  validation {
    condition     = length(trimspace(var.owner)) > 0 && length(var.owner) <= 64
    error_message = "owner is required (max 64 characters)."
  }
}

variable "noncurrent_state_retention_days" {
  description = "How long old versions of the state files are kept (recovery after a bad apply)."
  type        = number
  default     = 90

  validation {
    condition     = var.noncurrent_state_retention_days >= 7 && var.noncurrent_state_retention_days <= 365
    error_message = "Keep old state versions between 7 and 365 days."
  }
}

variable "ecr_images_to_keep" {
  description = "Number of application images kept in ECR (older ones are deleted)."
  type        = number
  default     = 10

  validation {
    condition     = var.ecr_images_to_keep >= 3 && var.ecr_images_to_keep <= 100
    error_message = "Keep between 3 and 100 images."
  }
}
