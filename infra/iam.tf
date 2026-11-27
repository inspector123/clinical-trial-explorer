# Three roles, each allowed only what its job needs. Humans sign in through IAM
# Identity Center and are not managed here (docs/aws-production-plan.md, Permissions).

# Release builder: the CodeBuild service role. It may add objects to the site and
# pipeline buckets, move the release pointer and publish metrics. It cannot
# remove objects, change any bucket, distribution, function or role, or delete
# the pointer key.

data "aws_iam_policy_document" "release_builder_trust" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["codebuild.amazonaws.com"]
    }

    # Only this project in this account can use the role.
    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [var.account_id]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:SourceArn"
      values   = [local.release_project_arn]
    }
  }
}

resource "aws_iam_role" "release_builder" {
  name                 = "${local.name}-release-builder"
  assume_role_policy   = data.aws_iam_policy_document.release_builder_trust.json
  permissions_boundary = var.permissions_boundary_arn
}

data "aws_iam_policy_document" "release_builder" {
  statement {
    sid       = "WriteBuildLogs"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.release_build.arn}:log-stream:*"]
  }

  statement {
    sid       = "StoreAndReadSnapshots"
    actions   = ["s3:GetObject", "s3:PutObject"]
    resources = ["${aws_s3_bucket.pipeline.arn}/snapshots/*"]
  }

  # Reads the live release's release.json.
  statement {
    sid       = "ReadReleases"
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.site.arn}/releases/*"]
  }

  statement {
    sid     = "UploadSiteFiles"
    actions = ["s3:PutObject"]
    resources = [
      "${aws_s3_bucket.site.arn}/releases/*",
      "${aws_s3_bucket.site.arn}/_next/static/*",
      "${aws_s3_bucket.site.arn}/errors/*",
    ]
  }

  # aws s3 sync lists the assets it may skip, and the upload check counts the
  # objects under the new release prefix.
  statement {
    sid       = "ListReleasesAndAssets"
    actions   = ["s3:ListBucket"]
    resources = [aws_s3_bucket.site.arn]

    condition {
      test     = "StringLike"
      variable = "s3:prefix"
      values   = ["releases/*", "_next/static/*"]
    }
  }

  statement {
    sid = "ReadAndMoveReleasePointer"
    actions = [
      "cloudfront-keyvaluestore:DescribeKeyValueStore",
      "cloudfront-keyvaluestore:GetKey",
      "cloudfront-keyvaluestore:PutKey",
    ]
    resources = [aws_cloudfront_key_value_store.release.arn]
  }

  statement {
    sid       = "PublishReleaseMetrics"
    actions   = ["cloudwatch:PutMetricData"]
    resources = ["*"]

    condition {
      test     = "StringEquals"
      variable = "cloudwatch:namespace"
      values   = [local.metric_namespace]
    }
  }
}

resource "aws_iam_role_policy" "release_builder" {
  name   = "release"
  role   = aws_iam_role.release_builder.id
  policy = data.aws_iam_policy_document.release_builder.json
}

# Scheduler: starts the release project and reports failed starts.

data "aws_iam_policy_document" "scheduler_trust" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["scheduler.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [var.account_id]
    }

    # The refresh schedule lives in the default schedule group.
    condition {
      test     = "StringEquals"
      variable = "aws:SourceArn"
      values   = ["arn:aws:scheduler:us-east-1:${var.account_id}:schedule-group/default"]
    }
  }
}

resource "aws_iam_role" "scheduler" {
  name                 = "${local.name}-scheduler"
  assume_role_policy   = data.aws_iam_policy_document.scheduler_trust.json
  permissions_boundary = var.permissions_boundary_arn
}

data "aws_iam_policy_document" "scheduler" {
  statement {
    sid       = "StartReleaseBuild"
    actions   = ["codebuild:StartBuild"]
    resources = [aws_codebuild_project.release.arn]
  }

  statement {
    sid       = "ReportFailedStarts"
    actions   = ["sqs:SendMessage"]
    resources = [aws_sqs_queue.refresh_dlq.arn]
  }
}

resource "aws_iam_role_policy" "scheduler" {
  name   = "start-release-build"
  role   = aws_iam_role.scheduler.id
  policy = data.aws_iam_policy_document.scheduler.json
}

# GitHub deploys: a job in this repository's GitHub environment of the same name
# may start the release project for a commit and watch it. Nothing else.

# IAM verifies GitHub's signing-key endpoint against AWS's own list of trusted
# root certificate authorities, so no certificate thumbprint is pinned here.
resource "aws_iam_openid_connect_provider" "github" {
  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
}

data "aws_iam_policy_document" "github_deploy_trust" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]

    principals {
      type        = "Federated"
      identifiers = [aws_iam_openid_connect_provider.github.arn]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }

    # A job only gets this subject when it runs in the GitHub environment, and
    # the environment's deployment branch rule allows only main.
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:sub"
      values   = ["repo:${var.github_repository}:environment:${var.environment}"]
    }
  }
}

resource "aws_iam_role" "github_deploy" {
  name                 = "${local.name}-github-deploy"
  assume_role_policy   = data.aws_iam_policy_document.github_deploy_trust.json
  max_session_duration = 3600
  permissions_boundary = var.permissions_boundary_arn
}

data "aws_iam_policy_document" "github_deploy" {
  statement {
    sid       = "StartAndWatchReleaseBuilds"
    actions   = ["codebuild:StartBuild", "codebuild:BatchGetBuilds"]
    resources = [aws_codebuild_project.release.arn]
  }

  # The deploy job prints the end of the build log when a build fails.
  statement {
    sid       = "ReadReleaseBuildLogs"
    actions   = ["logs:GetLogEvents"]
    resources = ["${aws_cloudwatch_log_group.release_build.arn}:log-stream:*"]
  }

  # StartBuild accepts overrides that would let the caller run its own commands
  # with the builder's permissions. Each Deny below refuses one of them. They are
  # separate statements because the keys inside one condition block must all
  # match for the statement to apply.
  statement {
    sid       = "DenyBuildspecOverride"
    effect    = "Deny"
    actions   = ["codebuild:StartBuild"]
    resources = ["*"]

    condition {
      test     = "Null"
      variable = "codebuild:source.buildspec"
      values   = ["false"]
    }
  }

  statement {
    sid       = "DenySourceLocationOverride"
    effect    = "Deny"
    actions   = ["codebuild:StartBuild"]
    resources = ["*"]

    condition {
      test     = "Null"
      variable = "codebuild:source.location"
      values   = ["false"]
    }
  }

  statement {
    sid       = "DenyImageOverride"
    effect    = "Deny"
    actions   = ["codebuild:StartBuild"]
    resources = ["*"]

    condition {
      test     = "Null"
      variable = "codebuild:environment.image"
      values   = ["false"]
    }
  }

  statement {
    sid       = "DenyEnvironmentVariablesOtherThanSnapshotSource"
    effect    = "Deny"
    actions   = ["codebuild:StartBuild"]
    resources = ["*"]

    condition {
      test     = "ForAnyValue:StringNotEquals"
      variable = "codebuild:environment.environmentVariables.name"
      values   = ["SNAPSHOT_SOURCE"]
    }
  }
}

resource "aws_iam_role_policy" "github_deploy" {
  name   = "deploy"
  role   = aws_iam_role.github_deploy.id
  policy = data.aws_iam_policy_document.github_deploy.json
}
