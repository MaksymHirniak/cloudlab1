variable "region" {
  type    = string
  default = "eu-north-1"
}

variable "project" {
  type    = string
  default = "notes-api"
}

# Задається у terraform.tfvars (він у .gitignore), у репозиторій не потрапляє
variable "db_password" {
  type      = string
  sensitive = true
}

# Тег образу в ECR. У лабі 5 (CI/CD) тут буде хеш коміту
variable "image_tag" {
  type    = string
  default = "v1"
}
