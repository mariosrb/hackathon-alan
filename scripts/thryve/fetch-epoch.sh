#!/usr/bin/env bash
# Fetch intraday (epoch) values for the end user, saved to out/epoch-<timestamp>.json.
# Usage: ./fetch-epoch.sh [hours_back=6] [valueTypes]   (omit valueTypes to discover the glucose type ID)
set -euo pipefail
source "$(dirname "$0")/_common.sh"
require THRYVE_END_USER_ID

readonly LIBRE_SOURCE_ID=46
readonly MS_PER_HOUR=3600000

HOURS_BACK="${1:-6}"
VALUE_TYPES="${2:-}"

end_ms="$(( $(date +%s) * 1000 ))"
start_ms="$(( end_ms - HOURS_BACK * MS_PER_HOUR ))"
out_file="${OUT_DIR}/epoch-$(date +%Y%m%d-%H%M%S).json"

args=(
  --data-urlencode "authenticationToken=${THRYVE_END_USER_ID}"
  --data-urlencode "startTimestampUnix=${start_ms}"
  --data-urlencode "endTimestampUnix=${end_ms}"
  --data-urlencode "dataSources=${LIBRE_SOURCE_ID}"
)
if [[ -n "${VALUE_TYPES}" ]]; then
  args+=(--data-urlencode "valueTypes=${VALUE_TYPES}")
fi

thryve_post "/v5/dynamicEpochValues" "${args[@]}" | tee "${out_file}"
echo
echo "→ Saved to ${out_file}" >&2
