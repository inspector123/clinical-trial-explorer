# One CodeBuild project builds every release. EventBridge Scheduler starts it twice
# a day to refresh the data, and the GitHub deploy job starts it after a merge to
# release new code with the live release's data.

# The buildspec lives here and not in the repository, so a commit cannot change
# what the build does with the builder's permissions, and the GitHub role is not
# allowed to override it.
locals {
  release_buildspec = <<-EOT
    version: 0.2
    env:
      shell: bash
    phases:
      install:
        runtime-versions:
          nodejs: 22
        commands:
          # Only commits that are already on main are released.
          - git fetch --no-tags "$CODEBUILD_SOURCE_REPO_URL" main
          - git merge-base --is-ancestor "$CODEBUILD_RESOLVED_SOURCE_VERSION" FETCH_HEAD
          # pnpm comes from the packageManager field of package.json.
          - corepack enable
          - pnpm install --frozen-lockfile
      build:
        commands:
          - bash infra/release/release.sh
  EOT
}

resource "aws_cloudwatch_log_group" "release_build" {
  name              = "/aws/codebuild/${local.release_project_name}"
  retention_in_days = 90
}

resource "aws_codebuild_project" "release" {
  name         = local.release_project_name
  description  = "Fetches, validates, builds and publishes one release of the Clinical Trial Explorer."
  service_role = aws_iam_role.release_builder.arn

  build_timeout = 20
  # A second start while a build runs is refused. A scheduled start then ends in
  # the dead-letter queue after the retry policy, and a GitHub deploy job fails.
  concurrent_build_limit = 1

  # Scheduled builds use the head of main; deploy jobs pass a commit SHA.
  source_version = "main"

  source {
    type     = "GITHUB"
    location = "https://github.com/${var.github_repository}.git"
    # A full clone, so the buildspec can check that the commit is on main.
    git_clone_depth = 0
    buildspec       = local.release_buildspec
  }

  artifacts {
    type = "NO_ARTIFACTS"
  }

  environment {
    type                        = "LINUX_CONTAINER"
    compute_type                = "BUILD_GENERAL1_SMALL"
    image                       = "aws/codebuild/amazonlinux-x86_64-standard:6.0"
    image_pull_credentials_type = "CODEBUILD"

    environment_variable {
      name  = "ENVIRONMENT"
      value = var.environment
    }

    environment_variable {
      name  = "SITE_BUCKET"
      value = aws_s3_bucket.site.id
    }

    environment_variable {
      name  = "PIPELINE_BUCKET"
      value = aws_s3_bucket.pipeline.id
    }

    environment_variable {
      name  = "KVS_ARN"
      value = aws_cloudfront_key_value_store.release.arn
    }

    environment_variable {
      name  = "SITE_URL"
      value = "https://${var.domain_name}"
    }

    # fetch: download fresh data from ClinicalTrials.gov.
    # live: rebuild with the live release's snapshot (code deploys).
    environment_variable {
      name  = "SNAPSHOT_SOURCE"
      value = "fetch"
    }

    # An operator sets this to true for one build, after reading the validation
    # report, to publish a record count outside 80 to 150 percent of the live one.
    environment_variable {
      name  = "ALLOW_LARGE_CHANGE"
      value = "false"
    }
  }

  logs_config {
    cloudwatch_logs {
      group_name = aws_cloudwatch_log_group.release_build.name
    }

    s3_logs {
      status = "DISABLED"
    }
  }
}

# Receives scheduled starts that still failed after every retry.
resource "aws_sqs_queue" "refresh_dlq" {
  name                      = "${local.name}-refresh-dlq"
  message_retention_seconds = 1209600 # 14 days
  sqs_managed_sse_enabled   = true
}

resource "aws_scheduler_schedule" "refresh" {
  name                         = "${local.name}-refresh"
  description                  = "Starts the release build, which fetches fresh data and publishes it if anything changed."
  schedule_expression          = var.refresh_schedule
  schedule_expression_timezone = "UTC"

  flexible_time_window {
    mode = "OFF"
  }

  target {
    arn      = "arn:aws:scheduler:::aws-sdk:codebuild:startBuild"
    role_arn = aws_iam_role.scheduler.arn
    input    = jsonencode({ ProjectName = aws_codebuild_project.release.name })

    retry_policy {
      maximum_event_age_in_seconds = 3600
      maximum_retry_attempts       = 10
    }

    dead_letter_config {
      arn = aws_sqs_queue.refresh_dlq.arn
    }
  }
}
