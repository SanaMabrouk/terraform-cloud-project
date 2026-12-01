# Dev values (CDC §7, §17). No secret belongs in this file: it is committed.
aws_region   = "us-east-1"
project_name = "phonehub"
environment  = "dev"
owner        = "Sana"

vpc_cidr            = "10.20.0.0/16"
azs                 = ["us-east-1a", "us-east-1b"]
public_subnet_cidrs = ["10.20.1.0/24", "10.20.2.0/24"]
app_subnet_cidrs    = ["10.20.11.0/24", "10.20.12.0/24"]
db_subnet_cidrs     = ["10.20.21.0/24", "10.20.22.0/24"]

# Dev: one shared NAT gateway (cost). Prod sets false: one per AZ.
single_nat_gateway = true


# AWS Academy Learner Lab: creating IAM roles is forbidden, the provided profile is used
# (docs/lab-capabilities.md). Outside the lab: true.
create_iam_roles               = false
existing_instance_profile_name = "LabInstanceProfile"


# Database (dev: smallest class, single AZ).
db_instance_class = "db.t3.micro"
db_multi_az       = false
admin_email       = "admin@phonehub.example"

# false only for the very first apply (no snapshot yet); true afterwards.
db_restore_from_snapshot = false

# Compute (CDC §18).
instance_type = "t3.micro"
min_size      = 2
max_size      = 4
image_tag     = "a0155179de82cfd5eec9d1880806865d86eda5af"