# Module `network`

Builds the network of one environment (CDC §5, §7, §20): a VPC over two or more
Availability Zones with three tiers of subnets, an Internet Gateway, controlled
outbound access through NAT, and a free S3 gateway endpoint.

| Tier | Subnets (default layout) | Route to the internet | Used by |
|---|---|---|---|
| public | `10.20.1.0/24`, `10.20.2.0/24` | In and out, through the Internet Gateway | Load balancer, NAT gateway |
| app | `10.20.11.0/24`, `10.20.12.0/24` | Out only, through NAT | EC2 instances |
| db | `10.20.21.0/24`, `10.20.22.0/24` | None | RDS |

## Design choices

- **Controlled egress:** private instances reach AWS APIs through a NAT gateway; nothing on
  the internet can open a connection to them.
- **`single_nat_gateway`:** `true` (dev, test) shares one NAT gateway; `false` (prod) puts
  one in each AZ, so an AZ failure does not cut the others off.
- **S3 gateway endpoint:** ECR image layers and OS packages bypass the NAT gateway
  (free, instead of $0.045 per GB).
- **Database tier isolated:** its route table has no internet route at all.
- **Default security group locked:** all its rules are removed so nothing uses it by mistake.
- Resources are keyed by AZ name (`for_each`), so changing the AZ list never renumbers subnets.

## Usage

```hcl
module "network" {
  source = "../../modules/network"

  project_name        = "phonehub"
  environment         = "dev"
  vpc_cidr            = "10.20.0.0/16"
  azs                 = ["us-east-1a", "us-east-1b"]
  public_subnet_cidrs = ["10.20.1.0/24", "10.20.2.0/24"]
  app_subnet_cidrs    = ["10.20.11.0/24", "10.20.12.0/24"]
  db_subnet_cidrs     = ["10.20.21.0/24", "10.20.22.0/24"]
  single_nat_gateway  = true
}
```

## Inputs

| Name | Type | Default | Description |
|---|---|---|---|
| `project_name` | string | (required) | Naming prefix, 3–20 lowercase characters |
| `environment` | string | (required) | `dev`, `test` or `prod` |
| `vpc_cidr` | string | `10.20.0.0/16` | VPC CIDR block |
| `azs` | list(string) | (required) | At least two distinct AZs |
| `public_subnet_cidrs` | list(string) | (required) | One per AZ, same order |
| `app_subnet_cidrs` | list(string) | (required) | One per AZ, same order |
| `db_subnet_cidrs` | list(string) | (required) | One per AZ, same order |
| `single_nat_gateway` | bool | `true` | One shared NAT gateway, or one per AZ |
| `enable_s3_gateway_endpoint` | bool | `true` | Free S3 route for the app subnets |

## Outputs

| Name | Description |
|---|---|
| `vpc_id` | VPC ID |
| `vpc_cidr_block` | VPC CIDR block |
| `public_subnet_ids` | Public subnets, in AZ order |
| `app_subnet_ids` | Application subnets, in AZ order |
| `db_subnet_ids` | Database subnets, in AZ order |
| `nat_public_ips` | Outbound public IPs of the private instances |

## Cost (us-east-1)

| Resource | Price | Dev (1 NAT) | Prod (2 NAT) |
|---|---|---|---|
| NAT gateway | $0.045/h + $0.045/GB processed | ~$0.045/h | ~$0.09/h |
| Elastic IP (public IPv4) | $0.005/h | $0.005/h | $0.01/h |
| VPC, subnets, route tables, IGW, S3 gateway endpoint | free | | |

Destroy the environment at the end of each session: the NAT gateway is billed by the hour.