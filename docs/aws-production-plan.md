# AWS production plan

Nothing in this document has been deployed. The Terraform in `infra/` has never been applied to an AWS account, and `infra/release/release.sh` has never run against AWS. `bash infra/check.sh` runs `terraform fmt -check` and `terraform validate` on the Terraform, and the CI workflow runs that script on every pull request.

The plan runs the Clinical Trial Explorer at `trials.example.org`, with a staging copy at `staging.trials.example.org`. The Terraform declares the core path; the account controls (permission sets, SCPs, the organization trail and Cost Anomaly Detection) are described here, not coded. Service behavior, limits and prices were checked against AWS documentation and pricing pages on 2026-11-27.

## Summary

Readers get static files from CloudFront, and nothing runs per request except a path rewrite at the edge. A scheduled build inside AWS refreshes the data twice a day and publishes a complete new release by moving one pointer. A refresh that fails its checks changes nothing that readers see; one that fails the last check, made on the live site, is moved back within about three minutes.

| Area | Decision | Rejected alternative and reason |
|---|---|---|
| Hosting | Private S3 bucket behind one CloudFront distribution per environment, read through origin access control (OAC) | S3 website endpoint: needs a public bucket and plain HTTP to the origin. Amplify Hosting: manages its own distribution, so no custom edge function or release pointer |
| Publication | Each build is uploaded once to an immutable prefix `releases/<releaseId>/`; one KeyValueStore write makes it live | Syncing over live files: readers see a mix during the upload. Switching the origin path: a distribution update takes minutes and drifts from Terraform |
| Clean URLs | `trailingSlash: true` plus a short CloudFront Function | Lambda@Edge: six times the request price plus duration, and it cannot read a KeyValueStore |
| Refresh runner | CodeBuild project started by EventBridge Scheduler twice a day | Lambda, Step Functions, a GitHub Actions schedule, ECS (table in Content updates) |
| Trial pages | Rebuild the whole site from each dataset | Detail JSON fetched in the browser; incremental static regeneration (table in Content updates) |
| Request-path backend | None | API Gateway, Lambda and DynamoDB for 345 records that change daily |
| Data store | JSON files in S3, read through CloudFront | DynamoDB: puts an API on the request path for data the browser reads whole |
| CI credentials | GitHub OIDC role that can only start the release build | Long-lived access keys |
| Edge protection | AWS WAF (IP reputation, per-IP rate limit, core and known-bad-input rules); CSP and HSTS through a response headers policy | Bot Control and Shield Advanced: cost before evidence of need |
| Pricing | CloudFront pay-as-you-go | Flat-rate plans: Free has no KeyValueStore; below Business ($200) only AWS managed response headers policies are allowed, so no CSP |
| Region | Everything in us-east-1 | Split regions: the CloudFront certificate and a CLOUDFRONT-scope web ACL must be in us-east-1 anyway |
| Infrastructure as code | Terraform root module for the core path, checked with `terraform fmt` and `terraform validate`, never applied | Prose only, which leaves permissions vague; a full multi-account platform, too large to review |

## Hosting

```mermaid
flowchart LR
  subgraph cf["CloudFront distribution"]
    waf["AWS WAF web ACL"] --> route{"Path pattern"}
    route -->|"default"| fn["Viewer-request function<br/>trailing slash, index.html,<br/>prefix releases/ID"]
    fn -.->|"get release"| kvs[("KeyValueStore")]
    fn --> edge["Edge cache and<br/>response headers policy"]
    route -->|"/_next/static/* and /errors/*"| edge
  end
  subgraph bucket["S3 site bucket, private"]
    rel["releases/ID/"]
    assets["_next/static/"]
    err["errors/404.html"]
  end
  reader["Reader's browser"] -.->|"DNS"| dns["Route 53 alias A and AAAA"]
  reader -->|"HTTPS GET"| waf
  edge -->|"miss, signed by OAC"| rel
  edge -->|"miss"| assets
  edge -->|"404 replaced by error page"| err
```

- **Distribution.** One per environment, answering for its hostname. It redirects HTTP to HTTPS, accepts TLS 1.2 or later with SNI (`TLSv1.2_2021`), serves HTTP/2 and HTTP/3 over IPv4 and IPv6, allows only GET and HEAD, compresses text with gzip and Brotli, and has the web ACL attached. It uses `PriceClass_100` (North America and Europe): the audience is mostly in North America, and CloudFront bills a request served from outside the class at the cheapest rate inside it, which caps the cost of traffic from costlier regions.
- **Origin.** The S3 REST endpoint of the private site bucket. Origin access control signs every origin request with SigV4, and the bucket policy accepts reads from this distribution only. `/_next/static/*` and `/errors/*` go to the bucket unchanged; every other path runs the viewer-request function first. All three cache behaviors use the AWS managed `CachingOptimized` cache policy and one response headers policy.
- **Clean URLs and release routing.** One CloudFront Function (`infra/edge/viewer-request.js`, runtime `cloudfront-js-2.0`) runs before the cache lookup:
  - A page path without a trailing slash gets a 301 to the slash form, with the query string kept.
  - A path ending in `/` gets `index.html`. A path with an extension (the `.txt` payloads that client-side navigation fetches, `.json` data, `robots.txt`) keeps its name.
  - Every path gets the prefix `/releases/<live releaseId>`, read from the KeyValueStore key `release`, so the edge cache key contains the release ID.
  - A missing key, or the value `none` that Terraform writes before the first release, returns 503.
  - A path that starts with `//` or contains a backslash returns 404, because a redirect to it would send a browser to another site.

  `infra/edge/viewer-request.test.ts` runs the function's source against each of these cases.
- **One request, end to end.** A reader opens `/trials/NCT01234567/`. AWS WAF inspects the request; the function reads the pointer and rewrites the path to `/releases/20261127T160412Z-1a2b3c4/trials/NCT01234567/index.html`; CloudFront looks that key up in its cache. On a miss it fetches the object from S3 with a signed request and keeps it, because no other release can ever use that key. The response leaves with the headers of the response headers policy.
- **Errors.** A custom error response replaces a 404 from S3 with `/errors/404.html`, keeps the status 404 and caches it for 60 seconds. CloudFront holds `s3:ListBucket`, so S3 answers a missing object with 404, not 403. A 403 from S3 is left unmapped: it can only mean a broken permission, and the smoke check and health check then see an error instead of a page that looks like "not found".
- **TLS and DNS.** An ACM certificate in us-east-1, validated through a DNS record in Route 53, which ACM renews on its own while that record stays in place. Alias A and AAAA records point the hostname at the distribution. If the zone has CAA records, one must allow an Amazon CA domain such as `amazon.com`.
- **Logging.** CloudFront standard logging (v2) sends access logs as JSON to CloudWatch Logs, kept 30 days, with an explicit field list. It leaves out the query string, the Referer, cookies and `X-Forwarded-For`: filter text can describe a reader's health condition, and a same-origin Referer carries it.

## Storage

- **Site bucket** `trial-explorer-<env>-site-<account id>`: `releases/<releaseId>/` holds one release (the static export without the hashed assets, plus `release.json`); `_next/static/` holds the content-hashed assets of every build and only grows; `errors/404.html` is a copy of the live release's 404 page.
- **Pipeline bucket** `trial-explorer-<env>-pipeline-<account id>`: `snapshots/<snapshotId>/raw.tar.gz` is the `data/raw/` folder as fetched (1.9 MB for the current 345 trials) and `snapshots/<snapshotId>/validation-report.json` records what the data build accepted or rejected. It is never served. Two buckets, because everything in the site bucket is public by design and CloudFront can read only that bucket, so no path trick at the edge reaches raw or rejected data.
- **Both buckets** have all four Block Public Access settings, ACLs disabled (bucket owner enforced), SSE-S3 encryption, versioning, expiry of noncurrent versions after 30 days, abandoned multipart uploads aborted after a day, a bucket policy that refuses requests without TLS, and `prevent_destroy` in Terraform.
- **Retention.** Current objects never expire. A release measures about 80 MB in the 2026-11-27 build: 2,098 files, of which 5.1 MB are the data files and the rest are the HTML and payload files of the 345 trial pages and the other pages. At about 50 releases a month that is 4 GB a month, 48 GB and $1.10 a month after a year. Deleting is the risky operation, so pruning is a manual step that keeps the live release and the 30 newest (`infra/README.md` has the command).
- **`release.json`** is written last into each release and served at `/release.json`:

```ts
export interface ReleaseRecord {
  releaseId: string;              // "20261127T160412Z-1a2b3c4": UTC build time and first 7 characters of the commit
  gitSha: string;                 // full commit SHA that was built
  snapshotId: string;             // "20261127T160012Z": snapshots/<snapshotId>/ in the pipeline bucket
  dataTimestamp: string;          // from data/raw/fetch.json: ClinicalTrials.gov's data version
  recordCount: number;            // manifest counts.trials
  snapshotSource: "fetch" | "live";
  builtAt: string;                // ISO 8601, UTC
}
```

- **Release pointer.** The KeyValueStore `trial-explorer-<env>-release` holds one key, `release`, whose value is the live release ID. Terraform creates the key with the value `none` and ignores later changes to it, so a later `terraform apply` never rolls production back.

## Content updates

A release is a function of two inputs: a commit and a raw snapshot. One CodeBuild project builds every release, and it is started in two ways:

- **Scheduled refresh.** EventBridge Scheduler at `cron(0 4,16 * * ? *)` UTC in production and one hour earlier in staging, with the project default `SNAPSHOT_SOURCE=fetch`, building the head of `main`. 16:00 UTC is 08:00 or 09:00 in Seattle, depending on daylight saving time, so a failure is seen at the start of the workday; the 04:00 run retries every failure twelve hours later without paging anyone.
- **Code deploy.** The GitHub Actions deploy job after a merge, with `SNAPSHOT_SOURCE=live`, building that commit with the live release's snapshot. Code deploys never call ClinicalTrials.gov, so an upstream outage cannot block a code fix and the data date does not move.

```mermaid
flowchart TD
  sched["EventBridge Scheduler<br/>04:00 and 16:00 UTC"] -->|"StartBuild, with a retry policy"| build
  sched -.->|"could not start"| dlq[("SQS dead-letter queue")]
  gh["GitHub Actions after a merge<br/>OIDC role"] -->|"commit SHA, SNAPSHOT_SOURCE=live"| build
  build["CodeBuild release build<br/>commit must be on main"] --> src{"Snapshot source"}
  src -->|"fetch"| api["Fetch from ClinicalTrials.gov API v2"]
  api -->|"same data version and commit"| skip["Publish nothing"]
  api -->|"new data"| save["Store raw snapshot in pipeline bucket"]
  src -->|"live"| load["Load the live release's snapshot"]
  save --> validate{"Validate data and<br/>record-count gate"}
  load --> validate
  validate -->|"pass"| nb["next build and page count check"]
  nb --> upload["Upload assets, then release files,<br/>release.json last, count objects"]
  upload --> flip["Point KeyValueStore at the new release"]
  flip --> smoke{"Smoke check through CloudFront"}
  smoke -->|"pass"| published["Publish 404 page, put metrics"]
  smoke -->|"fail"| back["Point back to the previous release"]
  api -->|"down after retries"| keep
  validate -->|"fail"| keep
  nb -->|"fail"| keep
  upload -->|"fail"| keep
  back --> keep["Stop: live release keeps serving, date unchanged"]
  keep --> routine["Alarm release-build-failed, routine topic"]
  dlq --> dlqalarm["Alarm refresh-dlq, routine topic"]
  skip --> metric["Metric DataRefreshSucceeded"]
  published -->|"fetch runs"| metric
  metric -.->|"absent for 30 hours"| stale["Alarm data-stale, routine topic"]
```

| Runner | Verdict |
|---|---|
| CodeBuild started by EventBridge Scheduler (chosen) | A refresh produces a rebuilt Next.js site, and CodeBuild is the managed build runner: the Node toolchain, per-minute billing, logs, an IAM role and a concurrency limit. Scheduler has a retry policy and a dead-letter queue for starts that fail |
| Lambda on a schedule | Right if the refresh only rewrote JSON; `next build` would need the whole toolchain packaged as a container image |
| Step Functions | Would orchestrate a linear script whose only failure policy is "stop and keep the live release" |
| GitHub Actions schedule | GitHub may delay scheduled runs under load or drop some, and disables them after 60 days without activity in a public repository. A dropped or disabled run leaves no failed run to alert on, while a scheduled start that fails here goes to the dead-letter queue and raises `refresh-dlq` |
| ECS Fargate | A cluster, a task definition, an image pipeline and VPC networking for a job of a few minutes |

`infra/release/release.sh` runs these steps in order; the order is the design.

1. Read the live release ID from the KeyValueStore and download its `release.json` (skipped while the value is `none`). Every later decision compares against it.
2. Snapshot. `fetch` runs `pnpm data:fetch`; if the data version (`dataTimestamp`) and the commit both equal the live release's, it puts the success metric and stops, because there is nothing new. Otherwise it stores `data/raw/` as `snapshots/<snapshotId>/raw.tar.gz` before anything else, so every release can be rebuilt from its commit and snapshot. `live` downloads the live release's snapshot into `data/raw/`.
3. Run `pnpm data:build`: the pipeline's schema and dataset rules, including absolute bounds of 276 to 690 trials (`pipeline/config.ts`) that no build setting overrides. On fetch runs the validation report is stored beside the snapshot, pass or fail; a failure stops the build.
4. Relative gate: the trial count must stay between 80% and 150% of the live release's, unless an operator starts the build with `ALLOW_LARGE_CHANGE=true` after reading the report.
5. Run `pnpm build` for the domain root. Check that `out/index.html`, `out/404.html` and `out/data/manifest.json` exist and that the number of `out/trials/NCT*/index.html` pages equals the trial count.
6. Upload the hashed assets (`aws s3 sync --size-only` into `_next/static/`), then every other file into `releases/<releaseId>/` (`.txt` files as `text/plain; charset=utf-8`), then `release.json` last.
7. Check that the object count under the new prefix equals the local file count plus one. The CLI already sends a checksum with each upload, and S3 rejects a corrupted one.
8. Move the pointer: read the store's ETag, then the pointer, and stop if the pointer no longer holds the value from step 1 (an operator rolled back during the build). Otherwise write the new ID with that ETag in `--if-match`, so two writers cannot both succeed.
9. Smoke check through the public hostname: poll `/release.json` every 5 seconds for up to 2 minutes until it shows the new ID, then expect 200 for `/`, `/data/manifest.json` and one trial page, `text/plain` for that page's `index.txt`, and 404 for `/no-such-page/` (with a trailing slash, so the function does not redirect it). On any failure, put the previous ID back and exit 1.
10. Copy `out/404.html` to `errors/404.html`, then put the metric `ReleasePublished` and, on fetch runs, `DataRefreshSucceeded` (namespace `TrialExplorer`, dimension `Environment`).

**Validation.** Three layers gate the pointer move: the pipeline's schema and dataset rules, the record-count gates, and the build output checks, followed by the upload count. The fourth layer, the smoke check, runs after the move, because only a request through the public hostname exercises DNS, TLS, AWS WAF, the function and the pointer together. A release that fails it is live for up to about three minutes (2 minutes of polling, then five requests of up to 10 seconds each) before the pointer moves back. If that move back fails, or the build is stopped before the check ends, the script's exit trap puts the metric `RollbackFailed`, which pages; a build killed outright cannot run the trap.

**Atomicity.**

- No reader sees a release before step 8. After it, every request except hashed assets resolves inside one release prefix, and edges pick up the change within a few seconds.
- Hashed assets are content-addressed and never deleted, so a page left open from an older release keeps loading its chunks.
- That page's next client-side navigation fetches a payload from the new release; Next.js sees a different build ID in it and loads the page in full.
- The remaining window is a page whose HTML was served before the move and whose `/data/trials.json` request arrives after it. The overview checks the file's SHA-256 against the manifest it was built with and shows a warning.

| Trial pages | Gains | Costs | Verdict |
|---|---|---|---|
| Rebuild the site for each dataset (chosen) | Full HTML for every trial (search engines, link previews, no loading state); pages and data in one release, so publishing and rollback are one pointer write | Needs the build toolchain; a new trial appears at the next run | Right at 345 trials and a build of a few minutes |
| Page shell plus detail JSON fetched in the browser | A refresh only writes JSON, which a small Lambda function could do | Record pages lose server-rendered content and need loading and error states; code and data versions can drift apart | Rejected |
| Incremental static regeneration or server rendering (OpenNext on Lambda, or Amplify Hosting compute) | Per-trial freshness in minutes; scales to large catalogs | A server on the request path with a cost floor, cold starts and patching; the static export ends | Later, at the trigger in Backend responsibilities |

**Rollback.** An operator with the ReleaseOperator permission set lists `s3://<site bucket>/releases/`, reads the ETag with `aws cloudfront-keyvaluestore describe-key-value-store`, and writes the previous ID with `aws cloudfront-keyvaluestore put-key --key release --value <id> --if-match <etag>`. Edges follow within seconds, with no rebuild and no invalidation, and the old objects are often still cached. The operator then stops the cause, by reverting the commit on `main` or, when bad data passed the gates, by disabling the schedule; otherwise the next run publishes the problem again.

**"Data as of" stays true.** The site shows `source.dataTimestamp`, ClinicalTrials.gov's own data version, from the manifest inside the release it was built with; the About page also shows `source.fetchedAt`. A failed refresh publishes nothing, a refresh that finds nothing new publishes nothing, and a code deploy reuses the live snapshot, so the date never claims data the site does not have. The `data-stale` alarm covers the date falling behind.

## Backend responsibilities

- **Does:** one scheduled job that fetches the data (one API request), keeps the raw snapshot, normalizes and validates it, builds the static site, publishes it by pointer, verifies it and records metrics; storage of snapshots and releases.
- **Does not:** run anything on the request path (no API, database or server rendering; the edge function only rewrites a path); hold user data (no accounts, cookies, forms or analytics); hold secrets (the registry API is public and CI uses OIDC); change upstream facts.
- **Why no API at this size:** the 345 records fit in one file of 98,559 bytes with gzip (`public/data/trials.json`, measured on the 2026-11-27 data), which the browser loads once. Filtering and counting them takes milliseconds in the browser, and the chart and the list come from that one array, which keeps chart counts equal to list counts. The data changes twice a day, so computing per request would repeat the same work. An API would add a server to secure and pay for on every request.

| Growth step | Measurable trigger | Change |
|---|---|---|
| Split the data file | `trials.json` above about 500 KB compressed, or first-load data over the frontend's 120 KB budget | A slim index plus per-facet or per-page files, still static |
| Search | Full-text search across descriptions and eligibility | First a static index built with the site and loaded on demand; OpenSearch only when that index is too large to ship (roughly 10,000 long records) or ranking needs server features, which brings a search API onto the request path |
| Accounts, saved searches, alerts | Saved state must follow a person across devices (a bookmarked URL already saves a search) | Cognito, an API Gateway HTTP API, Lambda and DynamoDB keyed by user, after a privacy review |
| Editorial content | Non-engineers publish plain-language text or glossary changes with review | A headless CMS (Webiny, itself serverless on AWS) with roles and a publishing workflow whose webhook starts the same release build |
| Incremental regeneration or server rendering | Updates needed within minutes, or full builds over about 15 minutes (around 10,000 pages) | A Next.js server runtime (OpenNext on Lambda behind the same CloudFront, or Amplify Hosting compute) with on-demand revalidation of changed trials |

## Permissions

| Principal | Trust | Allowed | Explicitly not allowed |
|---|---|---|---|
| Release builder (CodeBuild service role) | `codebuild.amazonaws.com`, with `aws:SourceAccount` and `aws:SourceArn` = the project | `logs:CreateLogStream`, `logs:PutLogEvents` on its log group; `s3:GetObject`, `s3:PutObject` on `<pipeline>/snapshots/*`; `s3:GetObject` on `<site>/releases/*`; `s3:PutObject` on `<site>/releases/*`, `<site>/_next/static/*`, `<site>/errors/*`; `s3:ListBucket` on the site bucket for the prefixes `releases/` and `_next/static/`; `DescribeKeyValueStore`, `GetKey`, `PutKey` on the release store; `cloudwatch:PutMetricData` only when `cloudwatch:namespace` is `TrialExplorer` | Any S3 delete, bucket settings, `DeleteKey`, distribution or function changes, IAM |
| Scheduler role | `scheduler.amazonaws.com`, with `aws:SourceAccount` and `aws:SourceArn` = the default schedule group | `codebuild:StartBuild` on the release project; `sqs:SendMessage` on the dead-letter queue | Everything else |
| GitHub deploy role | GitHub's OIDC provider, for jobs in this repository's GitHub environment of the same name; 1-hour sessions | `StartBuild` and `BatchGetBuilds` on the release project; `logs:GetLogEvents` on its log group, to print a failed build's log | Overriding the buildspec, source, image, or any environment variable except `SNAPSHOT_SOURCE`; any S3, CloudFront or KeyValueStore access |
| CloudFront (OAC) | Site bucket policy: `cloudfront.amazonaws.com` with `AWS:SourceArn` = the distribution | `s3:GetObject` on `<site>/*`; `s3:ListBucket` on the site bucket | The pipeline bucket |

- **The GitHub trust and denies.** The trust requires `aud` = `sts.amazonaws.com` and `sub` = `repo:inspector123/clinical-trial-explorer:environment:<env>`. StartBuild accepts overrides that would let a caller run its own commands under the builder's role: another buildspec, another source, another image, or environment variables such as `BASH_ENV` or `NODE_OPTIONS`. Four Deny statements refuse them: a `Null` check (key present) on `codebuild:source.buildspec`, `codebuild:source.location` and `codebuild:environment.image`, and `ForAnyValue:StringNotEquals` on `codebuild:environment.environmentVariables.name` with `SNAPSHOT_SOURCE`. The CodeBuild authorization reference lists all four keys for StartBuild. They are separate statements because the keys inside one condition block must all match for a statement to apply. The buildspec lives in Terraform, not in the repository, and refuses any commit that is not on `main` (`git merge-base --is-ancestor`), so only merged code is released.
- **What a compromised build could do.** The builder can write objects and move the pointer, but it cannot delete anything or change a setting. A bad release is undone by one pointer write. Overwriting a shared asset under `_next/static/` is worse: it changes every release that uses the file, live included, and a rollback does not help. The failure table gives the recovery, and write-once uploads (in What this plan leaves out) would prevent it.
- **Bucket policies**, on both buckets unless noted: allow CloudFront to read (site bucket only); deny every action when `aws:SecureTransport` is false; deny `s3:DeleteObjectVersion`, `s3:PutBucketVersioning`, `s3:PutLifecycleConfiguration`, `s3:PutBucketPolicy` and `s3:DeleteBucketPolicy` to every principal whose ARN does not match the Administrator permission set's role. Nobody else can destroy history or remove these rules. Lifecycle expiry is done by S3 itself and is not blocked by these denies.
- **Humans** sign in through IAM Identity Center with MFA; there are no IAM users and no access keys. Permission sets: ReadOnly (AWS managed `ReadOnlyAccess`, the whole team); ReleaseOperator (ReadOnly plus `StartBuild` and `StopBuild` on the release project with the same override denies, except that it may also set `ALLOW_LARGE_CHANGE`; `DescribeKeyValueStore`, `GetKey` and `PutKey` for rollback; `scheduler:GetSchedule` and `scheduler:UpdateSchedule` on the refresh schedule, with `iam:PassRole` on the scheduler role, to pause it); Administrator (`AdministratorAccess`, 1-hour sessions, a small group, for Terraform applies and break-glass work). The root user has MFA and no access keys.
- **Account guardrails** come from organization SCPs: deny `iam:CreateUser` and `iam:CreateAccessKey`; deny leaving the organization; deny stopping or deleting CloudTrail; deny regional services outside us-east-1, with the usual exemptions for global services such as IAM, CloudFront and Route 53. An organization trail records management events plus write data events for both buckets and for the KeyValueStore. Pointer changes are data events (`AWS::CloudFront::KeyValueStore`), so without that selector the audit trail would not show who published or rolled back.
- **Encryption:** SSE-S3 at rest and TLS 1.2 or later in transit. Customer managed KMS keys are left out because every served object is public by design.
- **Cirro's model.** The site belongs in a Cirro-owned account separate from any customer or PHI workload, so a compromise of a public site has no path to protected data. If a customer wanted the explorer inside its own AWS organization, the root module would become a module instantiated in a dedicated account there. Their SCPs would apply (a region rule needs a us-east-1 exception for CloudFront, ACM and WAF). A required customer managed key would switch the buckets to SSE-KMS, with a key policy that lets `cloudfront.amazonaws.com` decrypt for this distribution only. Every role would take their permissions boundary (the variable `permissions_boundary_arn`), and Cirro would deploy through a role the customer owns, can audit in its own CloudTrail and can revoke.
- **HIPAA.** The explorer handles no PHI. The source is a public registry, the fetch excludes contact details, the site sets no cookies and has no analytics, and the logs drop query strings and referrers and keep IP addresses for 30 days. Staying outside the HIPAA boundary is simpler than bringing a public site into it.

## Failure handling

Alarms go to two SNS topics: `urgent` (readers are affected now; it pages the on-call engineer through the paging tool's email integration) and `routine` (team channel, next business day). Stale data is routine, because the site keeps serving the last good release with its true date. Undoing a bad release takes one pointer write, under a minute. Versioning keeps every overwritten or deleted object for 30 days; after that its old version expires, and a release is rebuilt from its commit and snapshot instead (about ten minutes).

| Failure | Detection | Automatic response | Operator action |
|---|---|---|---|
| ClinicalTrials.gov down, slow or rate limiting | The fetch gives up after its own retries; `release-build-failed` | The build stops before uploading; the live release and its date stay; next run in 12 hours | None for one failure; after `data-stale`, check upstream status and the build log |
| Response shape changed | Schema validation in `pnpm data:build` fails | No publish; the validation report is stored beside the raw snapshot | Fix the normalizer in a pull request; the deploy rebuilds from the live snapshot |
| Far fewer or far more records | Outside 80% to 150% of the live release (release script), or outside 276 to 690 trials (pipeline) | No publish | Read the report. A real change inside the absolute bounds: start a build with `ALLOW_LARGE_CHANGE=true`. Outside them: a reviewed commit moves the bounds in `pipeline/config.ts`, and the next fetch build publishes. A change that large gets a second person's review by design |
| Build times out (20 minutes) or is throttled | `release-build-failed`; a scheduled start that cannot be made goes to the dead-letter queue once the schedule's retry policy (up to 10 attempts within an hour) is used up, which raises `refresh-dlq`; a refused GitHub deploy fails its job | The live release is unchanged | Read the log or the queue message; raise the compute type or fix the permission |
| Partial upload | Object count check before the move; per-object checksums | The pointer never moves; the partial prefix is never referenced | None |
| Bad release that passed the gates | The smoke check; `site-unhealthy`, `cloudfront-5xx`, reader reports | A failed smoke check moves the pointer back within about three minutes | If it got past the smoke check: put the previous ID back (seconds), then revert the commit or disable the schedule |
| Move back fails, or the build stops before its smoke check ends | `rollback-failed` (urgent), put by the script's exit trap; `site-unhealthy` if the release is broken | None | Check the site; put the previous ID back |
| Pointer deleted or set to a missing release | `site-unhealthy` (503 or 404 everywhere) | Automated roles cannot delete the key; Terraform ignores its value | Put the last good ID back from the build history |
| Shared asset under `_next/static/` overwritten | Reader reports, `cloudfront-5xx`; CloudTrail shows the write | None; a rollback serves the same file | Copy the previous version back (within 30 days), then invalidate `/_next/static/*`. Browsers that already loaded the bad file may keep it for up to a year |
| S3 or us-east-1 outage | `cloudfront-5xx`, `site-unhealthy`; builds fail | Edges keep serving cached objects (release objects may stay cached for a year) and the last propagated pointer; nothing moves | Wait; add the replica bucket from What this plan leaves out if this recurs |
| Traffic spike or abusive client | `traffic-spike`, WAF metrics, budget alert | The cache absorbs reads; the rate rule answers 429 to an IP over 3,000 requests in 5 minutes; Shield Standard absorbs network floods | Read the WAF logs; add an IP set, geographic or challenge rule; consider Bot Control |
| Certificate near expiry | `certificate-expiring` (`DaysToExpiry` below 30) | ACM renews DNS-validated certificates 45 days before they expire | Restore the validation CNAME or the CAA entry |
| Objects deleted or overwritten by mistake | `site-unhealthy`, a rise in 404s | Versioning keeps prior versions for 30 days; only Administrators can delete versions; `prevent_destroy` stops Terraform from deleting buckets | Remove the delete markers within 30 days, or rebuild the release from its commit and snapshot |
| Two builds overlap | None needed | The concurrency limit of 1 refuses the second start, which fails visibly as above; `--if-match` makes a stale pointer write fail | None |
| GitHub unreachable, or refusing an anonymous clone (GitHub may require authentication for public clones during unusual traffic) | The clone fails; `release-build-failed` | The live release is unchanged; the next run retries | None for one failure; if it recurs, connect the project to GitHub through AWS CodeConnections so clones authenticate |

## Public attack surface

- The surface is one hostname serving static files over GET and HEAD, with no cookies, forms or server code. Query strings never reach the origin, and the bucket is private.
- **AWS WAF** web ACL (CLOUDFRONT scope, default allow), rules in priority order: `AWSManagedRulesAmazonIpReputationList` (25 WCU); a rate-based rule of 3,000 requests per IP per 5 minutes that blocks with 429 (2 WCU; generous because hospitals and universities put many readers behind one address, so review two weeks of WAF logs after launch and lower it); `AWSManagedRulesCommonRuleSet` (700 WCU); `AWSManagedRulesKnownBadInputsRuleSet` (200 WCU). That is 927 WCU, under the 1,500 that the current price includes. For a static site the managed groups mostly cut probe noise; they are in place when the platform later gains API routes. AWS Shield Standard covers network-layer floods at no charge.
- **Response headers policy:** `Strict-Transport-Security: max-age=31536000; includeSubDomains` (preload is a decision for the owner of the parent domain); `Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`; `X-Content-Type-Options: nosniff`; `X-Frame-Options: DENY`; `Referrer-Policy: strict-origin-when-cross-origin` (search text never leaves in a Referer); `Permissions-Policy: camera=(), microphone=(), geolocation=()`. Staging adds `X-Robots-Tag: noindex, nofollow`.
- **Why `'unsafe-inline'`.** A static export inlines each page's React Server Components payload as scripts that differ per page; nonces need a server, and hashes would need per-page headers. The risk is small because the site renders no user-supplied HTML and React escapes the registry text. `style-src` allows the inline style attributes that set chart bar widths.
- **OWASP Top 10 (2025 edition):**
  - Broken access control: private bucket, OAC, least-privilege roles; the function refuses paths that would redirect off the site.
  - Security misconfiguration: everything in Terraform, Block Public Access, managed rules, security headers.
  - Software supply chain failures: lockfiles, `pnpm install --frozen-lockfile`, provider hashes pinned in the Terraform lock file, Dependabot updates.
  - Cryptographic failures: TLS 1.2 or later, HSTS.
  - Injection: no server code or queries, CSP, escaped output.
  - Software or data integrity failures: OIDC deploys, main-only releases, validation of upstream data.
  - Security logging and alerting failures: the logs and alarms in Observability and alarms.

## Caching and invalidation

| Path | Stored at | `Cache-Control` | Edge | Browser |
|---|---|---|---|---|
| `/_next/static/*` | `_next/static/` | `public, max-age=31536000, immutable` | 1 year | 1 year, never revalidated |
| HTML, `.txt` payloads, `/data/*.json`, `/release.json`, `robots.txt`, `sitemap.xml` | `releases/<releaseId>/` | `public, max-age=0, s-maxage=31536000, must-revalidate` | 1 year (the key contains the release ID) | Revalidates on every use; the ETag gives a 304 |
| `/errors/404.html` | `errors/` | `public, max-age=0, s-maxage=300` | 5 minutes | Revalidates |
| 404 responses | None | None | 60 seconds (error caching minimum TTL) | None |

- **Cache key:** the managed `CachingOptimized` policy, which keeps query strings, headers and cookies out of the key and caches gzip and Brotli copies separately. Query strings (`?q=`, `?v=`, `_rsc`) are read by the browser only; keeping them out of the key also stops anyone from bypassing the cache with random values.
- **Invalidation is never part of a release.** A new release brings new keys; a rollback returns to old keys that are often still warm. The only mutable objects are `errors/404.html` (5-minute edge TTL) and the pointer, which is read on every request. No automated role holds `cloudfront:CreateInvalidation`; the one manual invalidation in this plan is the recovery from an overwritten shared asset.
- The frontend's `?v=<hash>` on `/data/trials.json` still versions the browser cache, and it is needed on GitHub Pages, where that file is mutable.

## Observability and alarms

All metrics are in us-east-1, where CloudFront, Route 53 health check and ACM certificate metrics for this setup are published.

| Alarm | Condition | Topic |
|---|---|---|
| `site-unhealthy` | Route 53 HTTPS health check on `/release.json` every 30 seconds from three regions; `HealthCheckStatus` minimum below 1 for 3 consecutive minutes | urgent |
| `cloudfront-5xx` | `5xxErrorRate` above 5% for 3 consecutive 5-minute periods | urgent |
| `rollback-failed` | `TrialExplorer/RollbackFailed` at least 1 in a minute: the release script exited while a new release may have been live without a passed smoke check | urgent |
| `data-stale` | `TrialExplorer/DataRefreshSucceeded` sum below 1 in each of the last 30 hourly periods, with missing data counted as breaching (two scheduled runs in a row failed) | routine |
| `release-build-failed` | `AWS/CodeBuild FailedBuilds` at least 1 in 5 minutes | routine |
| `refresh-dlq` | Dead-letter queue `ApproximateNumberOfMessagesVisible` at least 1 | routine |
| `certificate-expiring` | `AWS/CertificateManager DaysToExpiry` below 30 | routine |
| `traffic-spike` | CloudFront `Requests` above 20,000 in 5 minutes, about 200 times the expected average of about 100 (health checks included) | routine |
| Budget | AWS Budgets: actual cost above 80% or forecast above 100% of $40 (staging $25) | routine (email) |

- The health check requests `/release.json` rather than `/`: it travels the same path as a page (DNS, TLS, WAF, the function, the pointer and the release prefix) but is a few hundred bytes. That matters because Route 53 documents a request about every two seconds from its default health checkers; this check uses three of the eight health checker regions, the minimum allowed.
- Logs: CodeBuild 90 days; CloudFront access logs 30 days, with the field list from Hosting; WAF logs 30 days, blocked and counted requests only, with the query string and the Referer header redacted. AWS Cost Anomaly Detection, which has no charge, watches spending for the whole organization from the management account.

## CI/CD

- Pull requests run the existing type check, lint, test, build and end-to-end job (its `pnpm test` includes the edge function's tests), plus an `infra` job that runs `bash infra/check.sh`: `terraform fmt -check`, `terraform validate`, the edge function's syntax and shellcheck of both scripts.
- Pushes to `main` deploy the GitHub Pages demo.
- Production is described here and has no workflow in the repository, because it cannot run without an account. After each merge, a `deploy-staging` job and then a `deploy-production` job run, each in a GitHub environment whose deployment branch rule allows only `main`:

```yaml
    environment: production
    permissions: { id-token: write, contents: read }
    steps:
      - uses: aws-actions/configure-aws-credentials@v6
        with: { role-to-assume: "${{ vars.AWS_DEPLOY_ROLE_ARN }}", aws-region: us-east-1 }
      - run: |
          id=$(aws codebuild start-build --project-name trial-explorer-production-release \
            --source-version "$GITHUB_SHA" \
            --environment-variables-override name=SNAPSHOT_SOURCE,value=live,type=PLAINTEXT \
            --query build.id --output text)
          while status=$(aws codebuild batch-get-builds --ids "$id" --query 'builds[0].buildStatus' --output text) \
            && [ "$status" = IN_PROGRESS ]; do sleep 15; done
          if [ "$status" != SUCCEEDED ]; then
            stream=$(aws codebuild batch-get-builds --ids "$id" --query 'builds[0].logs.streamName' --output text)
            aws logs get-log-events --log-group-name /aws/codebuild/trial-explorer-production-release \
              --log-stream-name "$stream" --query 'events[-40:].message' --output text
            exit 1
          fi
```

- Terraform: an Administrator applies after review, staging first. With a real account, pull requests that touch `infra/` would also get a `terraform plan` from a read-only role.
- Production adds Dependabot version updates for npm packages, GitHub Actions and the Terraform provider; the lockfiles make builds reproducible.

## Environments and accounts

- AWS Organizations with a management account (Identity Center, SCPs, billing), a log-archive account (the organization trail), and one workload account each for staging and production. Separate accounts give each environment its own permissions, quotas and blast radius, so a mistake in staging cannot reach production, and the log archive keeps the audit trail out of reach of the workload accounts.
- The same Terraform root module serves each environment, with its own `.tfvars` and state. The provider's `allowed_account_ids` refuses to apply one environment's variables to the other account.
- Staging differs only in hostname, the `noindex` header, a refresh one hour earlier (so an upstream change breaks staging first), alarms that go to the team channel instead of paging, and a $25 budget. It keeps the same WAF rules, so false positives show up before production.
- Every merge deploys staging, then production. Each environment refreshes its own data.
- The GitHub Pages demo serves the committed snapshot and is not part of AWS.

## Cost

us-east-1 list prices, checked 2026-11-27. Assumptions:

- 10,000 visits and 50,000 page views a month, at 8 requests and 200 KB per page view: 400,000 reader requests and 10 GB.
- About 500,000 small health check requests: Route 53 sends about one every two seconds from its eight default regions, and this check uses three.
- About 50 published releases a month, of about 2,100 objects and 80 MB each, as measured on the current build.
- 80 builds a month: 50 publish in about 4 minutes, and 30 stop early after about 2.

| Item (production) | Arithmetic | Per month |
|---|---|---|
| CloudFront data transfer | 10.5 GB × $0.085 | $0.89 |
| CloudFront HTTPS requests | 0.9 M × $0.01 per 10,000 | $0.90 |
| CloudFront Functions and KeyValueStore reads | 0.7 M invocations (half the reader requests plus every health check) × $0.10 per million, and as many reads × $0.03 per million | $0.09 |
| KeyValueStore API calls by release builds | about 230 calls × $1 per 1,000 | $0.23 |
| AWS WAF | $5 web ACL + 4 rules × $1 + 0.9 M requests × $0.60 per million | $9.54 |
| S3 | storage 24 GB (average over the first year) × $0.023 = $0.55; uploads 50 × 2,100 objects × $0.005 per 1,000 = $0.53; cache-miss reads $0.06 | $1.14 |
| CodeBuild | 260 build minutes × $0.005 (general1.small) | $1.30 |
| CloudWatch | 8 alarms × $0.10 = $0.80; 3 custom metrics at $0.30 a month, billed only for hours with data, about $0.05; 0.5 GB of logs × $0.50 = $0.25 | $1.10 |
| Route 53 | hosted zone $0.50; HTTPS health check $0.75 + $2.00 at the non-AWS-endpoint rate ($1.50 or less if Route 53 bills it as an AWS endpoint) | $3.25 |
| CloudTrail | about 100,000 write data events × $0.10 per 100,000 | $0.10 |
| Scheduler, SQS, SNS, ACM, Budgets | 60 schedule invocations, a few queue messages and emails, a free public certificate, a free budget | $0.00 |
| Total | | about $19 |

- The always-free allowances (CloudFront: 1 TB, 10 million requests, 2 million function invocations and 2 million KeyValueStore reads; CodeBuild: 100 minutes; CloudWatch: 10 alarms, 10 metrics and 5 GB of logs) would remove about $3.50. In an AWS organization they apply once to the combined usage of all accounts, so the table does not count them.
- AWS WAF is half of the bill. From 2027-02-01 AWS WAF charges $0.01 an hour per protected resource (about $7.30 a month) plus $0.60 per million requests, with no charge for web ACLs, rules or rule groups. The WAF line becomes $7.84, and Bot Control at the common level comes without extra charge.
- Staging costs about $17, almost all of it fixed charges (WAF, the health check, alarms). Both environments: about $36 a month.
- At 100 times the reader traffic (40 million requests and 1 TB): transfer $85, requests $40.50, functions and reads $2.67, WAF $9 + $24.30, and the other lines about $7: about $170 a month at list price, or about $75 where the always-free CloudFront allowance applies.
- Flat-rate plans: Free ($0, sized for 1 million requests, which this load fits) has no KeyValueStore, no custom response headers policies and no access logs. Pro ($15, sized for 10 million) allows only AWS managed response headers policies, so no CSP. Business ($200, sized for 125 million) would be needed at 100 times the traffic. Pay-as-you-go is cheaper than Business at every level expected here. A flat rate would cap the bill during an attack, which is the reason to revisit the choice after the first costly incident.
- Cost guard: AWS Budgets at $40 (a little over twice the expected bill) with alerts at 80% of actual and 100% of forecast cost, plus Cost Anomaly Detection.

## Infrastructure as code

`infra/` covers the core path in about 1,150 lines of Terraform (about 1,500 with comments and blank lines): buckets and their policies, CloudFront with the function, the KeyValueStore and the logging delivery, WAF, the certificate and DNS records, the health check, the CodeBuild project with its schedule and dead-letter queue, the three roles, the alarms and the budget. Provider `hashicorp/aws` `~> 6.74`, Terraform 1.11 or later (for the S3 backend's `use_lockfile`), checked with 1.17.2; the lock file pins provider hashes for Linux and macOS.

| Section of this document | Where it lives |
|---|---|
| Hosting | `infra/cdn.tf` (distribution, function, pointer, headers, access logs), `infra/dns.tf` (certificate, records, health check), `infra/edge/viewer-request.js` |
| Storage | `infra/storage.tf` (buckets, their settings and bucket policies) |
| Content updates | `infra/release.tf` (build project, buildspec, schedule, dead-letter queue), `infra/release/release.sh` |
| Permissions | `infra/iam.tf` (the three roles) and the bucket policies in `infra/storage.tf` |
| Public attack surface | `infra/waf.tf` and the response headers policy in `infra/cdn.tf` |
| Observability and alarms | `infra/monitoring.tf` (topics, alarms, budget) |
| Environments and accounts | `infra/environments/` (variables and state settings per account) and `infra/providers.tf` |

`bash infra/check.sh` runs `terraform fmt -check` and `terraform validate`, and the CI workflow runs it on every pull request; the configuration has never been applied. `validate` proves syntax, references, types and provider schemas. It does not prove IAM semantics, that bucket names are free, quotas, ACM validation or apply-time errors, and this document claims none of those. The first real apply, staging first, is a checklist in `infra/README.md`: create the state bucket and hosted zone, apply as Administrator, confirm the two email subscriptions, test the function, start the release project once and watch it publish, and set `AWS_DEPLOY_ROLE_ARN` in each GitHub environment. Terraform's write of the pointer key and that first build are the first calls to the KeyValueStore API, which is signed with SigV4A and accepts only version 2 session tokens; the README gives the account setting that fixes a refusal.

## What this plan leaves out

- **Write-once uploads.** A bucket policy can require the `If-None-Match` header on uploads (the `s3:if-none-match` condition key), which would stop any build from overwriting a shared asset under `_next/static/` or an existing release. The upload step would then have to send that header with every object, and this plan has not verified that `aws s3 sync` can. Trigger: before anyone outside the reviewers of `main` can change what the build runs.
- **Cross-region replica and origin failover.** Edge caching covers short S3 outages for a static site, and replication lag would have to gate the pointer move. Trigger: an availability target, or an outage that hurt readers.
- **Bot Control and challenge actions.** $10 a month plus request fees until February 2027, and scraping public-domain data harms no one by itself. Trigger: bot traffic in the WAF logs that costs money or slows the site.
- **`AWSManagedRulesAnonymousIpList`.** It blocks VPN users, and people researching a diagnosis often use one; its hosting-provider list would also block the build's smoke check, which runs from AWS addresses.
- **Shield Advanced** ($3,000 a month), Origin Shield (origin load is a few thousand S3 reads a day) and a VPC for the build (it talks only to public endpoints, and a NAT gateway costs about $33 a month for no protection).
- **Customer managed KMS keys.** The data is public. Trigger: an organization policy that requires them; Permissions describes the change.
- **Preview environments per pull request.** The Pages demo and local builds cover review. Trigger: non-engineers reviewing unmerged changes.
- **Real-user monitoring and analytics.** They add a script, an endpoint outside the site's origin and often cookies, on a site where search text can describe a health condition; the bundle budget in CI covers page weight. CloudWatch Synthetics canaries are left out too: the health check and the post-publish smoke check cover availability. Trigger: user journeys that break while `/release.json` still answers.
- **Automated pruning of releases.** It would save about $1.10 a month after a year, and deletion is the operation that can take the site down.
- **Terraform tests, policy scanners, a plan role for pull requests, Identity Center permission sets in code and a dashboard.** Each needs a real account, or a team that changes the infrastructure often enough to pay for it; eight alarms read fine in the alarm console.
- **A deployed account.** Applying the Terraform, running the release script or adding a deploy workflow each needs a paid account, and the exercise does not require one. The static checks, the first-apply checklist and the deploy job above show the same understanding without spending money.
