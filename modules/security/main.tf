locals {
  name_prefix = "${var.project_name}-${var.environment}"
}

# ============================================================ Security groups ===
# Chain: internet -> ALB -> app instances -> database. Each tier accepts traffic
# only from the security group of the tier in front of it (CDC §8).
# Rules are separate resources: the three groups reference each other, which
# inline ingress/egress blocks would turn into a dependency cycle.

# ---------------------------------------------------------------- ALB ----------
resource "aws_security_group" "alb" {
  name        = "${local.name_prefix}-alb-sg"
  description = "Load balancer: web traffic from the internet"
  vpc_id      = var.vpc_id
  tags        = { Name = "${local.name_prefix}-alb-sg" }
}

resource "aws_vpc_security_group_ingress_rule" "alb_http" {
  security_group_id = aws_security_group.alb.id
  description       = "HTTP from the internet"
  ip_protocol       = "tcp"
  from_port         = 80
  to_port           = 80
  cidr_ipv4         = "0.0.0.0/0"
}

resource "aws_vpc_security_group_ingress_rule" "alb_https" {
  count = var.enable_https ? 1 : 0

  security_group_id = aws_security_group.alb.id
  description       = "HTTPS from the internet"
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
  cidr_ipv4         = "0.0.0.0/0"
}

# The ALB only talks to the application port of the instances.
resource "aws_vpc_security_group_egress_rule" "alb_to_app" {
  security_group_id            = aws_security_group.alb.id
  description                  = "Forward requests and health checks to the app instances"
  ip_protocol                  = "tcp"
  from_port                    = var.app_port
  to_port                      = var.app_port
  referenced_security_group_id = aws_security_group.app.id
}

# ---------------------------------------------------------------- App ----------
resource "aws_security_group" "app" {
  name        = "${local.name_prefix}-app-sg"
  description = "App instances: web traffic from the load balancer only"
  vpc_id      = var.vpc_id
  tags        = { Name = "${local.name_prefix}-app-sg" }
}

resource "aws_vpc_security_group_ingress_rule" "app_from_alb" {
  security_group_id            = aws_security_group.app.id
  description                  = "Application port from the load balancer only"
  ip_protocol                  = "tcp"
  from_port                    = var.app_port
  to_port                      = var.app_port
  referenced_security_group_id = aws_security_group.alb.id
}

# Outbound HTTPS: ECR (image), Secrets Manager (credentials), SSM (admin access),
# S3 (image layers, through the gateway endpoint). DNS, NTP and instance metadata
# use link-local addresses that security groups do not filter.
resource "aws_vpc_security_group_egress_rule" "app_https" {
  security_group_id = aws_security_group.app.id
  description       = "HTTPS to AWS APIs (ECR, Secrets Manager, SSM, S3)"
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
  cidr_ipv4         = "0.0.0.0/0"
}

resource "aws_vpc_security_group_egress_rule" "app_to_db" {
  security_group_id            = aws_security_group.app.id
  description                  = "PostgreSQL to the database"
  ip_protocol                  = "tcp"
  from_port                    = var.db_port
  to_port                      = var.db_port
  referenced_security_group_id = aws_security_group.db.id
}

# ----------------------------------------------------------------- DB ----------
# No egress rule: the database never opens connections (replies to accepted
# connections are always allowed, security groups are stateful).
resource "aws_security_group" "db" {
  name        = "${local.name_prefix}-db-sg"
  description = "Database: PostgreSQL from the app instances only"
  vpc_id      = var.vpc_id
  tags        = { Name = "${local.name_prefix}-db-sg" }
}

resource "aws_vpc_security_group_ingress_rule" "db_from_app" {
  security_group_id            = aws_security_group.db.id
  description                  = "PostgreSQL from the app instances only"
  ip_protocol                  = "tcp"
  from_port                    = var.db_port
  to_port                      = var.db_port
  referenced_security_group_id = aws_security_group.app.id
}

# ========================================================== IAM (optional) ===
# Least-privilege instance role (CDC §8, §20). Disabled in the AWS Academy
# Learner Lab, which forbids creating roles: the provided LabInstanceProfile is
# used instead (see docs/lab-capabilities.md).

data "aws_iam_policy_document" "ec2_assume" {
  count = var.create_iam_roles ? 1 : 0

  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

data "aws_iam_policy_document" "app" {
  count = var.create_iam_roles ? 1 : 0

  # Required by ECR to log in; this action does not support resource restriction.
  statement {
    sid       = "EcrLogin"
    actions   = ["ecr:GetAuthorizationToken"]
    resources = ["*"]
  }

  # Pull only, and only from the application repository.
  statement {
    sid = "EcrPullAppImage"
    actions = [
      "ecr:BatchCheckLayerAvailability",
      "ecr:BatchGetImage",
      "ecr:GetDownloadUrlForLayer",
    ]
    resources = [var.ecr_repository_arn]
  }

  # Read only the application's own secrets.
  dynamic "statement" {
    for_each = length(var.secret_arns) > 0 ? [1] : []

    content {
      sid       = "ReadAppSecrets"
      actions   = ["secretsmanager:GetSecretValue"]
      resources = var.secret_arns
    }
  }
}

resource "aws_iam_role" "app" {
  count = var.create_iam_roles ? 1 : 0

  name               = "${local.name_prefix}-app-role"
  assume_role_policy = data.aws_iam_policy_document.ec2_assume[0].json
}

resource "aws_iam_role_policy" "app" {
  count = var.create_iam_roles ? 1 : 0

  name   = "${local.name_prefix}-app-policy"
  role   = aws_iam_role.app[0].id
  policy = data.aws_iam_policy_document.app[0].json
}

# Session Manager: administrative shell without SSH port or key pair (CDC §8).
resource "aws_iam_role_policy_attachment" "ssm" {
  count = var.create_iam_roles ? 1 : 0

  role       = aws_iam_role.app[0].name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

resource "aws_iam_instance_profile" "app" {
  count = var.create_iam_roles ? 1 : 0

  name = "${local.name_prefix}-app-profile"
  role = aws_iam_role.app[0].name
}