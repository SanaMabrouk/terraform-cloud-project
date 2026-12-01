locals {
  name_prefix = "${var.project_name}-${var.environment}"

  # One entry per AZ, keyed by the AZ name ("us-east-1a" => "10.20.1.0/24"):
  # adding or removing an AZ never renumbers or recreates the others.
  public_subnets = zipmap(var.azs, var.public_subnet_cidrs)
  app_subnets    = zipmap(var.azs, var.app_subnet_cidrs)
  db_subnets     = zipmap(var.azs, var.db_subnet_cidrs)

  # AZs that receive a NAT gateway: the first one only, or all of them.
  nat_azs = var.single_nat_gateway ? [var.azs[0]] : var.azs
}

data "aws_region" "current" {}

# ---------------------------------------------------------------- VPC ----------
resource "aws_vpc" "this" {
  cidr_block = var.vpc_cidr

  # Private DNS names for the RDS endpoint and the VPC endpoints.
  enable_dns_support   = true
  enable_dns_hostnames = true

  tags = { Name = "${local.name_prefix}-vpc" }
}

# AWS gives every VPC a default security group that allows traffic between its
# members. Managing it with no rule at all removes those rules: nothing can use it
# by mistake, every resource must use one of the explicit groups (security module).
resource "aws_default_security_group" "this" {
  vpc_id = aws_vpc.this.id
  tags   = { Name = "${local.name_prefix}-default-sg-unused" }
}

resource "aws_internet_gateway" "this" {
  vpc_id = aws_vpc.this.id
  tags   = { Name = "${local.name_prefix}-igw" }
}

# ------------------------------------------------------------ Subnets ----------
# Public: load balancer and NAT gateway. No automatic public IP: the ALB and the
# NAT gateway get their own addresses, and an instance started here by mistake
# stays unreachable.
resource "aws_subnet" "public" {
  for_each = local.public_subnets

  vpc_id                  = aws_vpc.this.id
  availability_zone       = each.key
  cidr_block              = each.value
  map_public_ip_on_launch = false

  tags = {
    Name = "${local.name_prefix}-public-${substr(each.key, -1, 1)}"
    Tier = "public"
  }
}

# Private application subnets: the EC2 instances of the Auto Scaling Group.
resource "aws_subnet" "app" {
  for_each = local.app_subnets

  vpc_id            = aws_vpc.this.id
  availability_zone = each.key
  cidr_block        = each.value

  tags = {
    Name = "${local.name_prefix}-app-${substr(each.key, -1, 1)}"
    Tier = "app"
  }
}

# Private database subnets: RDS only, no route to the internet at all.
resource "aws_subnet" "db" {
  for_each = local.db_subnets

  vpc_id            = aws_vpc.this.id
  availability_zone = each.key
  cidr_block        = each.value

  tags = {
    Name = "${local.name_prefix}-db-${substr(each.key, -1, 1)}"
    Tier = "db"
  }
}

# -------------------------------------------------- Controlled egress ----------
resource "aws_eip" "nat" {
  for_each = toset(local.nat_azs)

  domain = "vpc"
  tags   = { Name = "${local.name_prefix}-nat-eip-${substr(each.key, -1, 1)}" }
}

resource "aws_nat_gateway" "this" {
  for_each = toset(local.nat_azs)

  allocation_id = aws_eip.nat[each.key].id
  subnet_id     = aws_subnet.public[each.key].id
  tags          = { Name = "${local.name_prefix}-nat-${substr(each.key, -1, 1)}" }

  # Explicit on purpose: a NAT gateway only forwards traffic once the VPC has an
  # Internet Gateway, and no attribute reference expresses that ordering.
  depends_on = [aws_internet_gateway.this]
}

# -------------------------------------------------------------- Routes ----------
# Public: everything outside the VPC goes to the Internet Gateway.
resource "aws_route_table" "public" {
  vpc_id = aws_vpc.this.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.this.id
  }

  tags = { Name = "${local.name_prefix}-public-rt" }
}

resource "aws_route_table_association" "public" {
  for_each = aws_subnet.public

  subnet_id      = each.value.id
  route_table_id = aws_route_table.public.id
}

# Application: one table per AZ, outbound only, through the NAT gateway of the same
# AZ (per-AZ mode) or through the single shared one.
resource "aws_route_table" "app" {
  for_each = local.app_subnets

  vpc_id = aws_vpc.this.id

  route {
    cidr_block     = "0.0.0.0/0"
    nat_gateway_id = aws_nat_gateway.this[var.single_nat_gateway ? var.azs[0] : each.key].id
  }

  tags = { Name = "${local.name_prefix}-app-rt-${substr(each.key, -1, 1)}" }
}

resource "aws_route_table_association" "app" {
  for_each = aws_subnet.app

  subnet_id      = each.value.id
  route_table_id = aws_route_table.app[each.key].id
}

# Database: no route besides the implicit "local" one (inside the VPC).
resource "aws_route_table" "db" {
  vpc_id = aws_vpc.this.id
  tags   = { Name = "${local.name_prefix}-db-rt" }
}

resource "aws_route_table_association" "db" {
  for_each = aws_subnet.db

  subnet_id      = each.value.id
  route_table_id = aws_route_table.db.id
}

# --------------------------------------------------- S3 gateway endpoint ----------
# Free: S3 traffic from the application subnets (ECR image layers, dnf packages)
# stays on the AWS network instead of being billed per GB by the NAT gateway.
resource "aws_vpc_endpoint" "s3" {
  count = var.enable_s3_gateway_endpoint ? 1 : 0

  vpc_id            = aws_vpc.this.id
  service_name      = "com.amazonaws.${data.aws_region.current.name}.s3"
  vpc_endpoint_type = "Gateway"
  route_table_ids   = [for rt in aws_route_table.app : rt.id]

  tags = { Name = "${local.name_prefix}-s3-endpoint" }
}