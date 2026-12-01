# Module `load-balancer`

Internet-facing Application Load Balancer of one environment (CDC §5, §20, §21).

| Resource | Configuration | Why |
|---|---|---|
| ALB | Public subnets of both AZs, `drop_invalid_header_fields` | Single entry point, spreads requests over the AZs |
| Listener | HTTP 80, forwards to the target group | No certificate in the lab; HTTPS on 443 with ACM is the documented upgrade |
| Target group | HTTP 3000, `GET /api/health` must answer 200 | Only healthy instances receive traffic |
| Health check | Every 15 s, healthy after 2 successes (30 s), unhealthy after 3 failures (45 s) | A stopped instance leaves the rotation in under a minute |
| Stickiness | Off | Consecutive requests reach different instances |
| Access logs | `alb/` prefix of the storage bucket | One line per request: client, path, status, latency |

The health check path does not query the database, so a database incident does not mark
every instance unhealthy.

## Usage

```hcl
module "load_balancer" {
  source = "../../modules/load-balancer"

  project_name          = "phonehub"
  environment           = "dev"
  vpc_id                = module.network.vpc_id
  public_subnet_ids     = module.network.public_subnet_ids
  alb_security_group_id = module.security.alb_security_group_id
  access_logs_bucket    = module.storage.bucket_name
  access_logs_prefix    = module.storage.alb_log_prefix
}
```

## Inputs

| Name | Type | Default | Description |
|---|---|---|---|
| `project_name` | string | (required) | Naming prefix |
| `environment` | string | (required) | `dev`, `test` or `prod` |
| `vpc_id` | string | (required) | VPC of the target group |
| `public_subnet_ids` | list(string) | (required) | At least two public subnets |
| `alb_security_group_id` | string | (required) | Security group of the load balancer |
| `app_port` | number | `3000` | Application port |
| `health_check_path` | string | `/api/health` | Health check path |
| `deregistration_delay` | number | `30` | Seconds to drain an instance |
| `access_logs_bucket` | string | `null` | Log bucket; `null` disables logs |
| `access_logs_prefix` | string | `alb` | Log folder |
| `enable_deletion_protection` | bool | `false` | Refuse deletion |

## Outputs

| Name | Description |
|---|---|
| `alb_dns_name` | Public DNS name |
| `alb_url` | `http://` URL of the application |
| `target_group_arn` | Target group for the Auto Scaling Group |

## Cost (us-east-1)

About $0.0225 per hour plus about $0.008 per LCU-hour (traffic); roughly $0.03/h for a demo.