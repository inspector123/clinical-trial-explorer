variable "environment" {
  description = "Environment name. Each environment has its own AWS account, state and variables file."
  type        = string

  validation {
    condition     = contains(["staging", "production"], var.environment)
    error_message = "environment must be \"staging\" or \"production\"."
  }
}

variable "account_id" {
  description = "AWS account that this environment lives in. The provider refuses to run against any other account."
  type        = string

  validation {
    condition     = can(regex("^[0-9]{12}$", var.account_id))
    error_message = "account_id must be 12 digits."
  }
}

variable "domain_name" {
  description = "Public hostname of the site, for example trials.example.org."
  type        = string
}

variable "hosted_zone_id" {
  description = "Route 53 public hosted zone in this account that holds domain_name."
  type        = string
}

variable "github_repository" {
  description = "Repository that holds the site, as owner/name. The release build clones it, and only its deploy jobs may start a release."
  type        = string

  validation {
    condition     = can(regex("^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$", var.github_repository))
    error_message = "github_repository must look like owner/name."
  }
}

variable "urgent_alert_email" {
  description = "Address that receives alarms meaning the site is down, usually the paging tool's email integration."
  type        = string
}

variable "routine_alert_email" {
  description = "Address that receives alarms that can wait for the next business day, such as a failed data refresh."
  type        = string
}

variable "monthly_budget_usd" {
  description = "Monthly cost budget for the account. Alerts at 80 percent of actual cost and 100 percent of forecast cost."
  type        = number
}

variable "refresh_schedule" {
  description = "EventBridge Scheduler expression, in UTC, for the scheduled data refresh."
  type        = string
}

variable "rate_limit_per_5_minutes" {
  description = "Requests one IP address may send in 5 minutes before AWS WAF answers 429."
  type        = number
  default     = 3000
}

variable "traffic_spike_requests_per_5_minutes" {
  description = "Total requests in 5 minutes above which the traffic-spike alarm fires."
  type        = number
  default     = 20000
}

variable "noindex" {
  description = "Adds X-Robots-Tag: noindex, nofollow to every response, so search engines skip staging."
  type        = bool
  default     = false
}

variable "administrator_role_arn_pattern" {
  description = "ARN pattern of the IAM Identity Center Administrator permission set's role. Only principals that match it may delete object versions or change bucket versioning, lifecycle or policy."
  type        = string

  validation {
    condition     = startswith(var.administrator_role_arn_pattern, "arn:aws:iam::")
    error_message = "administrator_role_arn_pattern must be an IAM role ARN pattern."
  }
}

variable "permissions_boundary_arn" {
  description = "Permissions boundary attached to every role, when the organization requires one."
  type        = string
  default     = null
}
