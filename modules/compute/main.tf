locals {
  name_prefix   = "${var.project_name}-${var.environment}"
  registry      = split("/", data.aws_ecr_repository.app.repository_url)[0]
  image         = "${data.aws_ecr_repository.app.repository_url}:${var.image_tag}"
  instance_tags = merge(var.tags, { Name = "${local.name_prefix}-app" })
}

data "aws_region" "current" {}

# Repository created by bootstrap/: read here so the account number never appears in code.
data "aws_ecr_repository" "app" {
  name = var.ecr_repository_name
}

# Latest Amazon Linux 2023 (x86_64, like the image). A newer AMI gives a new launch template
# version, rolled out by the instance refresh below.
data "aws_ami" "al2023" {
  most_recent = true
  owners      = ["amazon"]

  filter {
    name   = "name"
    values = ["al2023-ami-2023.*-x86_64"]
  }

  filter {
    name   = "architecture"
    values = ["x86_64"]
  }
}

# ----------------------------------------------------------- Launch template ----------
resource "aws_launch_template" "app" {
  name                   = "${local.name_prefix}-app-lt"
  image_id               = data.aws_ami.al2023.id
  instance_type          = var.instance_type
  vpc_security_group_ids = [var.app_security_group_id]
  update_default_version = true

  iam_instance_profile {
    name = var.instance_profile_name
  }

  # IMDSv2 only (session token required). Hop limit 2: the container is one network hop
  # further than the instance and reads its instance ID and AZ from the metadata service.
  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"
    http_put_response_hop_limit = 2
  }

  block_device_mappings {
    device_name = "/dev/xvda"

    ebs {
      volume_size           = var.root_volume_size
      volume_type           = "gp3"
      encrypted             = true
      delete_on_termination = true
    }
  }

  user_data = base64encode(templatefile("${path.module}/user_data.sh.tftpl", {
    aws_region       = data.aws_region.current.name
    registry         = local.registry
    image            = local.image
    app_port         = var.app_port
    db_host          = var.db_host
    db_port          = var.db_port
    db_name          = var.db_name
    db_secret_arn    = var.db_secret_arn
    admin_secret_arn = var.admin_secret_arn
  }))

  tag_specifications {
    resource_type = "instance"
    tags          = local.instance_tags
  }

  tag_specifications {
    resource_type = "volume"
    tags          = local.instance_tags
  }

  tags = { Name = "${local.name_prefix}-app-lt" }
}

# -------------------------------------------------------- Auto Scaling Group ----------
resource "aws_autoscaling_group" "app" {
  name                = "${local.name_prefix}-app-asg"
  vpc_zone_identifier = var.app_subnet_ids
  min_size            = var.min_size
  max_size            = var.max_size
  # No desired_capacity: it starts at min_size and the scaling policy owns it afterwards.

  target_group_arns = [var.target_group_arn]

  # ELB health check: an instance whose application stops answering /api/health is
  # replaced, not only removed from the load balancer.
  health_check_type         = "ELB"
  health_check_grace_period = var.health_check_grace_period

  launch_template {
    id      = aws_launch_template.app.id
    version = aws_launch_template.app.latest_version
  }

  # A new launch template version (new image tag, new AMI) replaces the instances one by
  # one, keeping at least half of them in service: no downtime.
  instance_refresh {
    strategy = "Rolling"

    preferences {
      min_healthy_percentage = 50
    }
  }

  # The aws provider's default_tags do not apply to Auto Scaling Groups.
  dynamic "tag" {
    for_each = merge(var.tags, { Name = "${local.name_prefix}-app-asg" })

    content {
      key                 = tag.key
      value               = tag.value
      propagate_at_launch = false # instances get their tags from the launch template
    }
  }
}

# ------------------------------------------------------------ Scaling policy ----------
resource "aws_autoscaling_policy" "cpu" {
  name                   = "${local.name_prefix}-cpu-target"
  autoscaling_group_name = aws_autoscaling_group.app.name
  policy_type            = "TargetTrackingScaling"

  target_tracking_configuration {
    predefined_metric_specification {
      predefined_metric_type = "ASGAverageCPUUtilization"
    }
    target_value = var.cpu_target_percent
  }
}
