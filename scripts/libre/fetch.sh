#!/usr/bin/env bash
# Read current glucose + last 12h graph from Abbott LibreLinkUp (unofficial follower API).
# Needs a follower account that accepted the wearer's invite (done once in the LibreLinkUp app).
# Usage: ./fetch.sh [--watch]   (--watch = poll every LLU_POLL_SECONDS, default 60)
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OUT_DIR="${ROOT_DIR}/scripts/libre/out"
mkdir -p "${OUT_DIR}"
if [[ -f "${ROOT_DIR}/.env" ]]; then set -a; source "${ROOT_DIR}/.env"; set +a; fi

: "${LLU_EMAIL:?Missing LLU_EMAIL in .env}"
: "${LLU_PASSWORD:?Missing LLU_PASSWORD in .env}"
# Abbott rejects outdated client versions; bump if login returns status 920
LLU_VERSION="${LLU_VERSION:-4.16.0}"
LLU_REGION="${LLU_REGION:-eu}"
LLU_POLL_SECONDS="${LLU_POLL_SECONDS:-60}"

base_url() { echo "https://api-${LLU_REGION}.libreview.io"; }

common_headers=(
  -H "Content-Type: application/json"
  -H "product: llu.android"
  -H "version: ${LLU_VERSION}"
  -H "Accept-Encoding: gzip"
)

TOKEN=""
ACCOUNT_ID=""

login() {
  local body resp redirect region
  body="$(jq -n --arg e "${LLU_EMAIL}" --arg p "${LLU_PASSWORD}" '{email:$e,password:$p}')"
  resp="$(curl -sS --compressed -X POST "$(base_url)/llu/auth/login" "${common_headers[@]}" --data "${body}")"

  redirect="$(jq -r '.data.redirect // false' <<<"${resp}")"
  if [[ "${redirect}" == "true" ]]; then
    region="$(jq -r '.data.region' <<<"${resp}")"
    echo "Region redirect → ${region}" >&2
    LLU_REGION="${region}"
    login
    return
  fi

  TOKEN="$(jq -r '.data.authTicket.token // empty' <<<"${resp}")"
  if [[ -z "${TOKEN}" ]]; then
    echo "Login failed: $(jq -c '{status, error: (.error // .data)}' <<<"${resp}")" >&2
    echo "Hints: status 4 = accept terms in LibreLinkUp app; 920 = bump LLU_VERSION" >&2
    exit 1
  fi
  # Newer API versions require Account-Id = sha256(user id)
  ACCOUNT_ID="$(jq -r '.data.user.id' <<<"${resp}" | tr -d '\n' | shasum -a 256 | cut -d' ' -f1)"
}

api_get() {
  curl -sS --compressed "$(base_url)$1" "${common_headers[@]}" \
    -H "Authorization: Bearer ${TOKEN}" \
    -H "Account-Id: ${ACCOUNT_ID}"
}

fetch_once() {
  local conns patient_id graph out_file
  conns="$(api_get /llu/connections)"
  patient_id="$(jq -r '.data[0].patientId // empty' <<<"${conns}")"
  if [[ -z "${patient_id}" ]]; then
    echo "No connection: the follower has not accepted the wearer's invite yet" >&2
    return 1
  fi

  graph="$(api_get "/llu/connections/${patient_id}/graph")"
  out_file="${OUT_DIR}/graph-$(date +%Y%m%d-%H%M%S).json"
  printf '%s' "${graph}" > "${out_file}"

  # TrendArrow: 1 ↓↓, 2 ↓, 3 →, 4 ↑, 5 ↑↑
  jq -r '.data.connection.glucoseMeasurement
    | "\(.Timestamp)  \(.ValueInMgPerDl) mg/dL  trend=\(.TrendArrow)  high=\(.isHigh) low=\(.isLow)"' <<<"${graph}"
  echo "  history points: $(jq '.data.graphData | length' <<<"${graph}")  → ${out_file}" >&2
}

login
if [[ "${1:-}" == "--watch" ]]; then
  while true; do
    fetch_once || login
    sleep "${LLU_POLL_SECONDS}"
  done
fi
fetch_once
