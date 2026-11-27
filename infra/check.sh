#!/usr/bin/env bash
#
# Static checks for infra/: Terraform formatting, Terraform validation against
# the AWS provider schema, the edge function's syntax, and shellcheck of the two
# shell scripts. Needs no AWS credentials and never plans or applies anything.
# The CI infra job runs it, and so does `pnpm infra:check`.

set -euo pipefail

readonly TERRAFORM_VERSION="1.17.2"

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
readonly repo_root
readonly tools_dir="$repo_root/.tools"
readonly terraform="$tools_dir/terraform"

# Terraform would otherwise ask HashiCorp's update service for news on every run.
export CHECKPOINT_DISABLE=1
# The provider binary (several hundred MB) is downloaded once into the
# git-ignored .cache/, and infra/.terraform/ only links to it.
export TF_PLUGIN_CACHE_DIR="$repo_root/.cache/terraform-plugins"
mkdir -p "$TF_PLUGIN_CACHE_DIR"

step() {
  printf '\n==> %s\n' "$*"
}

terraform_platform() {
  case "$(uname -s)/$(uname -m)" in
    Linux/x86_64) echo "linux_amd64" ;;
    Darwin/arm64) echo "darwin_arm64" ;;
    *)
      echo "infra/check.sh downloads Terraform for linux_amd64 and darwin_arm64 only; put Terraform $TERRAFORM_VERSION at .tools/terraform" >&2
      return 1
      ;;
  esac
}

sha256_check() {
  if command -v sha256sum >/dev/null; then
    sha256sum --check
  else
    shasum -a 256 --check
  fi
}

# Downloads the release zip and HashiCorp's SHA256SUMS file into .tools/, checks
# the zip against its listed sum and unpacks only the binary. The sums come from
# the same server, so this catches a corrupt or truncated download.
install_terraform() {
  local platform zip download_dir base_url
  platform="$(terraform_platform)"
  zip="terraform_${TERRAFORM_VERSION}_${platform}.zip"
  base_url="https://releases.hashicorp.com/terraform/$TERRAFORM_VERSION"
  download_dir="$tools_dir/terraform-download"

  rm -rf "$download_dir"
  mkdir -p "$download_dir"
  curl --fail --silent --show-error --location --output "$download_dir/$zip" "$base_url/$zip"
  curl --fail --silent --show-error --location --output "$download_dir/SHA256SUMS" \
    "$base_url/terraform_${TERRAFORM_VERSION}_SHA256SUMS"
  (cd "$download_dir" && grep -F "  $zip" SHA256SUMS | sha256_check)
  unzip -o -q "$download_dir/$zip" terraform -d "$tools_dir"
  rm -rf "$download_dir"
}

ensure_terraform() {
  if [ -x "$terraform" ]; then
    case "$("$terraform" version)" in
      "Terraform v$TERRAFORM_VERSION"$'\n'*) return ;;
      *) echo "$terraform is not Terraform $TERRAFORM_VERSION; downloading it again" ;;
    esac
  fi
  install_terraform
}

run_shellcheck() {
  local shellcheck=""
  if [ -x "$tools_dir/shellcheck" ]; then
    shellcheck="$tools_dir/shellcheck"
  elif command -v shellcheck >/dev/null; then
    shellcheck="shellcheck"
  fi
  if [ -z "$shellcheck" ]; then
    echo "shellcheck is not installed; skipped (the CI runner has it)"
    return
  fi
  "$shellcheck" infra/release/release.sh infra/check.sh
}

cd "$repo_root"

step "Terraform $TERRAFORM_VERSION"
ensure_terraform
"$terraform" version

step "terraform fmt"
"$terraform" -chdir=infra fmt -check -recursive

step "terraform init (no backend, providers from the lock file)"
"$terraform" -chdir=infra init -backend=false -input=false -lockfile=readonly

step "terraform validate"
"$terraform" -chdir=infra validate

step "edge function syntax"
node --input-type=module --check <infra/edge/viewer-request.js

step "shellcheck"
run_shellcheck

step "All infra checks passed."
