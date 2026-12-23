#!/usr/bin/env bash
set -euo pipefail
mkdir -p evidence/security
status=0
scopes=(website lighthouse)
if [ "$#" -gt 0 ]; then scopes=("$@"); fi
for scope in "${scopes[@]}"; do
  case "$scope" in website|lighthouse) ;; *) exit 2 ;; esac
  args=()
  if [ "$scope" = lighthouse ]; then args=(--prefix tools/lighthouse); fi
  result=0
  npm audit "${args[@]}" --audit-level=low --json > "evidence/security/$scope.json" 2> "evidence/security/$scope.stderr" || result=$?
  printf '%s\n' "$result" > "evidence/security/$scope.exit"
  printf 'Audit %s: exit %s\n' "$scope" "$result"
  node -e 'const fs=require("node:fs");const r=JSON.parse(fs.readFileSync(process.argv[1]));console.log(JSON.stringify(r.metadata?.vulnerabilities??r.error??r));for(const [name,v] of Object.entries(r.vulnerabilities??{}))console.log(name,v.severity,v.range)' "evidence/security/$scope.json" || status=1
  cat "evidence/security/$scope.stderr"
  if [ "$result" -ne 0 ]; then
    if [ "$scope" = website ] && [ "${SECURITY_POLICY:-production}" = production ]; then
      node scripts/evaluate-production-audit.mjs "evidence/security/$scope.json" || status=1
    else
      status=1
    fi
  fi
done
exit "$status"
