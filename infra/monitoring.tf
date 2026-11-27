# Two topics. urgent means readers are affected now and pages the on-call
# engineer through the paging tool's email integration. routine can wait for the
# next business day: the site keeps serving the last good release with its true
# data date. In staging both addresses point at the team channel.
#
# The topics are not encrypted: CloudWatch can publish to an encrypted topic only
# when its key is a customer managed key whose policy allows CloudWatch, and
# alarm text holds nothing sensitive.

resource "aws_sns_topic" "urgent" {
  name = "${local.name}-urgent"
}

resource "aws_sns_topic" "routine" {
  name = "${local.name}-routine"
}

# Email subscriptions stay pending until someone confirms them from the inbox.
resource "aws_sns_topic_subscription" "urgent" {
  topic_arn = aws_sns_topic.urgent.arn
  protocol  = "email"
  endpoint  = var.urgent_alert_email
}

resource "aws_sns_topic_subscription" "routine" {
  topic_arn = aws_sns_topic.routine.arn
  protocol  = "email"
  endpoint  = var.routine_alert_email
}

# Route 53 health check metrics exist only in us-east-1, like everything else here.
resource "aws_cloudwatch_metric_alarm" "site_unhealthy" {
  alarm_name          = "${local.name}-site-unhealthy"
  alarm_description   = "The public hostname fails its HTTPS health check. Check the release pointer, the last release build and the CloudFront 5xx rate."
  namespace           = "AWS/Route53"
  metric_name         = "HealthCheckStatus"
  dimensions          = { HealthCheckId = aws_route53_health_check.site.id }
  statistic           = "Minimum"
  period              = 60
  evaluation_periods  = 3
  comparison_operator = "LessThanThreshold"
  threshold           = 1
  treat_missing_data  = "breaching"
  alarm_actions       = [aws_sns_topic.urgent.arn]
  ok_actions          = [aws_sns_topic.urgent.arn]
}

resource "aws_cloudwatch_metric_alarm" "cloudfront_5xx" {
  alarm_name          = "${local.name}-cloudfront-5xx"
  alarm_description   = "More than 5 percent of responses are 5xx for 15 minutes."
  namespace           = "AWS/CloudFront"
  metric_name         = "5xxErrorRate"
  dimensions          = { DistributionId = aws_cloudfront_distribution.site.id, Region = "Global" }
  statistic           = "Average"
  period              = 300
  evaluation_periods  = 3
  comparison_operator = "GreaterThanThreshold"
  threshold           = 5
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.urgent.arn]
  ok_actions          = [aws_sns_topic.urgent.arn]
}

# The release build puts DataRefreshSucceeded after every fetch run that
# published new data or found nothing new. Thirty hours without one means the
# two scheduled runs after the last success both failed.
resource "aws_cloudwatch_metric_alarm" "data_stale" {
  alarm_name          = "${local.name}-data-stale"
  alarm_description   = "No successful data refresh for 30 hours. The site still serves the last good release with its true data date. Read the last release build log and the validation report."
  namespace           = local.metric_namespace
  metric_name         = "DataRefreshSucceeded"
  dimensions          = { Environment = var.environment }
  statistic           = "Sum"
  period              = 3600
  evaluation_periods  = 30
  datapoints_to_alarm = 30
  comparison_operator = "LessThanThreshold"
  threshold           = 1
  treat_missing_data  = "breaching"
  alarm_actions       = [aws_sns_topic.routine.arn]
}

resource "aws_cloudwatch_metric_alarm" "release_build_failed" {
  alarm_name          = "${local.name}-release-build-failed"
  alarm_description   = "A release build failed. Nothing was published, or the smoke check put the previous release back. Read the build log."
  namespace           = "AWS/CodeBuild"
  metric_name         = "FailedBuilds"
  dimensions          = { ProjectName = aws_codebuild_project.release.name }
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  comparison_operator = "GreaterThanOrEqualToThreshold"
  threshold           = 1
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.routine.arn]
}

# release.sh puts RollbackFailed when it exits while a new release may be live
# without a passed smoke check: the move back failed, or the build was stopped.
# Readers may be on a broken release, so this one pages.
resource "aws_cloudwatch_metric_alarm" "rollback_failed" {
  alarm_name          = "${local.name}-rollback-failed"
  alarm_description   = "A release may be live without a passed smoke check. Check the site, then put the previous release ID back (infra/README.md, Roll back)."
  namespace           = local.metric_namespace
  metric_name         = "RollbackFailed"
  dimensions          = { Environment = var.environment }
  statistic           = "Sum"
  period              = 60
  evaluation_periods  = 1
  comparison_operator = "GreaterThanOrEqualToThreshold"
  threshold           = 1
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.urgent.arn]
}

resource "aws_cloudwatch_metric_alarm" "refresh_dlq" {
  alarm_name          = "${local.name}-refresh-dlq"
  alarm_description   = "The scheduler could not start a release build. The queue message holds the error."
  namespace           = "AWS/SQS"
  metric_name         = "ApproximateNumberOfMessagesVisible"
  dimensions          = { QueueName = aws_sqs_queue.refresh_dlq.name }
  statistic           = "Maximum"
  period              = 300
  evaluation_periods  = 1
  comparison_operator = "GreaterThanOrEqualToThreshold"
  threshold           = 1
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.routine.arn]
}

# ACM renews a DNS-validated certificate 45 days before it expires. Below 30 days
# the renewal has failed, usually because the validation record or a CAA entry
# was removed.
resource "aws_cloudwatch_metric_alarm" "certificate_expiring" {
  alarm_name          = "${local.name}-certificate-expiring"
  alarm_description   = "The certificate expires in less than 30 days and has not renewed. Restore the validation CNAME or the CAA entry."
  namespace           = "AWS/CertificateManager"
  metric_name         = "DaysToExpiry"
  dimensions          = { CertificateArn = aws_acm_certificate.site.arn }
  statistic           = "Minimum"
  period              = 86400
  evaluation_periods  = 1
  comparison_operator = "LessThanThreshold"
  threshold           = 30
  treat_missing_data  = "missing"
  alarm_actions       = [aws_sns_topic.routine.arn]
}

resource "aws_cloudwatch_metric_alarm" "traffic_spike" {
  alarm_name          = "${local.name}-traffic-spike"
  alarm_description   = "Requests far above normal. Read the AWS WAF logs and metrics for the clients behind it."
  namespace           = "AWS/CloudFront"
  metric_name         = "Requests"
  dimensions          = { DistributionId = aws_cloudfront_distribution.site.id, Region = "Global" }
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  comparison_operator = "GreaterThanThreshold"
  threshold           = var.traffic_spike_requests_per_5_minutes
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.routine.arn]
}

resource "aws_budgets_budget" "monthly" {
  name         = "${local.name}-monthly"
  budget_type  = "COST"
  limit_amount = tostring(var.monthly_budget_usd)
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  notification {
    notification_type          = "ACTUAL"
    comparison_operator        = "GREATER_THAN"
    threshold                  = 80
    threshold_type             = "PERCENTAGE"
    subscriber_email_addresses = [var.routine_alert_email]
  }

  notification {
    notification_type          = "FORECASTED"
    comparison_operator        = "GREATER_THAN"
    threshold                  = 100
    threshold_type             = "PERCENTAGE"
    subscriber_email_addresses = [var.routine_alert_email]
  }
}
