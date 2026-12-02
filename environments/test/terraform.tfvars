# Test values (CDC §17: close to prod but reduced). No secret belongs in this file: it is committed.
aws_region   = "us-east-1"
project_name = "phonehub"
environment  = "test"
owner        = "Sana"

# Own address range per environment: no overlap if the VPCs are ever peered or connected.
vpc_cidr            = "10.30.0.0/16"
azs                 = ["us-east-1a", "us-east-1b"]
public_subnet_cidrs = ["10.30.1.0/24", "10.30.2.0/24"]
app_subnet_cidrs    = ["10.30.11.0/24", "10.30.12.0/24"]
db_subnet_cidrs     = ["10.30.21.0/24", "10.30.22.0/24"]

# Test: one shared NAT gateway (cost).
single_nat_gateway = true

# AWS Academy Learner Lab: creating IAM roles is forbidden, the provided profile is used.
create_iam_roles               = false
existing_instance_profile_name = "LabInstanceProfile"

# Database: same class as prod, single AZ.
db_instance_class        = "db.t3.micro"
db_multi_az              = false
admin_email              = "admin@phonehub.example"
db_restore_from_snapshot = false

# Compute (CDC §18).
instance_type = "t3.micro"
min_size      = 2
max_size      = 4
image_tag     = "a0155179de82cfd5eec9d1880806865d86eda5af"
