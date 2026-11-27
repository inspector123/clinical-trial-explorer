# Everything lives in us-east-1. The certificate for a CloudFront distribution and
# a web ACL with CLOUDFRONT scope must be created there anyway, and the data is
# public, so a second region would add a provider alias without adding protection.
provider "aws" {
  region = "us-east-1"

  # Refuses to run with credentials for any other account, so the staging
  # variables can never be applied to production or the other way round.
  allowed_account_ids = [var.account_id]

  default_tags {
    tags = {
      Project     = "clinical-trial-explorer"
      Environment = var.environment
      ManagedBy   = "terraform"
    }
  }
}

locals {
  name = "trial-explorer-${var.environment}"

  # Bucket names are global, so they carry the account ID.
  site_bucket_name     = "${local.name}-site-${var.account_id}"
  pipeline_bucket_name = "${local.name}-pipeline-${var.account_id}"

  release_project_name = "${local.name}-release"
  release_project_arn  = "arn:aws:codebuild:us-east-1:${var.account_id}:project/${local.release_project_name}"

  # Custom metrics that infra/release/release.sh publishes.
  metric_namespace = "TrialExplorer"
}
