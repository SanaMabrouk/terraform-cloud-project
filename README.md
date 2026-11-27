# Terraform Cloud Project: Phone Catalog on AWS

Highly available web platform on AWS (VPC over 2 AZs, ALB, Auto Scaling Group, RDS PostgreSQL, S3),
built with reusable Terraform modules, three environments (dev/test/prod), and a GitHub Actions CI/CD pipeline.

- `webapp/`: Next.js demo application (see webapp/README.md)
- `bootstrap/`: remote state backend (created first)
- `modules/`: reusable Terraform modules
- `environments/`: dev, test, prod configurations
- `docs/`: architecture, security choices, costs, test results

Full documentation is written as the project progresses.
