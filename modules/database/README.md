# Module `database`

RDS PostgreSQL of one environment and the secrets the application reads (CDC §5, §8, §20).

| Setting | Value | Why |
|---|---|---|
| Engine | PostgreSQL 16.16 | Same version as the local container |
| Placement | Subnet group of the database tier, `publicly_accessible = false` | No route and no address reachable from the internet |
| Network access | Database security group: 5432 from the application group only | CDC §8 |
| Encryption | Storage encrypted (KMS `aws/rds`); `rds.force_ssl = 1` | Data encrypted at rest and in transit |
| Master password | `manage_master_user_password`: generated, stored and rotated by RDS in Secrets Manager | Never in code, Git or state |
| First admin account | `random_password` stored as `{email, password}` in Secrets Manager | No password in code; the app creates the account at start-up and keeps its password in sync with the secret |
| Version | Pinned, `auto_minor_version_upgrade = false` | Upgrades go through a reviewed plan |
| `multi_az` | `false` dev and test, `true` prod | Standby in the other AZ in prod |

The `random_password` result is stored in the Terraform state, which is why the state bucket is
encrypted, versioned and private.

## Environments destroyed after each session

Keep the data across `destroy` and `apply`:

1. `skip_final_snapshot = false`: `destroy` takes a final snapshot named
   `<project>-<env>-db-final-<YYYYMMDD-hhmmss>` (unique, so successive destroys never collide).
2. `restore_from_latest_snapshot = true` (from the second apply on, once a snapshot exists): the
   database is created from the most recent final snapshot of this environment.
3. `secret_recovery_window_days = 0`: the admin secret is deleted immediately, so the next apply
   can recreate it with the same name.

`snapshot_identifier` and `final_snapshot_identifier` are in `ignore_changes`: they only matter
when the instance is created or deleted, so a newer snapshot never replaces a running database.
After a restore, RDS creates a new managed master secret (new password) and the application
resets the admin password from the admin secret at start-up. Old snapshots accumulate (a few
cents per month each): delete them with `aws rds delete-db-snapshot`. Creation, restore and
deletion each take about 5 to 10 minutes.

## Usage

```hcl
module "database" {
  source = "../../modules/database"

  project_name         = "phonehub"
  environment          = "dev"
  db_subnet_ids        = module.network.db_subnet_ids
  db_security_group_id = module.security.db_security_group_id
  admin_email          = "admin@phonehub.example"

  multi_az                     = false
  backup_retention_days        = 1
  skip_final_snapshot          = false
  restore_from_latest_snapshot = true # false on the very first apply
  secret_recovery_window_days  = 0
}
```

## Inputs

| Name | Type | Default | Description |
|---|---|---|---|
| `project_name` | string | (required) | Naming prefix |
| `environment` | string | (required) | `dev`, `test` or `prod` |
| `db_subnet_ids` | list(string) | (required) | Database subnets |
| `db_security_group_id` | string | (required) | Database security group |
| `engine_version` | string | `16.16` | PostgreSQL 16 version |
| `instance_class` | string | `db.t3.micro` | Instance class |
| `allocated_storage` | number | `20` | GiB of gp3 storage |
| `db_name` | string | `phones` | Application database |
| `master_username` | string | `phonehub` | Master user |
| `multi_az` | bool | `false` | Standby in a second AZ |
| `backup_retention_days` | number | `7` | Automated backups |
| `skip_final_snapshot` | bool | `false` | Delete without snapshot |
| `restore_from_latest_snapshot` | bool | `false` | Create from the last final snapshot |
| `deletion_protection` | bool | `false` | Refuse deletion |
| `admin_email` | string | (required) | First admin e-mail |
| `secret_recovery_window_days` | number | `7` | 0 or 7–30 |

## Outputs

| Name | Application variable |
|---|---|
| `db_address` | `DB_HOST` |
| `db_port` | `DB_PORT` |
| `db_name` | `DB_NAME` |
| `db_secret_arn` | `DB_SECRET_ARN` |
| `admin_secret_arn` | `ADMIN_SECRET_ARN` |

## Cost (us-east-1)

`db.t3.micro` single-AZ about $0.018/h, Multi-AZ about $0.036/h; 20 GiB gp3 about $2.30/month;
each secret $0.40/month.