locals {
  name_prefix = "${var.project_name}-${var.environment}"
}

# ------------------------------------------------------------- Load balancer ----------
resource "aws_lb" "this" {
  name               = "${local.name_prefix}-alb"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [var.alb_security_group_id]
  subnets            = var.public_subnet_ids

  # Malformed HTTP headers are dropped instead of forwarded (request smuggling).
  drop_invalid_header_fields = true
  enable_deletion_protection = var.enable_deletion_protection

  dynamic "access_logs" {
    for_each = var.access_logs_bucket == null ? [] : [1]

    content {
      bucket  = var.access_logs_bucket
      prefix  = var.access_logs_prefix
      enabled = true
    }
  }

  tags = { Name = "${local.name_prefix}-alb" }
}

# -------------------------------------------------------------- Target group ----------
# The Auto Scaling Group registers its instances here (compute module).
resource "aws_lb_target_group" "app" {
  name                 = "${local.name_prefix}-app-tg"
  port                 = var.app_port
  protocol             = "HTTP"
  target_type          = "instance"
  vpc_id               = var.vpc_id
  deregistration_delay = var.deregistration_delay

  # /api/health answers without touching the database: a database incident does not
  # make every instance "unhealthy" and replaced in a loop.
  health_check {
    path                = var.health_check_path
    matcher             = "200"
    interval            = 15
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 3
  }

  # No stickiness: consecutive requests can reach different instances (CDC §21, §22).

  tags = { Name = "${local.name_prefix}-app-tg" }
}

# ------------------------------------------------------------------ Listener ----------
# HTTP only: no domain or certificate in the lab. Upgrade: HTTPS listener on 443 with
# an ACM certificate, and this listener redirecting to it.
resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.this.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.app.arn
  }

  tags = { Name = "${local.name_prefix}-http" }
}