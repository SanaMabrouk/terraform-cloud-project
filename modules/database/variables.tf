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

variable "db_subnet_ids" {
  description = "Private database subnets, at least two in different AZs (network module output)."
  type        = list(string)

  validation {
    condition     = length(var.db_subnet_ids) >= 2
    error_message = "An RDS subnet group needs at least two subnets in different Availability Zones."
  }
}

variable "db_security_group_id" {
  description = "Security group of the database (security module output)."
  type        = string
}

variable "engine_version" {
  description = "PostgreSQL version (same as the local Docker database)."
  type        = string
  default     = "16.16"

  validation {
    condition     = startswith(var.engine_version, "16.")
    error_message = "engine_version must be a PostgreSQL 16 version (the parameter group family is postgres16)."
  }
}

variable "instance_class" {
  description = "RDS instance class."
  type        = string
  default     = "db.t3.micro"

  validation {
    condition     = startswith(var.instance_class, "db.")
    error_message = "instance_class must be an RDS class, for example db.t3.micro."
  }
}

variable "allocated_storage" {
  description = "Storage in GiB (gp3)."
  type        = number
  default     = 20

  validation {
    condition     = var.allocated_storage >= 20 && var.allocated_storage <= 100
    error_message = "allocated_storage must be between 20 and 100 GiB."
  }
}

variable "db_name" {
  description = "Name of the application database (the app's default is phones)."
  type        = string
  default     = "phones"

  validation {
    condition     = can(regex("^[a-z][a-z0-9_]{0,62}$", var.db_name))
    error_message = "db_name must start with a letter and contain only lowercase letters, digits or underscores."
  }
}

variable "master_username" {
  description = "Master user name. Its password is generated and stored by RDS in Secrets Manager."
  type        = string
  default     = "phonehub"

  validation {
    condition     = can(regex("^[a-z][a-z0-9_]{0,15}$", var.master_username)) && !contains(["postgres", "admin", "rdsadmin"], var.master_username)
    error_message = "master_username must be 1-16 lowercase characters and not a reserved name (postgres, admin, rdsadmin)."
  }
}

variable "multi_az" {
  description = "Synchronous standby in a second AZ (prod). false in dev and test to halve the cost."
  type        = bool
  default     = false
}

variable "backup_retention_days" {
  description = "Days of automated backups (0 disables them)."
  type        = number
  default     = 7

  validation {
    condition     = var.backup_retention_days >= 0 && var.backup_retention_days <= 35
    error_message = "backup_retention_days must be between 0 and 35."
  }
}

variable "skip_final_snapshot" {
  description = "Delete without a final snapshot. true only in environments destroyed after each session."
  type        = bool
  default     = false
}

variable "deletion_protection" {
  description = "Refuse to delete the database (prod)."
  type        = bool
  default     = false
}

variable "admin_email" {
  description = "E-mail of the store's first admin account (not a secret; its password is generated)."
  type        = string

  validation {
    condition     = can(regex("^[^@\\s]+@[^@\\s]+$", var.admin_email))
    error_message = "admin_email must be an e-mail address."
  }
}

variable "secret_recovery_window_days" {
  description = "Days a deleted secret can be restored. 0 deletes immediately, so the next apply can recreate a secret with the same name (dev)."
  type        = number
  default     = 7

  validation {
    condition     = var.secret_recovery_window_days == 0 || (var.secret_recovery_window_days >= 7 && var.secret_recovery_window_days <= 30)
    error_message = "secret_recovery_window_days must be 0 or between 7 and 30."
  }
}

variable "restore_from_latest_snapshot" {
  description = "Create the database from the most recent final snapshot of this environment, so data survives destroy and apply. false for the very first apply, when no snapshot exists yet."
  type        = bool
  default     = false
}