# Example values: the account ID, hosted zone and addresses are placeholders.
environment       = "production"
account_id        = "222222222222"
domain_name       = "trials.example.org"
hosted_zone_id    = "Z0PRODUCTIONEXAMPLE"
github_repository = "inspector123/clinical-trial-explorer"

# The urgent address is the paging tool's email integration.
urgent_alert_email  = "trial-explorer-oncall@example.org"
routine_alert_email = "trial-explorer-team@example.org"

monthly_budget_usd = 40

# 04:00 and 16:00 UTC. 16:00 UTC is 08:00 or 09:00 in Seattle, so a failure is
# seen at the start of the workday; the 04:00 run retries it without paging anyone.
refresh_schedule = "cron(0 4,16 * * ? *)"

noindex = false

administrator_role_arn_pattern = "arn:aws:iam::222222222222:role/aws-reserved/sso.amazonaws.com/*AWSReservedSSO_Administrator_*"
