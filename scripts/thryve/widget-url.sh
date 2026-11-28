#!/usr/bin/env bash
# Get the Thryve connection widget URL (expires quickly) to connect FreeStyleLibre via LibreView login.
set -euo pipefail
source "$(dirname "$0")/_common.sh"
require THRYVE_END_USER_ID

thryve_post "/widget/v6/connection" \
  -H "Content-Type: application/json" \
  --data "{\"endUserId\":\"${THRYVE_END_USER_ID}\",\"locale\":\"fr\"}"
echo
echo "→ Open data.url in the browser, pick FreeStyle Libre, log in with the LibreView account" >&2
