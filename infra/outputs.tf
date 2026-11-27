output "distribution_id" {
  description = "CloudFront distribution that serves the site."
  value       = aws_cloudfront_distribution.site.id
}

output "distribution_domain_name" {
  description = "CloudFront domain name that the alias records point at."
  value       = aws_cloudfront_distribution.site.domain_name
}

output "site_bucket" {
  description = "Bucket that holds the releases, the hashed assets and the error page."
  value       = aws_s3_bucket.site.id
}

output "pipeline_bucket" {
  description = "Bucket that holds the raw snapshots and validation reports."
  value       = aws_s3_bucket.pipeline.id
}

output "release_store_arn" {
  description = "KeyValueStore whose key 'release' holds the live release ID. Operators use it to roll back."
  value       = aws_cloudfront_key_value_store.release.arn
}

output "release_project_name" {
  description = "CodeBuild project that builds and publishes releases."
  value       = aws_codebuild_project.release.name
}

output "github_deploy_role_arn" {
  description = "Role for the GitHub deploy job. Store it as the AWS_DEPLOY_ROLE_ARN variable of the GitHub environment."
  value       = aws_iam_role.github_deploy.arn
}

output "urgent_topic_arn" {
  description = "SNS topic for alarms that page."
  value       = aws_sns_topic.urgent.arn
}

output "routine_topic_arn" {
  description = "SNS topic for alarms that can wait for the next business day."
  value       = aws_sns_topic.routine.arn
}
