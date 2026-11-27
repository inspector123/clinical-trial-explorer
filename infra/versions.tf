terraform {
  # 1.11 is the first release in which the S3 backend's use_lockfile is generally
  # available, so state locking needs no DynamoDB table.
  required_version = ">= 1.11.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.74"
    }
  }

  # Bucket, key and region come from environments/<environment>.s3.tfbackend at
  # init time, so the same configuration serves the staging and production accounts.
  backend "s3" {}
}
