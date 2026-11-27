#!/usr/bin/env bash
#
# Builds and publishes one release of the Clinical Trial Explorer.
#
# This script has never been run against AWS. It passes shellcheck, and its AWS
# CLI calls follow the AWS CLI v2 reference. Its first real run is one of the
# first-apply steps in infra/README.md.
#
# It runs in the CodeBuild release project (infra/release.tf), after the
# buildspec has checked that the commit is on main and installed dependencies.
# The steps, in order:
#    1. read the live release
#    2. take a snapshot: fetch fresh data, or reuse the live release's snapshot
#    3. normalize and validate the data
#    4. compare the record count with the live release
#    5. build the static site and check its output
#    6. upload the hashed assets, then the release files, then release.json
#    7. check that every file arrived
#    8. move the release pointer
#    9. check the public site, and move the pointer back if anything fails
#   10. publish the 404 page and put the success metrics
# Readers see nothing of a new release before step 8. Steps 3 to 5 check the
# data and the build and step 7 checks the upload, all before the pointer moves;
# a failure there leaves the live release untouched. Step 9 checks the release
# after it went live, which takes up to about three minutes, and moves the
# pointer back if anything fails. If that move back fails, or the build is
# stopped while the release is unchecked, the exit trap puts RollbackFailed,
# which pages.
#
# Environment, set on the CodeBuild project:
#   ENVIRONMENT         staging or production; the dimension of the metrics
#   SITE_BUCKET         bucket that CloudFront serves
#   PIPELINE_BUCKET     bucket for raw snapshots and validation reports
#   KVS_ARN             KeyValueStore whose key "release" holds the live release ID
#   SITE_URL            https://<hostname>, for the smoke check
#   SNAPSHOT_SOURCE     fetch (scheduled refresh) or live (code deploy)
#   ALLOW_LARGE_CHANGE  true lets this build publish a record count outside
#                       80 to 150 percent of the live release. The pipeline's
#                       own bounds (276 to 690 trials, pipeline/config.ts) still
#                       apply; only a reviewed commit changes those.
#   CODEBUILD_RESOLVED_SOURCE_VERSION  the commit being built, set by CodeBuild

set -euo pipefail

readonly POINTER_KEY="release"
# The pointer's value before the first release, written by Terraform.
readonly NO_RELEASE="none"
readonly METRIC_NAMESPACE="TrialExplorer"
# Release files: the browser revalidates on every use; the edge keeps them for a
# year, because the release ID is part of every cache key.
readonly RELEASE_CACHE_CONTROL="public, max-age=0, s-maxage=31536000, must-revalidate"
# Content-hashed assets never change under the same name.
readonly ASSET_CACHE_CONTROL="public, max-age=31536000, immutable"
# The error page is the only shared file that changes between releases.
readonly ERROR_PAGE_CACHE_CONTROL="public, max-age=0, s-maxage=300"
readonly SMOKE_CHECK_TIMEOUT_SECONDS=120

: "${ENVIRONMENT:?}" "${SITE_BUCKET:?}" "${PIPELINE_BUCKET:?}" "${KVS_ARN:?}" "${SITE_URL:?}"
: "${SNAPSHOT_SOURCE:?}" "${ALLOW_LARGE_CHANGE:?}" "${CODEBUILD_RESOLVED_SOURCE_VERSION:?}"

readonly git_sha="$CODEBUILD_RESOLVED_SOURCE_VERSION"
release_id="$(date -u +%Y%m%dT%H%M%SZ)-${git_sha:0:7}"
readonly release_id
work_dir="$(mktemp -d)"
readonly work_dir
# True from just before the pointer moves until the smoke check has passed or
# the previous release is back; on_exit reads it.
unchecked_release_live=false

# Set by step 1.
live_id=""
live_sha=""
live_snapshot_id=""
live_data_timestamp=""
live_record_count=""
# Set by steps 2 and 3.
snapshot_id=""
data_timestamp=""
record_count=""

log() {
  printf '[release] %s\n' "$*"
}

fail() {
  printf '[release] FAILED: %s\n' "$*" >&2
  exit 1
}

# Runs on every exit. While a new release may be live without a passed smoke
# check, an exit means the move back failed or the build was stopped, so it puts
# RollbackFailed, whose alarm pages. A SIGKILL ends the shell without running it.
on_exit() {
  local status=$? current=""
  if [ "$unchecked_release_live" = "true" ]; then
    current="$(get_pointer)" || current=""
    # Someone else moved the pointer away from this release: nothing to report.
    if [ "$current" = "$release_id" ] || [ -z "$current" ]; then
      printf '[release] release %s may be live without a passed smoke check\n' "$release_id" >&2
      put_metric RollbackFailed || true
    fi
  fi
  rm -rf "$work_dir"
  exit "$status"
}
trap on_exit EXIT
trap 'exit 143' TERM
trap 'exit 130' INT

require_count() {
  [[ "$2" =~ ^[0-9]+$ ]] || fail "$1 is '$2', not a number"
}

get_pointer() {
  aws cloudfront-keyvaluestore get-key --kvs-arn "$KVS_ARN" --key "$POINTER_KEY" \
    --query Value --output text
}

# flip <expected value> <new value>
# Moves the pointer only if it still holds the expected value. The store's ETag
# is read before the value and sent back with --if-match, so the write fails if
# anyone changed the store after the comparison: two writers cannot both win.
flip() {
  local expected="$1" new_value="$2" etag current
  etag="$(aws cloudfront-keyvaluestore describe-key-value-store --kvs-arn "$KVS_ARN" \
    --query ETag --output text)"
  current="$(get_pointer)"
  if [ "$current" != "$expected" ]; then
    printf '[release] the pointer holds %s, not %s; leaving it alone\n' "$current" "$expected" >&2
    return 1
  fi
  aws cloudfront-keyvaluestore put-key --kvs-arn "$KVS_ARN" --key "$POINTER_KEY" \
    --value "$new_value" --if-match "$etag" >/dev/null
  log "pointer moved from $expected to $new_value"
}

put_metric() {
  aws cloudwatch put-metric-data --namespace "$METRIC_NAMESPACE" --metric-name "$1" \
    --dimensions "Environment=$ENVIRONMENT" --value 1 --unit Count
}

# Step 1. Every later decision compares against the live release: whether there
# is anything new, how far the record count moved, and which pointer value the
# flip expects.
read_live_release() {
  live_id="$(get_pointer)"
  if [ "$live_id" = "$NO_RELEASE" ]; then
    log "no release has been published yet"
    return
  fi
  local record="$work_dir/live-release.json"
  aws s3 cp "s3://$SITE_BUCKET/releases/$live_id/release.json" "$record" --only-show-errors
  live_sha="$(jq -r .gitSha "$record")"
  live_snapshot_id="$(jq -r .snapshotId "$record")"
  live_data_timestamp="$(jq -r .dataTimestamp "$record")"
  live_record_count="$(jq -r .recordCount "$record")"
  require_count "the live record count" "$live_record_count"
  log "live release $live_id: commit $live_sha, snapshot $live_snapshot_id, $live_record_count trials"
}

# Step 2. A fetch run downloads fresh data and stores it before anything else
# happens, so every published release can be rebuilt from its commit and its
# snapshot. A code deploy reuses the live release's snapshot: it never calls
# ClinicalTrials.gov, so an upstream outage cannot block a fix, and the data
# date does not move.
take_snapshot() {
  case "$SNAPSHOT_SOURCE" in
    fetch) fetch_snapshot ;;
    live) load_live_snapshot ;;
    *) fail "SNAPSHOT_SOURCE must be fetch or live, not '$SNAPSHOT_SOURCE'" ;;
  esac
  data_timestamp="$(jq -r .dataTimestamp data/raw/fetch.json)"
}

fetch_snapshot() {
  pnpm data:fetch
  local fetched_timestamp
  fetched_timestamp="$(jq -r .dataTimestamp data/raw/fetch.json)"
  if [ "$fetched_timestamp" = "$live_data_timestamp" ] && [ "$git_sha" = "$live_sha" ]; then
    # The refresh worked and the site already shows this data version.
    log "data version $fetched_timestamp and this commit are already live; nothing to publish"
    put_metric DataRefreshSucceeded
    exit 0
  fi
  snapshot_id="$(date -u +%Y%m%dT%H%M%SZ)"
  tar -czf "$work_dir/raw.tar.gz" -C data raw
  aws s3 cp "$work_dir/raw.tar.gz" "s3://$PIPELINE_BUCKET/snapshots/$snapshot_id/raw.tar.gz" \
    --only-show-errors
  log "stored snapshot $snapshot_id, data version $fetched_timestamp"
}

load_live_snapshot() {
  if [ "$live_id" = "$NO_RELEASE" ]; then
    fail "SNAPSHOT_SOURCE=live needs a live release; start one build with SNAPSHOT_SOURCE=fetch first"
  fi
  snapshot_id="$live_snapshot_id"
  aws s3 cp "s3://$PIPELINE_BUCKET/snapshots/$snapshot_id/raw.tar.gz" "$work_dir/raw.tar.gz" \
    --only-show-errors
  rm -rf data/raw
  tar -xzf "$work_dir/raw.tar.gz" -C data
  log "loaded snapshot $snapshot_id of live release $live_id"
}

# Step 3. The pipeline's schema and dataset rules. The validation report of a
# fetch run is stored next to its snapshot whether or not the data passed, so a
# rejected refresh can be read without running it again.
build_data() {
  local status=0
  pnpm data:build || status=$?
  if [ "$SNAPSHOT_SOURCE" = "fetch" ] && [ -f data/validation-report.json ]; then
    aws s3 cp data/validation-report.json \
      "s3://$PIPELINE_BUCKET/snapshots/$snapshot_id/validation-report.json" --only-show-errors
    log "validation report: s3://$PIPELINE_BUCKET/snapshots/$snapshot_id/validation-report.json"
  fi
  if [ "$status" -ne 0 ]; then
    fail "the data build rejected snapshot $snapshot_id; the live release is unchanged"
  fi
  record_count="$(jq -r .counts.trials public/data/manifest.json)"
  require_count "the record count" "$record_count"
  log "the data build accepted $record_count trials"
}

# Step 4. A refresh that loses or gains many trials at once is more likely an
# upstream problem than news, so it waits for a person to read the report. This
# gate is relative to the live release and ALLOW_LARGE_CHANGE overrides it. The
# pipeline's absolute bounds in step 3 have no override: moving them takes a
# reviewed commit, so a change that large gets a second person's review.
check_record_count() {
  if [ "$live_id" = "$NO_RELEASE" ]; then
    return
  fi
  # 80 percent <= new / live <= 150 percent, in integers.
  if [ $((record_count * 100)) -ge $((live_record_count * 80)) ] &&
    [ $((record_count * 100)) -le $((live_record_count * 150)) ]; then
    return
  fi
  if [ "$ALLOW_LARGE_CHANGE" = "true" ]; then
    log "record count moves from $live_record_count to $record_count; allowed by ALLOW_LARGE_CHANGE"
    return
  fi
  fail "record count moves from $live_record_count to $record_count, outside 80 to 150 percent; read the validation report, and if the change is real start a build with ALLOW_LARGE_CHANGE=true"
}

# Step 5. Build for the domain root and check the output before anything leaves
# the build machine: a missing page found here costs nothing.
build_site() {
  NEXT_PUBLIC_BASE_PATH="" NEXT_PUBLIC_SITE_ORIGIN="$SITE_URL" pnpm build
  local required page_count
  for required in out/index.html out/404.html out/data/manifest.json; do
    [ -f "$required" ] || fail "the build did not produce $required"
  done
  [ -d out/trials ] || fail "the build did not produce out/trials"
  page_count="$(find out/trials -mindepth 2 -maxdepth 2 -path 'out/trials/NCT*/index.html' | wc -l)"
  if [ $((page_count)) -ne "$record_count" ]; then
    fail "the build produced $((page_count)) trial pages for $record_count trials"
  fi
  log "built $record_count trial pages"
}

# Step 6. Hashed assets first, because the new pages refer to them; then every
# other file under the new release prefix; release.json last, because it marks
# the release as complete. Nothing is overwritten or deleted, so the live
# release is unaffected by any of this.
upload_release() {
  local prefix="s3://$SITE_BUCKET/releases/$release_id"
  aws s3 sync out/_next/static "s3://$SITE_BUCKET/_next/static" --size-only \
    --cache-control "$ASSET_CACHE_CONTROL" --only-show-errors
  aws s3 cp out "$prefix" --recursive --exclude "_next/static/*" --exclude "*.txt" \
    --cache-control "$RELEASE_CACHE_CONTROL" --only-show-errors
  # React Server Components payloads, and robots.txt. Next.js accepts payloads
  # served as text/plain from a static export.
  aws s3 cp out "$prefix" --recursive --exclude "*" --include "*.txt" --exclude "_next/static/*" \
    --content-type "text/plain; charset=utf-8" --cache-control "$RELEASE_CACHE_CONTROL" \
    --only-show-errors
  write_release_record "$work_dir/release.json"
  aws s3 cp "$work_dir/release.json" "$prefix/release.json" --content-type "application/json" \
    --cache-control "$RELEASE_CACHE_CONTROL" --only-show-errors
  log "uploaded release $release_id"
}

# The ReleaseRecord served at /release.json.
write_release_record() {
  local built_at
  built_at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  jq -n \
    --arg releaseId "$release_id" \
    --arg gitSha "$git_sha" \
    --arg snapshotId "$snapshot_id" \
    --arg dataTimestamp "$data_timestamp" \
    --argjson recordCount "$record_count" \
    --arg snapshotSource "$SNAPSHOT_SOURCE" \
    --arg builtAt "$built_at" \
    '{releaseId: $releaseId, gitSha: $gitSha, snapshotId: $snapshotId,
      dataTimestamp: $dataTimestamp, recordCount: $recordCount,
      snapshotSource: $snapshotSource, builtAt: $builtAt}' >"$1"
}

# Step 7. The pointer must never reference a partial release. The CLI sends a
# checksum with every upload and S3 rejects a corrupted one; this count catches
# a file that was never sent.
verify_upload() {
  local local_count remote_count
  local_count="$(find out -type f -not -path 'out/_next/static/*' | wc -l)"
  remote_count="$(aws s3 ls "s3://$SITE_BUCKET/releases/$release_id/" --recursive | wc -l)"
  # release.json is the one object that is not a file in out/.
  if [ $((remote_count)) -ne $((local_count + 1)) ]; then
    fail "release $release_id has $((remote_count)) objects, expected $((local_count + 1)); the pointer was not moved"
  fi
  log "all $((remote_count)) objects of release $release_id are in place"
}

# Step 8. One write makes the whole release live. If the pointer no longer holds
# the value read in step 1, an operator rolled back while this build ran, and
# the build stops rather than overwrite that decision.
move_pointer() {
  flip "$live_id" "$release_id"
}

# Step 9. Check the site the way a reader reaches it. It runs after the pointer
# moved because it is the only check that exercises DNS, TLS, AWS WAF, the
# function and the pointer together. Edges pick up the pointer within seconds,
# so it first waits up to 2 minutes for /release.json to show the new ID, then
# makes five requests of up to 10 seconds each: a release that fails is live for
# up to about three minutes. This function returns a status instead of exiting,
# so that the caller can put the previous release back.
smoke_check() {
  local deadline served trial_path
  deadline=$((SECONDS + SMOKE_CHECK_TIMEOUT_SECONDS))
  while true; do
    served="$(curl --silent --fail --max-time 10 "$SITE_URL/release.json" | jq -r .releaseId)" ||
      served=""
    if [ "$served" = "$release_id" ]; then
      break
    fi
    if [ "$SECONDS" -ge "$deadline" ]; then
      printf '[release] %s/release.json still shows %s\n' "$SITE_URL" "${served:-nothing}" >&2
      return 1
    fi
    sleep 5
  done
  trial_path="/trials/$(jq -r '.[0].id' out/data/trials.json)/" || return 1
  expect_status 200 "/" || return 1
  expect_status 200 "/data/manifest.json" || return 1
  expect_status 200 "$trial_path" || return 1
  expect_content_type "text/plain" "${trial_path}index.txt" || return 1
  # A trailing slash, so that the function maps the path instead of redirecting.
  expect_status 404 "/no-such-page/" || return 1
  log "smoke check passed"
}

expect_status() {
  local expected="$1" path="$2" actual
  actual="$(curl --silent --output /dev/null --max-time 10 --write-out '%{http_code}' "$SITE_URL$path")" ||
    actual="no response"
  if [ "$actual" != "$expected" ]; then
    printf '[release] %s answered %s, expected %s\n' "$path" "$actual" "$expected" >&2
    return 1
  fi
}

expect_content_type() {
  local expected="$1" path="$2" actual
  actual="$(curl --silent --fail --output /dev/null --max-time 10 --write-out '%{content_type}' "$SITE_URL$path")" ||
    actual="no response"
  if [[ "$actual" != "$expected"* ]]; then
    printf '[release] %s has content type %s, expected %s\n' "$path" "$actual" "$expected" >&2
    return 1
  fi
}

# Step 10. The shared 404 page changes only now, so a release that was rolled
# back never leaves its error page behind. The metrics come last, because they
# mean "live and checked".
finish_release() {
  aws s3 cp out/404.html "s3://$SITE_BUCKET/errors/404.html" \
    --cache-control "$ERROR_PAGE_CACHE_CONTROL" --only-show-errors
  put_metric ReleasePublished
  if [ "$SNAPSHOT_SOURCE" = "fetch" ]; then
    put_metric DataRefreshSucceeded
  fi
  log "release $release_id is live"
}

main() {
  log "building release $release_id from commit $git_sha with SNAPSHOT_SOURCE=$SNAPSHOT_SOURCE"
  read_live_release
  take_snapshot
  build_data
  check_record_count
  build_site
  upload_release
  verify_upload
  unchecked_release_live=true
  move_pointer
  if ! smoke_check; then
    log "smoke check failed; putting $live_id back"
    flip "$release_id" "$live_id"
    unchecked_release_live=false
    fail "release $release_id failed its smoke check, and $live_id is live again"
  fi
  unchecked_release_live=false
  finish_release
}

main "$@"
