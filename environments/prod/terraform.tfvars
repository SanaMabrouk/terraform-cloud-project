# Prod values (CDC §17: final environment, manual approval required). No secret belongs
# in this file: it is committed.
aws_region   = "us-east-1"
project_name = "phonehub"
environment  = "prod"
owner        = "Sana"

# Own address range per environment: no overlap if the VPCs are ever peered or connected.
vpc_cidr            = "10.40.0.0/16"
azs                 = ["us-east-1a", "us-east-1b"]
public_subnet_cidrs = ["10.40.1.0/24", "10.40.2.0/24"]
app_subnet_cidrs    = ["10.40.11.0/24", "10.40.12.0/24"]
db_subnet_cidrs     = ["10.40.21.0/24", "10.40.22.0/24"]

# Prod: one NAT gateway per AZ, so the loss of an AZ does not cut the other one off.
single_nat_gateway = false

# AWS Academy Learner Lab: creating IAM roles is forbidden, the provided profile is used.
create_iam_roles               = false
existing_instance_profile_name = "LabInstanceProfile"

# Database: synchronous standby in the second AZ.
db_instance_class        = "db.t3.micro"
db_multi_az              = true
admin_email              = "admin@phonehub.example"
db_restore_from_snapshot = false

# Compute (CDC §18): same image as the one validated in dev and test.
instance_type = "t3.micro"
min_size      = 2
max_size      = 4
image_tag     = "a0155179de82cfd5eec9d1880806865d86eda5af"
