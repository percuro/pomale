#!/usr/bin/env bash
# Build the image and run every end-to-end test against it, like CI does, on this machine.
#
#   e2e/local.sh                 both browsers
#   e2e/local.sh chromium        one of them (chromium or webkit)
#   e2e/local.sh all tests/week.spec.ts   only these tests (further arguments go to Playwright)
#   ENGINE=docker e2e/local.sh   with Docker instead of Podman
#   E2E_SERVER_LOG=server.log e2e/local.sh   keep what the first instance logged
#
# Three instances and Dex run on the host network, as in .github/workflows/ci.yml: 8000 with
# passwords and OIDC, 8001 with OIDC only, 8002 with DEMO_MODE, Dex on 5556. The ports must be
# free; PORT (the first of the three) and DEX_PORT choose others, IMAGE another tag. Chromium
# runs from e2e/node_modules; WebKit runs inside the Playwright container, so it also works on
# systems where WebKit cannot start. Everything it starts is removed at the end.
set -euo pipefail

engine="${ENGINE:-podman}"
only="${1:-all}"
shift || true
root="$(cd "$(dirname "$0")/.." && pwd)"
app="pomale-e2e-$$"
image="${IMAGE:-pomale:e2e}"
port="${PORT:-8000}"
dex_port="${DEX_PORT:-5556}"
dex_config="$(mktemp)"
# SELinux hosts need the label on bind mounts; Docker on other systems ignores it
label=":Z"

cleanup() {
  if [ -n "${E2E_SERVER_LOG:-}" ]; then "$engine" logs "$app" > "$E2E_SERVER_LOG" 2>&1 || true; fi
  "$engine" rm -f -v "$app" "$app-2" "$app-demo" "$app-dex" > /dev/null 2>&1 || true
  rm -f "$dex_config"
}
trap cleanup EXIT

"$engine" build -q -t "$image" "$root" > /dev/null
sed -e "s/:5556/:$dex_port/g" -e "s/localhost:8001/localhost:$((port + 1))/" -e "s/localhost:8000/localhost:$port/" \
  "$root/e2e/oidc/dex.yaml" > "$dex_config"
chmod 644 "$dex_config"
"$engine" run -d --name "$app-dex" --network host \
  -v "$dex_config:/etc/dex/config.yaml:ro,Z" \
  ghcr.io/dexidp/dex:v2.46.1 dex serve /etc/dex/config.yaml > /dev/null
for _ in $(seq 1 60); do
  curl -fsS "http://localhost:$dex_port/dex/.well-known/openid-configuration" > /dev/null 2>&1 && break
  sleep 1
done
# Still there? With its port taken by something else, Dex ends at once
if ! "$engine" exec "$app-dex" true > /dev/null 2>&1; then
  echo "Dex did not start:"
  "$engine" logs "$app-dex" 2>&1 | tail -3
  exit 1
fi

# name, port, further options
instance() {
  local name=$1 at=$2
  shift 2
  "$engine" run -d --name "$name" --network host -e PUBLIC_URL="http://localhost:$at" "$@" "$image" \
    sh -c "alembic upgrade head && exec uvicorn app.web:application --host 0.0.0.0 --port $at" > /dev/null
  for _ in $(seq 1 60); do
    curl -fsS "http://localhost:$at/api/health" > /dev/null 2>&1 && return
    sleep 1
  done
  echo "The instance on port $at did not start:"
  "$engine" logs "$name"
  exit 1
}
oidc=(-e OIDC_ISSUER="http://localhost:$dex_port/dex" -e OIDC_CLIENT_ID=pomale -e OIDC_CLIENT_SECRET=pomale-e2e-secret -e OIDC_LABEL=Dex)
instance "$app" "$port" -e PUSH_ALLOWED_HOSTS=push.invalid -e VORZIMMA_URL=https://home.example.org "${oidc[@]}"
instance "$app-2" $((port + 1)) "${oidc[@]}" -e PASSWORD_LOGIN=off -e OIDC_AUTO_CREATE=on
instance "$app-demo" $((port + 2)) -e DEMO_MODE=true

token() { "$engine" logs "$1" 2>&1 | grep -E '^    [A-Za-z0-9_-]{20,}$' | tail -1 | tr -d ' '; }
E2E_SETUP_TOKEN="$(token "$app")"
E2E_SETUP_TOKEN_2="$(token "$app-2")"
export E2E_SETUP_TOKEN E2E_SETUP_TOKEN_2 E2E_OIDC=1
export E2E_BASE_URL="http://localhost:$port" E2E_BASE_URL_2="http://localhost:$((port + 1))" E2E_BASE_URL_3="http://localhost:$((port + 2))"
export E2E_DEX_HOST="localhost:$dex_port"
cd "$root/e2e"
test -d node_modules || npm ci

status=0
if [ "$only" = all ] || [ "$only" = chromium ]; then
  npx playwright test --project=chromium "$@" || status=$?
fi
if [ "$only" = all ] || [ "$only" = webkit ]; then
  version="$(node -p "require('@playwright/test/package.json').version")"
  "$engine" run --rm --network host --ipc=host -v "$root:/work$label" -w /work/e2e \
    -e E2E_SETUP_TOKEN -e E2E_SETUP_TOKEN_2 -e E2E_OIDC -e E2E_DEX_HOST -e E2E_BASE_URL -e E2E_BASE_URL_2 -e E2E_BASE_URL_3 \
    "mcr.microsoft.com/playwright:v$version-noble" npx playwright test --project=iphone-webkit "$@" || status=$?
fi
exit "$status"
