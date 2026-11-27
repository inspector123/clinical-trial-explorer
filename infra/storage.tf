# Two buckets. Everything in the site bucket is public by design and CloudFront can
# read only that bucket, so no path trick at the edge can reach the raw snapshots
# and validation reports in the pipeline bucket.
#
# Site bucket:
#   releases/<releaseId>/  one complete static export per release, plus release.json
#   _next/static/          content-hashed assets of every release, never deleted
#   errors/404.html        copy of the live release's 404 page
# Pipeline bucket:
#   snapshots/<snapshotId>/raw.tar.gz              data/raw/ exactly as fetched
#   snapshots/<snapshotId>/validation-report.json  what the data build accepted or rejected

resource "aws_s3_bucket" "site" {
  bucket = local.site_bucket_name

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_s3_bucket" "pipeline" {
  bucket = local.pipeline_bucket_name

  lifecycle {
    prevent_destroy = true
  }
}

locals {
  bucket_arns = {
    site     = aws_s3_bucket.site.arn
    pipeline = aws_s3_bucket.pipeline.arn
  }
  bucket_ids = {
    site     = aws_s3_bucket.site.id
    pipeline = aws_s3_bucket.pipeline.id
  }
}

resource "aws_s3_bucket_public_access_block" "this" {
  for_each = local.bucket_ids

  bucket                  = each.value
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# ACLs are disabled; the bucket policy and IAM decide every access.
resource "aws_s3_bucket_ownership_controls" "this" {
  for_each = local.bucket_ids

  bucket = each.value

  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

resource "aws_s3_bucket_versioning" "this" {
  for_each = local.bucket_ids

  bucket = each.value

  versioning_configuration {
    status = "Enabled"
  }
}

# SSE-S3. A customer managed KMS key would protect nothing here, because every
# object in the site bucket is public and the snapshots are copies of a public
# registry.
resource "aws_s3_bucket_server_side_encryption_configuration" "this" {
  for_each = local.bucket_ids

  bucket = each.value

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# Current objects never expire: deleting is the operation that can take the site
# down, so pruning old releases is a manual step (infra/README.md).
resource "aws_s3_bucket_lifecycle_configuration" "this" {
  for_each = local.bucket_ids

  bucket = each.value

  rule {
    id     = "expire-old-versions-and-abandoned-uploads"
    status = "Enabled"

    filter {}

    noncurrent_version_expiration {
      noncurrent_days = 30
    }

    abort_incomplete_multipart_upload {
      days_after_initiation = 1
    }
  }

  depends_on = [aws_s3_bucket_versioning.this]
}

# Statements that both buckets carry.
data "aws_iam_policy_document" "bucket_guardrails" {
  for_each = local.bucket_arns

  statement {
    sid       = "DenyRequestsWithoutTLS"
    effect    = "Deny"
    actions   = ["s3:*"]
    resources = [each.value, "${each.value}/*"]

    principals {
      type        = "*"
      identifiers = ["*"]
    }

    condition {
      test     = "Bool"
      variable = "aws:SecureTransport"
      values   = ["false"]
    }
  }

  # Only Administrators can destroy history or remove these rules. Lifecycle
  # expiration of old versions is done by S3 itself and is not affected.
  statement {
    sid    = "DenyHistoryAndPolicyChangesExceptAdministrators"
    effect = "Deny"
    actions = [
      "s3:DeleteObjectVersion",
      "s3:PutBucketVersioning",
      "s3:PutLifecycleConfiguration",
      "s3:PutBucketPolicy",
      "s3:DeleteBucketPolicy",
    ]
    resources = [each.value, "${each.value}/*"]

    principals {
      type        = "*"
      identifiers = ["*"]
    }

    condition {
      test     = "ArnNotLike"
      variable = "aws:PrincipalArn"
      values   = [var.administrator_role_arn_pattern]
    }
  }
}

data "aws_iam_policy_document" "site_bucket" {
  source_policy_documents = [data.aws_iam_policy_document.bucket_guardrails["site"].json]

  # Origin access control: CloudFront signs every origin request, and only this
  # distribution may read.
  statement {
    sid       = "AllowCloudFrontToReadObjects"
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.site.arn}/*"]

    principals {
      type        = "Service"
      identifiers = ["cloudfront.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "AWS:SourceArn"
      values   = [aws_cloudfront_distribution.site.arn]
    }
  }

  # With ListBucket, S3 answers a missing object with 404 instead of 403, so a
  # missing page shows the 404 page and a 403 always means a broken permission.
  statement {
    sid       = "AllowCloudFrontToListObjects"
    actions   = ["s3:ListBucket"]
    resources = [aws_s3_bucket.site.arn]

    principals {
      type        = "Service"
      identifiers = ["cloudfront.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "AWS:SourceArn"
      values   = [aws_cloudfront_distribution.site.arn]
    }
  }
}

resource "aws_s3_bucket_policy" "site" {
  bucket = aws_s3_bucket.site.id
  policy = data.aws_iam_policy_document.site_bucket.json

  depends_on = [aws_s3_bucket_public_access_block.this]
}

resource "aws_s3_bucket_policy" "pipeline" {
  bucket = aws_s3_bucket.pipeline.id
  policy = data.aws_iam_policy_document.bucket_guardrails["pipeline"].json

  depends_on = [aws_s3_bucket_public_access_block.this]
}
