# Module `security`

Security groups and instance role of one environment (CDC §8, §20).

## Traffic allowed

| From | To | Port | Rule |
|---|---|---|---|
| Internet (`0.0.0.0/0`) | ALB | 80 (443 if `enable_https`) | `alb_http`, `alb_https` |
| ALB security group | App instances | `app_port` (3000) | `app_from_alb`, `alb_to_app` |
| App security group | Database | `db_port` (5432) | `app_to_db`, `db_from_app` |
| App instances | AWS APIs (ECR, Secrets Manager, SSM, S3) | 443 | `app_https` |

Everything else is denied. The database has no outbound rule. Rules reference security
groups, not CIDR blocks: only the members of the previous tier are allowed, whatever their IP.

## Administrative access

No SSH port and no key pair. Instances are reached through AWS Systems Manager Session
Manager: outbound HTTPS only, authenticated by IAM, every session logged.

## IAM role (`create_iam_roles`)

| Value | Result |
|---|---|
| `true` | Creates `<project>-<env>-app-role`: ECR login, pull from the application repository only, read the listed secrets only, Session Manager (`AmazonSSMManagedInstanceCore`) |
| `false` | Creates no IAM resource; outputs `existing_instance_profile_name` (default `LabInstanceProfile`) |

The AWS Academy Learner Lab forbids creating IAM roles, so the environments use `false`.
The least-privilege role is kept in code, documented and validated.

## Usage

```hcl
module "security" {
  source = "../../modules/security"

  project_name = "phonehub"
  environment  = "dev"
  vpc_id       = module.network.vpc_id

  create_iam_roles               = false
  existing_instance_profile_name = "LabInstanceProfile"
}
```

## Inputs

| Name | Type | Default | Description |
|---|---|---|---|
| `project_name` | string | (required) | Naming prefix |
| `environment` | string | (required) | `dev`, `test` or `prod` |
| `vpc_id` | string | (required) | VPC of the security groups |
| `app_port` | number | `3000` | Application port |
| `db_port` | number | `5432` | Database port |
| `enable_https` | bool | `false` | Open 443 on the load balancer |
| `create_iam_roles` | bool | `false` | Create the instance role |
| `existing_instance_profile_name` | string | `LabInstanceProfile` | Profile used when no role is created |
| `ecr_repository_arn` | string | `null` | Required when `create_iam_roles` is true |
| `secret_arns` | list(string) | `[]` | Secrets the instances may read |

## Outputs

| Name | Description |
|---|---|
| `alb_security_group_id` | Load balancer security group |
| `app_security_group_id` | Application instances security group |
| `db_security_group_id` | Database security group |
| `instance_profile_name` | Instance profile for the launch template |

## Cost

Security groups and IAM roles are free.