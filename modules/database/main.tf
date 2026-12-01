locals {
  name_prefix = "${var.project_name}-${var.environment}"
}

# ----------------------------------------------------------- Subnet group ----------
# The database tier subnets: no route to the internet (network module).
resource "aws_db_subnet_group" "this" {
  name       = "${local.name_prefix}-db-subnets"
  subnet_ids = var.db_subnet_ids
  tags       = { Name = "${local.name_prefix}-db-subnets" }
}

# -------------------------------------------------------- Parameter group ----------
resource "aws_db_parameter_group" "this" {
  name   = "${local.name_prefix}-postgres16"
  family = "postgres16"

  # Refuse every connection that does not use TLS (the app verifies the RDS certificate).
  # apply_method as AWS records it for this parameter: anything else shows a change on
  # every plan.
  parameter {
    name         = "rds.force_ssl"
    value        = "1"
    apply_method = "pending-reboot"
  }

  # Connection audit trail in the database logs.
  parameter {
    name  = "log_connections"
    value = "1"
  }

  tags = { Name = "${local.name_prefix}-postgres16" }
}

# ---------------------------------------------------------------- Instance ----------
# Most recent final snapshot of this environment's database (taken by the last destroy).
data "aws_db_snapshot" "latest" {
  count = var.restore_from_latest_snapshot ? 1 : 0

  db_instance_identifier = "${local.name_prefix}-db"
  snapshot_type          = "manual"
  most_recent            = true
}

resource "aws_db_instance" "this" {
  identifier     = "${local.name_prefix}-db"
  engine         = "postgres"
  engine_version = var.engine_version
  instance_class = var.instance_class

  allocated_storage = var.allocated_storage
  storage_type      = "gp3"
  storage_encrypted = true

  db_name  = var.db_name
  username = var.master_username
  # RDS generates the master password, stores it in Secrets Manager and rotates it:
  # it never appears in this code, in Git or in the Terraform state.
  manage_master_user_password = true

  db_subnet_group_name   = aws_db_subnet_group.this.name
  vpc_security_group_ids = [var.db_security_group_id]
  parameter_group_name   = aws_db_parameter_group.this.name
  publicly_accessible    = false
  multi_az               = var.multi_az

  backup_retention_period = var.backup_retention_days
  copy_tags_to_snapshot   = true
  deletion_protection     = var.deletion_protection

  # Data kept across destroy/apply: a final snapshot is taken at destroy (unique name),
  # and the next apply can restore the most recent one.
  snapshot_identifier       = var.restore_from_latest_snapshot ? data.aws_db_snapshot.latest[0].db_snapshot_identifier : null
  skip_final_snapshot       = var.skip_final_snapshot
  final_snapshot_identifier = var.skip_final_snapshot ? null : "${local.name_prefix}-db-final-${formatdate("YYYYMMDD-hhmmss", timestamp())}"

  # The version is pinned in code: upgrades go through a reviewed plan, not a
  # maintenance window that would make the code and the database disagree.
  auto_minor_version_upgrade = false
  apply_immediately          = true

  tags = { Name = "${local.name_prefix}-db" }

  lifecycle {
    # Both are only read when the instance is created or deleted: a newer snapshot, or
    # the clock behind timestamp(), must never replace or modify a running database.
    ignore_changes = [snapshot_identifier, final_snapshot_identifier]
  }
}

# ------------------------------------------------------- First admin account ----------
# The app creates this admin account at start-up and keeps its password in sync with this
# secret (also after a snapshot restore). The password is generated here and only stored in
# Secrets Manager (and in the encrypted state).
resource "random_password" "admin" {
  length           = 24
  special          = true
  override_special = "!#%*-_=+?"
}

resource "aws_secretsmanager_secret" "admin" {
  name                    = "${local.name_prefix}-admin-credentials"
  description             = "First admin account of the store: {email, password}."
  recovery_window_in_days = var.secret_recovery_window_days
  tags                    = { Name = "${local.name_prefix}-admin-credentials" }
}

resource "aws_secretsmanager_secret_version" "admin" {
  secret_id = aws_secretsmanager_secret.admin.id
  secret_string = jsonencode({
    email    = var.admin_email
    password = random_password.admin.result
  })
}