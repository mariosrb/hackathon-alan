#!/usr/bin/env bash
# Shared helpers: load .env, check required vars, call Thryve with both auth headers.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OUT_DIR="${ROOT_DIR}/scripts/thryve/out"
mkdir -p "${OUT_DIR}"

if [[ -f "${ROOT_DIR}/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${ROOT_DIR}/.env"
  set +a
fi

THRYVE_BASE_URL="${THRYVE_BASE_URL:-https://api.thryve.de}"

require() {
  local name
  for name in "$@"; do
    if [[ -z "${!name:-}" ]]; then
      echo "Missing ${name} in .env" >&2
      exit 1
    fi
  done
}

# thryve_post <path> [curl args...]  — form-encoded POST, prints body, fails on HTTP >= 400
thryve_post() {
  local path="$1"
  shift
  require THRYVE_USER THRYVE_PASSWORD THRYVE_AUTH_ID THRYVE_AUTH_SECRET
  local app_auth
  app_auth="$(printf '%s:%s' "${THRYVE_AUTH_ID}" "${THRYVE_AUTH_SECRET}" | base64)"
  curl -sS --fail-with-body -X POST "${THRYVE_BASE_URL}${path}" \
    -u "${THRYVE_USER}:${THRYVE_PASSWORD}" \
    -H "AppAuthorization: Basic ${app_auth}" \
    "$@"
}
