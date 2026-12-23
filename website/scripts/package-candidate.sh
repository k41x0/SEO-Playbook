#!/usr/bin/env bash
set -euo pipefail
case "${1:-}" in
  performance-candidate.tar|release-candidate.tar) ;;
  *) echo 'Invalid candidate archive name' >&2; exit 1 ;;
esac
node lib/release-contract.mjs verify
tar -cf "$1" dist inventory.json sitemap-inventory.json release-manifest.json source-evidence.json sitemap-evidence.json sitemap-provenance-evidence.json toolchain-evidence.json
