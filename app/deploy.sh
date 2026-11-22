#!/usr/bin/env bash
# Build locally, ship the bundle to the Singapore server, run it in Docker, self-check, roll back on failure.
set -euo pipefail
HOST="${LP_HOST:-ubuntu@43.160.214.187}"
KEY="${LP_SSH_KEY:-$HOME/.ssh/tencent_demo_ed25519}"
SSH=(ssh -i "$KEY" -o IdentitiesOnly=yes -o BatchMode=yes "$HOST")
cd "$(dirname "$0")"
npx vitest run --reporter=dot >/dev/null
npm run build >/dev/null
rm -rf .release && mkdir .release
npx esbuild server/server.ts --bundle --platform=node --format=esm --target=node22 --outfile=.release/server.mjs \
  --banner:js="import{createRequire}from'module';const require=createRequire(import.meta.url);" --log-level=warning
cp -r dist Dockerfile .release/ && cp src/rules.json .release/
tar -C .release -cf - . | "${SSH[@]}" 'sudo -n mkdir -p /opt/leaseproof/app && sudo -n find /opt/leaseproof/app -mindepth 1 -delete && sudo -n tar -xf - -C /opt/leaseproof/app'
"${SSH[@]}" 'set -e
sudo -n docker build -q -t leaseproof:next /opt/leaseproof/app >/dev/null
sudo -n docker tag leaseproof:current leaseproof:previous 2>/dev/null || true
sudo -n docker rm -f leaseproof >/dev/null 2>&1 || true
run() { sudo -n docker run -d --name leaseproof --restart unless-stopped -p 127.0.0.1:18890:8787 --env-file /etc/leaseproof/leaseproof.env -v leaseproof-cache:/app/cache --memory 300m "$1" >/dev/null; }
run leaseproof:next
for i in $(seq 1 30); do
  if curl -fs -m 2 http://127.0.0.1:18890/api/health >/dev/null && curl -fs -m 2 http://127.0.0.1:18890/ | grep -q Leaseproof; then
    sudo -n docker tag leaseproof:next leaseproof:current; echo healthy; exit 0; fi; sleep 1; done
echo "unhealthy, rolling back"; sudo -n docker logs --tail 20 leaseproof; sudo -n docker rm -f leaseproof >/dev/null
if sudo -n docker image inspect leaseproof:previous >/dev/null 2>&1; then run leaseproof:previous; echo "rolled back"; fi
exit 1'
