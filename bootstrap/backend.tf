terraform {
  backend "s3" {
    bucket       = "phonehub-tfstate-cfb0dc04"
    key          = "bootstrap/terraform.tfstate"
    region       = "us-east-1"
    encrypt      = true
    use_lockfile = true
  }
}
