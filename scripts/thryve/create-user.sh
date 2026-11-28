#!/usr/bin/env bash
# Create (or get) the Thryve end user for the sensor wearer. Prints the endUserId to put in .env.
# Usage: ./create-user.sh [partnerUserID]
set -euo pipefail
source "$(dirname "$0")/_common.sh"

PARTNER_USER_ID="${1:-sensor-wearer-01}"

thryve_post "/v5/accessToken" --data-urlencode "partnerUserID=${PARTNER_USER_ID}"
echo
echo "→ Copy the value above into .env as THRYVE_END_USER_ID" >&2
