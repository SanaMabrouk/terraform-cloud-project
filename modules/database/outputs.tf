output "db_address" {
  description = "Host name of the database (DB_HOST of the application)."
  value       = aws_db_instance.this.address
}

output "db_port" {
  description = "Port of the database (DB_PORT)."
  value       = aws_db_instance.this.port
}

output "db_name" {
  description = "Name of the application database (DB_NAME)."
  value       = aws_db_instance.this.db_name
}

output "db_secret_arn" {
  description = "Secret holding the master user name and password, managed by RDS (DB_SECRET_ARN)."
  value       = aws_db_instance.this.master_user_secret[0].secret_arn
}

output "admin_secret_arn" {
  description = "Secret holding the first admin account (ADMIN_SECRET_ARN)."
  value       = aws_secretsmanager_secret.admin.arn
}