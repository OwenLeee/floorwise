#!/usr/bin/env bash
# Looks for secrets in new commits: scan-secrets.sh <gitleaks> <base commit> <head commit>
# A repository's first push has no base commit, so then every commit is scanned.
set -euo pipefail
gitleaks=$1 base=${2:-} head=${3:-HEAD}

if [[ -n $base && ! $base =~ ^0+$ ]] && git cat-file -e "$base^{commit}" 2>/dev/null; then
  range="$base..$head"
else
  range="$head"
fi
echo "Scanning $(git rev-list --count "$range") commits"
# --redact keeps anything it finds out of the public log.
"$gitleaks" git --redact --no-banner --log-opts="$range" .
