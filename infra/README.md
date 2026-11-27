# Infrastructure

This configuration has never been applied. `bash infra/check.sh` runs `terraform fmt -check` and `terraform validate` on it, and the CI workflow runs that script on every pull request.

Terraform for the production path described in [docs/aws-production-plan.md](../docs/aws-production-plan.md): the private site and pipeline buckets, CloudFront with its viewer-request function and release pointer, AWS WAF, the certificate and DNS records, the CodeBuild release project and its schedule, the IAM roles, and the alarms. `edge/viewer-request.js` is the CloudFront Function and `release/release.sh` is the script the release project runs. Neither has run on AWS.

## Checks

`pnpm infra:check` (or `bash infra/check.sh`) runs `terraform fmt -check`, `terraform init -backend=false` and `terraform validate`, checks the syntax of the edge function and runs shellcheck on both scripts. It needs no AWS credentials. When `.tools/terraform` is missing it downloads Terraform 1.17.2 there and checks the archive against HashiCorp's published SHA-256 sums. The provider is downloaded once into the git-ignored `.cache/terraform-plugins/`, and `infra/.terraform/` links to it. `pnpm exec vitest run infra` tests the edge function. `validate` proves syntax, references, types and provider schemas; it proves nothing about IAM semantics, free bucket names, quotas or apply-time errors.

## First apply, per environment (staging first)

1. In the environment's account, create the state bucket named in `environments/<env>.s3.tfbackend` (versioning and Block Public Access on), and a public hosted zone for the hostname, delegated from the parent domain.
2. Replace the example values in `environments/<env>.tfvars`.
3. As Administrator: `terraform -chdir=infra init -backend-config=environments/staging.s3.tfbackend`, then `terraform -chdir=infra apply -var-file=environments/staging.tfvars`.
   - An account can hold only one IAM OIDC provider for GitHub's URL. If one exists, import it before the apply: `terraform -chdir=infra import -var-file=environments/staging.tfvars aws_iam_openid_connect_provider.github arn:aws:iam::<account id>:oidc-provider/token.actions.githubusercontent.com`.
   - Writing the pointer key is the first call to the KeyValueStore API. That API is signed with SigV4A, which accepts only version 2 session tokens; if the call is refused, `aws iam set-security-token-service-preferences --global-endpoint-token-version v2Token` makes the global STS endpoint issue them.
4. Confirm the two SNS email subscriptions from their inboxes. `site-unhealthy` and `data-stale` alarm until the first release is live.
5. Test the function in the CloudFront console with a viewer-request event for `/trials/NCT01234567`: it should answer 301.
6. Start the release project once with its defaults (`aws codebuild start-build --project-name trial-explorer-staging-release`) and watch it publish. It is the build role's first use of the KeyValueStore API, so watch for the same refusal as in step 3.
7. Watch the next scheduled run start a build.
8. Repeat for production. Then create the GitHub environments `staging` and `production`, allow only `main` to deploy to them, and set `AWS_DEPLOY_ROLE_ARN` in each from the `github_deploy_role_arn` output.

## Operations

Roll back: read the ETag, then write the previous release ID with it. Release IDs are the folders under `s3://<site_bucket>/releases/`. Then revert the commit or disable the schedule, or the next run publishes the problem again.

```bash
aws cloudfront-keyvaluestore describe-key-value-store --kvs-arn <release_store_arn> --query ETag --output text
aws cloudfront-keyvaluestore put-key --kvs-arn <release_store_arn> --key release --value <previous release ID> --if-match <ETag>
```

Prune releases by hand, as Administrator, keeping the live release and the 30 newest. Release IDs start with their UTC build time, so they sort by age. The deleted objects stay as old versions for 30 days, so a mistaken prune can be undone in that time. Nothing prunes automatically, because deleting is the operation that can take the site down.

```bash
live=$(aws cloudfront-keyvaluestore get-key --kvs-arn <release_store_arn> --key release --query Value --output text)
aws s3 ls "s3://<site_bucket>/releases/" | awk '{print $2}' | tr -d / | sort | head -n -30 |
  grep -vx "$live" | while read -r id; do aws s3 rm --recursive --only-show-errors "s3://<site_bucket>/releases/$id/"; done
```
