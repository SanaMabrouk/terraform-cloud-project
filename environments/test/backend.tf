# Remote state (CDC §16): the bucket created by bootstrap/, one key per environment.
# No secret here: credentials come from the AWS CLI profile or the pipeline secrets.
terraform {
  backend "s3" {
    bucket       = "phonehub-tfstate-cfb0dc04"
    key          = "test/terraform.tfstate"
    region       = "us-east-1"
    encrypt      = true
    use_lockfile = true
  }
}