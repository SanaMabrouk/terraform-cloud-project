# Module `compute`

Launch template and Auto Scaling Group running the application image (CDC §5, §18, §20, §21).

| Element | Configuration | Why |
|---|---|---|
| AMI | Latest Amazon Linux 2023 x86_64 | Same architecture as the image |
| Instance metadata | IMDSv2 required, hop limit 2 | No token-less metadata access; the container can read its instance ID and AZ |
| Root disk | gp3, encrypted | Data at rest encrypted |
| `user_data` | Install Docker, ECR login with the instance role, pull `<repo>:<git SHA>`, `docker run` | The instance runs the exact image built and scanned by the pipeline |
| Secrets | Only ARNs in `user_data`; the app reads the values at runtime | No password in the launch template |
| Auto Scaling Group | Two app subnets, min 2, max 4, ELB health check, 300 s grace | Two AZs; a failing instance is replaced |
| Scaling policy | Target tracking, 50 % average CPU | Scales out under load, back in afterwards |
| Instance refresh | Rolling, 50 % kept healthy | A new image tag is rolled out without downtime |

`desired_capacity` is not managed by Terraform: the scaling policy owns it. To change capacity
for a test, change `min_size` and apply.

Boot log on an instance: `/var/log/phonehub-user-data.log` (Session Manager, no SSH).

## Usage

```hcl
module "compute" {
  source = "../../modules/compute"

  project_name          = "phonehub"
  environment           = "dev"
  tags                  = local.common_tags
  app_subnet_ids        = module.network.app_subnet_ids
  app_security_group_id = module.security.app_security_group_id
  instance_profile_name = module.security.instance_profile_name
  target_group_arn      = module.load_balancer.target_group_arn
  image_tag             = "a0155179de82cfd5eec9d1880806865d86eda5af"
  db_host               = module.database.db_address
  db_port               = module.database.db_port
  db_name               = module.database.db_name
  db_secret_arn         = module.database.db_secret_arn
  admin_secret_arn      = module.database.admin_secret_arn
}
```

## Inputs

| Name | Type | Default | Description |
|---|---|---|---|
| `project_name`, `environment` | string | (required) | Naming |
| `tags` | map(string) | `{}` | Tags of instances, volumes and the group |
| `app_subnet_ids` | list(string) | (required) | Application subnets |
| `app_security_group_id` | string | (required) | Instance security group |
| `instance_profile_name` | string | (required) | Instance profile |
| `target_group_arn` | string | (required) | Load balancer target group |
| `instance_type` | string | `t3.micro` | t3.micro, small or medium |
| `min_size` / `max_size` | number | `2` / `4` | Group bounds |
| `cpu_target_percent` | number | `50` | Scaling target |
| `health_check_grace_period` | number | `300` | Seconds before health checks count |
| `root_volume_size` | number | `10` | GiB |
| `ecr_repository_name` | string | `phonehub/webapp` | Image repository |
| `image_tag` | string | (required) | Git commit SHA |
| `app_port` | number | `3000` | Application port |
| `db_host`, `db_port`, `db_name`, `db_secret_arn`, `admin_secret_arn` | | (required) | Database module outputs |

## Outputs

| Name | Description |
|---|---|
| `asg_name` | Auto Scaling Group name |
| `image` | Image the instances run |

## Cost (us-east-1)

`t3.micro` about $0.0104/h each: 2 instances about $0.02/h, 4 at peak about $0.04/h, plus 10 GiB
gp3 per instance (about $0.80/month each).
