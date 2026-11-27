# Example values: the account ID, hosted zone and addresses are placeholders.
environment       = "staging"
account_id        = "111111111111"
domain_name       = "staging.trials.example.org"
hosted_zone_id    = "Z0STAGINGEXAMPLE"
github_repository = "inspector123/clinical-trial-explorer"

# Nothing in staging pages anyone: both addresses are the team channel.
urgent_alert_email  = "trial-explorer-team@example.org"
routine_alert_email = "trial-explorer-team@example.org"

monthly_budget_usd = 25

# One hour before production, so an upstream change breaks staging first.
refresh_schedule = "cron(0 3,15 * * ? *)"

noindex = true

administrator_role_arn_pattern = "arn:aws:iam::111111111111:role/aws-reserved/sso.amazonaws.com/*AWSReservedSSO_Administrator_*"
