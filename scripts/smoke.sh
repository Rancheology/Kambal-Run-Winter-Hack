#!/usr/bin/env bash
# Usage: scripts/smoke.sh <ApiUrl> [Origin]. Needs only curl.
api="${1:?usage: smoke.sh <ApiUrl> [Origin]}"; api="${api%/}"; origin="${2:-}"
fail=0
check() { # label expected method path [body]
  local got
  got=$(curl -s -o /dev/null -w '%{http_code}' -X "$3" -H 'content-type: application/json' ${5:+-d "$5"} "$api$4")
  if [ "$got" = "$2" ]; then echo "PASS $1 ($got)"; else echo "FAIL $1 (want $2, got $got)"; fail=1; fi
}
check "GET /shelters" 200 GET /shelters
check "GET /needs" 200 GET /needs
check "GET /uncovered" 200 GET /uncovered
got=$(curl -s -o /dev/null -w '%{http_code}' "$api/weather")
if [ "$got" = 200 ] || [ "$got" = 503 ]; then echo "PASS GET /weather ($got)"; else echo "FAIL GET /weather (want 200 or 503, got $got)"; fail=1; fi
check "GET /claims no volunteer" 400 GET /claims
check "POST /needs no key" 401 POST /needs '{}'
check "POST /intake no key" 401 POST /intake '{}'
check "claim on unknown need" 404 POST /needs/doesnotexist/claims '{"volunteerId":"smoke","volunteerName":"Smoke","qty":1}'
check "deliver on unknown need" 404 POST /needs/doesnotexist/claims/x/delivered '{"volunteerId":"smoke"}'
check "claim invalid body" 400 POST /needs/x/claims '{}'
if [ -n "$origin" ]; then
  hdrs=$(curl -s -D - -o /dev/null -X OPTIONS -H "Origin: $origin" -H 'Access-Control-Request-Method: POST' \
    -H 'Access-Control-Request-Headers: content-type' "$api/needs/x/claims" | tr -d '\r')
  allow=$(echo "$hdrs" | grep -i '^access-control-allow-origin:' | cut -d' ' -f2-)
  if [ "$allow" = "$origin" ] || [ "$allow" = "*" ]; then echo "PASS CORS preflight ($allow)"; else echo "FAIL CORS preflight (allow-origin '$allow')"; fail=1; fi
fi
exit $fail
