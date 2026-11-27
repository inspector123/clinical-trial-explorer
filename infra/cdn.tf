locals {
  site_origin_id = "site-bucket"

  content_security_policy = join("; ", [
    "default-src 'self'",
    # A static export inlines each page's React Server Components payload as
    # scripts that differ per page. Nonces need a server and hashes would need
    # per-page headers, so inline scripts are allowed. The site renders no
    # user-supplied HTML.
    "script-src 'self' 'unsafe-inline'",
    # Chart bars set their width with a style attribute.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ])

  # Standard logging (v2) fields. The query string, Referer, cookies and
  # X-Forwarded-For are left out on purpose: filter text can describe a
  # reader's health condition, and a same-origin Referer carries it.
  access_log_fields = [
    "date",
    "time",
    "x-edge-location",
    "c-ip",
    "c-country",
    "cs-method",
    "cs(Host)",
    "cs-uri-stem",
    "sc-status",
    "sc-bytes",
    "sc-content-type",
    "time-taken",
    "time-to-first-byte",
    "x-edge-result-type",
    "x-edge-detailed-result-type",
    "x-edge-request-id",
    "cs-protocol-version",
    "ssl-protocol",
    "cs(User-Agent)",
    "cache-behavior-path-pattern",
  ]
}

resource "aws_cloudfront_origin_access_control" "site" {
  name                              = "${local.name}-site"
  description                       = "Signs CloudFront's requests to the private site bucket."
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

# The release pointer. One key, "release", holds the ID of the live release.
resource "aws_cloudfront_key_value_store" "release" {
  name    = "${local.name}-release"
  comment = "Key 'release' holds the live release ID. Written by the release build and by operators rolling back."
}

# Terraform creates the key once. The release build moves it afterwards, so
# Terraform ignores its value: a later apply must never roll production back.
resource "aws_cloudfrontkeyvaluestore_key" "release" {
  key_value_store_arn = aws_cloudfront_key_value_store.release.arn
  key                 = "release"
  value               = "none"

  lifecycle {
    ignore_changes = [value]
  }
}

resource "aws_cloudfront_function" "viewer_request" {
  name                         = "${local.name}-viewer-request"
  runtime                      = "cloudfront-js-2.0"
  comment                      = "Trailing-slash redirect, index.html and the live release prefix."
  code                         = file("${path.module}/edge/viewer-request.js")
  key_value_store_associations = [aws_cloudfront_key_value_store.release.arn]
  publish                      = true
}

# No query strings, headers or cookies in the cache key; gzip and Brotli are
# cached separately. Query strings (?q=, ?v=, _rsc) are read only by the
# browser, and keeping them out of the key stops cache-busting with random values.
data "aws_cloudfront_cache_policy" "caching_optimized" {
  name = "Managed-CachingOptimized"
}

resource "aws_cloudfront_response_headers_policy" "site" {
  name    = "${local.name}-headers"
  comment = "Security headers for every response."

  security_headers_config {
    # preload is a decision for the owner of the parent domain.
    strict_transport_security {
      access_control_max_age_sec = 31536000
      include_subdomains         = true
      preload                    = false
      override                   = true
    }

    content_security_policy {
      content_security_policy = local.content_security_policy
      override                = true
    }

    content_type_options {
      override = true
    }

    frame_options {
      frame_option = "DENY"
      override     = true
    }

    # Search text in the URL never leaves the site in a Referer header.
    referrer_policy {
      referrer_policy = "strict-origin-when-cross-origin"
      override        = true
    }
  }

  custom_headers_config {
    items {
      header   = "Permissions-Policy"
      value    = "camera=(), microphone=(), geolocation=()"
      override = true
    }

    dynamic "items" {
      for_each = var.noindex ? ["noindex"] : []

      content {
        header   = "X-Robots-Tag"
        value    = "noindex, nofollow"
        override = true
      }
    }
  }
}

resource "aws_cloudfront_distribution" "site" {
  enabled         = true
  comment         = "Clinical Trial Explorer, ${var.environment}"
  aliases         = [var.domain_name]
  http_version    = "http2and3"
  is_ipv6_enabled = true
  # North America and Europe. Requests served from elsewhere are billed at the
  # cheapest rate in the class, which caps the cost of traffic from costlier regions.
  price_class = "PriceClass_100"
  web_acl_id  = aws_wafv2_web_acl.site.arn

  origin {
    origin_id                = local.site_origin_id
    domain_name              = aws_s3_bucket.site.bucket_regional_domain_name
    origin_access_control_id = aws_cloudfront_origin_access_control.site.id
  }

  # Every path except the two below goes through the viewer-request function.
  default_cache_behavior {
    target_origin_id           = local.site_origin_id
    viewer_protocol_policy     = "redirect-to-https"
    allowed_methods            = ["GET", "HEAD"]
    cached_methods             = ["GET", "HEAD"]
    compress                   = true
    cache_policy_id            = data.aws_cloudfront_cache_policy.caching_optimized.id
    response_headers_policy_id = aws_cloudfront_response_headers_policy.site.id

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.viewer_request.arn
    }
  }

  # Hashed assets are stored outside the release prefix, and CloudFront fetches
  # the error page itself, so these paths skip the function.
  dynamic "ordered_cache_behavior" {
    for_each = ["/_next/static/*", "/errors/*"]

    content {
      path_pattern               = ordered_cache_behavior.value
      target_origin_id           = local.site_origin_id
      viewer_protocol_policy     = "redirect-to-https"
      allowed_methods            = ["GET", "HEAD"]
      cached_methods             = ["GET", "HEAD"]
      compress                   = true
      cache_policy_id            = data.aws_cloudfront_cache_policy.caching_optimized.id
      response_headers_policy_id = aws_cloudfront_response_headers_policy.site.id
    }
  }

  # A 403 from S3 is not mapped on purpose: CloudFront may list the bucket, so S3
  # sends 403 only when a permission is broken, and that must show up as an error.
  custom_error_response {
    error_code            = 404
    response_code         = 404
    response_page_path    = "/errors/404.html"
    error_caching_min_ttl = 60
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate_validation.site.certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }
}

# Standard logging (v2) into CloudWatch Logs as JSON.
resource "aws_cloudwatch_log_group" "cloudfront_access" {
  name              = "/aws/vendedlogs/cloudfront/${local.name}"
  retention_in_days = 30
}

# Lets the log delivery service write the CloudFront and AWS WAF log groups.
data "aws_iam_policy_document" "log_delivery" {
  statement {
    sid     = "AllowLogDeliveryToWrite"
    actions = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = [
      "${aws_cloudwatch_log_group.cloudfront_access.arn}:log-stream:*",
      "${aws_cloudwatch_log_group.waf.arn}:log-stream:*",
    ]

    principals {
      type        = "Service"
      identifiers = ["delivery.logs.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [var.account_id]
    }

    condition {
      test     = "ArnLike"
      variable = "aws:SourceArn"
      values   = ["arn:aws:logs:us-east-1:${var.account_id}:*"]
    }
  }
}

resource "aws_cloudwatch_log_resource_policy" "log_delivery" {
  policy_name     = "${local.name}-log-delivery"
  policy_document = data.aws_iam_policy_document.log_delivery.json
}

resource "aws_cloudwatch_log_delivery_source" "cloudfront_access" {
  name         = "${local.name}-cloudfront-access"
  log_type     = "ACCESS_LOGS"
  resource_arn = aws_cloudfront_distribution.site.arn
}

resource "aws_cloudwatch_log_delivery_destination" "cloudfront_access" {
  name          = "${local.name}-cloudfront-access"
  output_format = "json"

  delivery_destination_configuration {
    destination_resource_arn = aws_cloudwatch_log_group.cloudfront_access.arn
  }
}

resource "aws_cloudwatch_log_delivery" "cloudfront_access" {
  delivery_source_name     = aws_cloudwatch_log_delivery_source.cloudfront_access.name
  delivery_destination_arn = aws_cloudwatch_log_delivery_destination.cloudfront_access.arn
  record_fields            = local.access_log_fields

  depends_on = [aws_cloudwatch_log_resource_policy.log_delivery]
}
