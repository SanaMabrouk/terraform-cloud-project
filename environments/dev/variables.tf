variable "aws_region" {
  description = "AWS region of the environment."
  type        = string

  validation {
    condition     = can(regex("^[a-z]{2}-[a-z]+-[0-9]$", var.aws_region))
    error_message = "aws_region must look like us-east-1."
  }
}

variable "project_name" {
  description = "Naming prefix (<project>-<environment>-<resource>)."
  type        = string
}

variable "environment" {
  description = "Environment name."
  type        = string

  validation {
    condition     = contains(["dev", "test", "prod"], var.environment)
    error_message = "environment must be dev, test or prod."
  }
}

variable "owner" {
  description = "Owner tag: person or team responsible for the resources."
  type        = string

  validation {
    condition     = length(trimspace(var.owner)) > 0
    error_message = "owner must not be empty."
  }
}

variable "vpc_cidr" {
  description = "IPv4 CIDR block of the VPC."
  type        = string
}

variable "azs" {
  description = "Availability Zones used by the environment."
  type        = list(string)
}

variable "public_subnet_cidrs" {
  description = "Public subnet CIDRs, one per AZ."
  type        = list(string)
}

variable "app_subnet_cidrs" {
  description = "Private application subnet CIDRs, one per AZ."
  type        = list(string)
}

variable "db_subnet_cidrs" {
  description = "Private database subnet CIDRs, one per AZ."
  type        = list(string)
}

variable "single_nat_gateway" {
  description = "One shared NAT gateway (true) or one per AZ (false)."
  type        = bool
}
#Security group outputs for the load balancer, application instances, and database are defined in modules/security/outputs.tf. The instance profile name output is conditional based on whether IAM roles are created or an existing instance profile is used.
variable "create_iam_roles" {
  description = "Create the least-privilege instance role (false in the AWS Academy Learner Lab)."
  type        = bool
}

variable "existing_instance_profile_name" {
  description = "Instance profile used when create_iam_roles is false."
  type        = string
}


variable "db_instance_class" {
  description = "RDS instance class (CDC §18)."
  type        = string
}

variable "db_multi_az" {
  description = "Standby database in a second AZ."
  type        = bool
}

variable "admin_email" {
  description = "E-mail of the store's first admin account."
  type        = string
}

variable "db_restore_from_snapshot" {
  description = "Restore the database from the last final snapshot (true from the second session on)."
  type        = bool
}

variable "instance_type" {
  description = "EC2 instance type (CDC §18)."
  type        = string
}

variable "min_size" {
  description = "Minimum number of instances (CDC §18)."
  type        = number
}

variable "max_size" {
  description = "Maximum number of instances (CDC §18)."
  type        = number
}

variable "image_tag" {
  description = "Application image to run: git commit SHA (the pipeline overrides it with -var)."
  type        = string
}