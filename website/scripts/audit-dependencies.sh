#!/usr/bin/env bash
set -euo pipefail
mkdir -p evidence/security
status=0
for scope in website lighthouse; do
  args=()
  if [ "$scope" = lighthouse ]; then args=(--prefix tools/lighthouse); fi
  result=0
  npm audit "${args[@]}" --audit-level=low --json > "evidence/security/$scope.json" 2> "evidence/security/$scope.stderr" || result=$?
  printf '%s\n' "$result" > "evidence/security/$scope.exit"
  if [ "$result" -ne 0 ]; then status=1; fi
done
exit "$status"
