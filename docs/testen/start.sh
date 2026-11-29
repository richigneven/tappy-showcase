#!/bin/bash
# Startet das nachgebaute Supabase (Port 54321) und die App im Entwicklungsmodus
# (Port 3000). Ausgaben: /tmp/mock-supabase.log und /tmp/next-dev.log
cd "$(dirname "$0")/../.."
node docs/testen/mock-supabase.js > /tmp/mock-supabase.log 2>&1 &
rm -rf .next
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=x \
  NEXT_TELEMETRY_DISABLED=1 nohup npx next dev -p 3000 > /tmp/next-dev.log 2>&1 &
for i in $(seq 1 40); do
  curl -s -o /dev/null -w "%{http_code}" localhost:3000/ 2>/dev/null | grep -q 200 && { echo "bereit"; exit 0; }
  sleep 3
done
echo "App startet nicht - siehe /tmp/next-dev.log"; exit 1
