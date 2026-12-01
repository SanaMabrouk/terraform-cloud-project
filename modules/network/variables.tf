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

variable "vpc_cidr" {
  description = "IPv4 CIDR block of the VPC."
  type        = string
  default     = "10.20.0.0/16"

  validation {
    condition     = can(cidrnetmask(var.vpc_cidr))
    error_message = "vpc_cidr must be a valid IPv4 CIDR block, for example 10.20.0.0/16."
  }
}

variable "azs" {
  description = "Availability Zones to spread the subnets over (at least two, all offering the instance type)."
  type        = list(string)

  validation {
    condition     = length(var.azs) >= 2 && length(distinct(var.azs)) == length(var.azs)
    error_message = "azs must list at least two distinct Availability Zones."
  }
}

variable "public_subnet_cidrs" {
  description = "CIDR of each public subnet (load balancer, NAT gateway), one per AZ, in the same order as azs."
  type        = list(string)

  validation {
    condition     = length(var.public_subnet_cidrs) == length(var.azs) && alltrue([for c in var.public_subnet_cidrs : can(cidrnetmask(c))])
    error_message = "public_subnet_cidrs needs exactly one valid IPv4 CIDR per Availability Zone."
  }
}

variable "app_subnet_cidrs" {
  description = "CIDR of each private application subnet (EC2 instances), one per AZ, in the same order as azs."
  type        = list(string)

  validation {
    condition     = length(var.app_subnet_cidrs) == length(var.azs) && alltrue([for c in var.app_subnet_cidrs : can(cidrnetmask(c))])
    error_message = "app_subnet_cidrs needs exactly one valid IPv4 CIDR per Availability Zone."
  }
}

variable "db_subnet_cidrs" {
  description = "CIDR of each private database subnet (RDS, no internet route), one per AZ, in the same order as azs."
  type        = list(string)

  validation {
    condition     = length(var.db_subnet_cidrs) == length(var.azs) && alltrue([for c in var.db_subnet_cidrs : can(cidrnetmask(c))])
    error_message = "db_subnet_cidrs needs exactly one valid IPv4 CIDR per Availability Zone."
  }
}

variable "single_nat_gateway" {
  description = "true: one NAT gateway shared by every AZ (cheaper, dev/test). false: one NAT gateway per AZ (an AZ failure does not cut the others off, prod)."
  type        = bool
  default     = true
}

variable "enable_s3_gateway_endpoint" {
  description = "Send the S3 traffic of the application subnets (ECR image layers, OS packages) through a free gateway endpoint instead of the NAT gateway."
  type        = bool
  default     = true
}