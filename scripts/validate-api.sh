#!/usr/bin/env bash
set -euo pipefail

# Praxis Node — API validation (curl)
#
# Usage:
#   ./node/scripts/validate-api.sh \
#     -b https://praxis-smoky.vercel.app \
#     -t demo \
#     -l pt-BR \
#     [-o node/.artifacts/node-validate-$(date +%s)] \
#     [--bypass-url "https://<preview>/?x-vercel-set-bypass-cookie=true&x-vercel-protection-bypass=<TOKEN>"]
#
# Notes:
# - If using a protected preview, pass --bypass-url once to set the Vercel cookie.
# - Saves raw HTTP responses under the output folder and prints key snippets.
# - Optional auth: set AUTH_TOKEN to send `Authorization: Bearer <token>`

BASE="https://praxis-smoky.vercel.app"
TENANT="demo"
LANG="pt-BR"
# Default output folder under the Node workspace, independent of CWD
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT="$SCRIPT_DIR/../.artifacts/node-validate-$(date +%s)"
BYPASS_URL=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    -b|--base) BASE="$2"; shift 2;;
    -t|--tenant) TENANT="$2"; shift 2;;
    -l|--lang) LANG="$2"; shift 2;;
    -o|--out) OUT="$2"; shift 2;;
    --bypass-url) BYPASS_URL="$2"; shift 2;;
    -h|--help)
      grep '^#' "$0" | sed 's/^# \{0,1\}//'; exit 0;;
    *) echo "Unknown arg: $1" >&2; exit 1;;
  esac
done

mkdir -p "$OUT"
COOKIES="$OUT/cookies.txt"
CURL_COMMON=(-sS -i -H "X-Tenant: $TENANT" -H "Accept-Language: $LANG")
if [[ -n "${AUTH_TOKEN:-}" ]]; then
  CURL_COMMON+=(-H "Authorization: Bearer $AUTH_TOKEN")
fi

if [[ -n "$BYPASS_URL" ]]; then
  echo "Setting Vercel bypass cookie..." >&2
  curl -sS -i -c "$COOKIES" "$BYPASS_URL" >/dev/null || true
  CURL_COMMON+=(-b "$COOKIES" -c "$COOKIES")
fi

req() {
  local name="$1"; shift
  local method="$1"; shift
  local url="$1"; shift
  local outfile="$OUT/${name}.http"
  if [[ "$method" == POST ]]; then
    curl "${CURL_COMMON[@]}" -H 'Content-Type: application/json' -X POST -d "${1:-{}}" "$url" >"$outfile"
  else
    curl "${CURL_COMMON[@]}" "$url" >"$outfile"
  fi
  awk -v n="$name" 'NR==1 {printf "%s: %s\n", n, $0; exit}' "$outfile" | sed 's/\r$//'
}

snippet() {
  local label="$1"; shift
  local file="$1"; shift
  echo "--- $label (headers) ---"
  awk 'NR==1, /^$/ {print} /^$/ {exit}' "$file" | sed 's/\r$//'
  echo "--- $label (body head) ---"
  sed -n '/^\r\?$/,$p' "$file" | sed -e '1d' -e 's/\r$//' | head -n 30
}

echo "BASE=$BASE TENANT=$TENANT OUT=$OUT" >&2

# 1) Health/Ready
req health GET "$BASE/health"
req ready  GET "$BASE/ready"

# 2) Schemas (x-ui + validações)
req schemas_filtered GET "$BASE/schemas/filtered?path=/employees/filter&operation=post&schemaType=request"

# 3) Employees
req employees_filter POST "$BASE/employees/filter?page=0&size=5" '{}'
req employees_all GET "$BASE/employees/all?sort=hiredAt,desc"
req employees_by_ids GET "$BASE/employees/by-ids?ids=3,1,2"
req employees_options_filter POST "$BASE/employees/options/filter?page=0&size=5" '{}'
req employees_options_by_ids GET "$BASE/employees/options/by-ids?ids=1,5"
req employees_filter_cursor POST "$BASE/employees/filter/cursor?size=3" '{}'
req employees_locate POST "$BASE/employees/locate?id=10&size=5" '{}'

# 4) Departments
req departments_filter POST "$BASE/departments/filter?page=0&size=5" '{}'
req departments_options_filter POST "$BASE/departments/options/filter?page=0&size=5" '{}'

# 5) Roles
req roles_options_filter POST "$BASE/roles/options/filter?page=0&size=5" '{}'

# 6) Others
req dependents_filter POST "$BASE/dependents/filter?page=0&size=5" '{}'
req payroll_filter POST "$BASE/payroll/filter?page=0&size=5" '{}'
req payroll_events_filter POST "$BASE/payroll-events/filter?page=0&size=5" '{}'
req addresses_filter POST "$BASE/addresses/filter?page=0&size=5" '{}'

echo "Saved responses to: $OUT" >&2

# Key snippets for quick validation
echo
snippet schemas_filtered "$OUT/schemas_filtered.http"
echo
snippet employees_filter "$OUT/employees_filter.http"
echo
snippet employees_options_filter "$OUT/employees_options_filter.http"
echo
snippet employees_filter_cursor "$OUT/employees_filter_cursor.http"
echo
snippet employees_locate "$OUT/employees_locate.http"

exit 0
