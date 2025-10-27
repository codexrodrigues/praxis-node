#!/usr/bin/env bash
set -euo pipefail

BASE=${BASE:-http://localhost:3000}
HDRS=(-H "x-tenant: demo" -H "content-type: application/json")

echo "== Health =="
curl -sS -i "$BASE/health" | sed -n '1,3p'

echo "\n== Schemas (employees request) =="
curl -sS -i "$BASE/schemas/filtered?path=/employees/filter&operation=post&schemaType=request" | sed -n '1,6p'

echo "\n== Employees filter page =="
curl -sS -i -X POST "${BASE}/employees/filter?page=0&size=5" "${HDRS[@]}" -d '{}' | sed -n '1,10p'

echo "\n== Employees all sorted =="
curl -sS -i "$BASE/employees/all?sort=hiredAt,desc" | sed -n '1,10p'

echo "\n== Employees by-ids =="
curl -sS -i "$BASE/employees/by-ids?ids=3,1,2" | sed -n '1,10p'

echo "\n== Employees options/filter =="
curl -sS -i -X POST "${BASE}/employees/options/filter?page=0&size=5" "${HDRS[@]}" -d '{}' | sed -n '1,12p'

echo "\n== Departments filter (headId select) =="
curl -sS -i -X POST "${BASE}/departments/filter?page=0&size=5" "${HDRS[@]}" -d '{}' | sed -n '1,12p'

echo "\n== Roles options/filter =="
curl -sS -i -X POST "${BASE}/roles/options/filter?page=0&size=5" "${HDRS[@]}" -d '{}' | sed -n '1,12p'

echo "\n== Dependents filter =="
curl -sS -i -X POST "${BASE}/dependents/filter?page=0&size=5" "${HDRS[@]}" -d '{}' | sed -n '1,12p'

echo "\n== Payroll-events filter =="
curl -sS -i -X POST "${BASE}/payroll-events/filter?page=0&size=5" "${HDRS[@]}" -d '{}' | sed -n '1,12p'

echo "\n== Addresses filter =="
curl -sS -i -X POST "${BASE}/addresses/filter?page=0&size=5" "${HDRS[@]}" -d '{}' | sed -n '1,12p'

echo "\nDone. Set BASE env var to change base URL."

