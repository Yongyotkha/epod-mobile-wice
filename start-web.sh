#!/bin/zsh
set -e
cd "$(dirname "$0")"

echo "Stopping old ng serve on ports 4200-4210..."
for port in {4200..4210}; do
  pids=$(lsof -tiTCP:$port -sTCP:LISTEN 2>/dev/null || true)
  if [ -n "$pids" ]; then
    echo "  kill port $port -> $pids"
    kill -9 $pids 2>/dev/null || true
  fi
done
sleep 1

export NODE_OPTIONS=--openssl-legacy-provider
echo "Starting http://localhost:4207/ (phone: http://$(ipconfig getifaddr en0 2>/dev/null || echo 'YOUR_IP'):4207/)"
npx ng serve --host 0.0.0.0 --port 4207 --disable-host-check
