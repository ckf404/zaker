#!/usr/bin/env bash
# نشر zaker-api على Cloudflare (Worker + KV) بالـAPI من غير wrangler.
#
# الاستخدام:
#   CF_TOKEN=... ZAKER_PASS=... ./deploy/api/deploy.sh
#
# التوكن محتاج صلاحيات: Workers Scripts:Edit، Workers KV Storage:Edit.
# السكربت بيطبع الـnamespace والـURL، ومش بيطبع التوكن ولا الباسورد.
set -euo pipefail

ACCT="${CF_ACCOUNT:-a06181452f688b474a3c1f5acecfcca0}"
NAME="${CF_WORKER:-zaker-api}"
SUBDOMAIN="${CF_SUBDOMAIN:-farsmstfyfars056}"
DIR="$(cd "$(dirname "$0")" && pwd)"
API="https://api.cloudflare.com/client/v4/accounts/$ACCT"

: "${CF_TOKEN:?لازم CF_TOKEN (توكن Cloudflare)}"
: "${ZAKER_PASS:?لازم ZAKER_PASS (باسورد الدخول)}"

AUTH="Authorization: Bearer $CF_TOKEN"

# 1) KV namespace باسم ZAKER_KV (بيتعمل مرة واحدة)
NS=$(curl -s -H "$AUTH" "$API/storage/kv/namespaces" | jq -r '.result[]? | select(.title=="ZAKER_KV") | .id' | head -1)
if [ -z "${NS:-}" ]; then
  NS=$(curl -s -X POST -H "$AUTH" -H 'Content-Type: application/json' \
        --data '{"title":"ZAKER_KV"}' "$API/storage/kv/namespaces" | jq -r '.result.id')
  echo "اتعمل KV namespace جديد: $NS"
else
  echo "KV namespace موجود: $NS"
fi
[ -n "${NS:-}" ] && [ "$NS" != "null" ] || { echo "فشل إنشاء الـKV"; exit 1; }

# 2) الميتاداتا
META=$(mktemp)
cat > "$META" <<EOF
{"main_module":"worker.mjs","compatibility_date":"2026-12-01","bindings":[{"type":"kv_namespace","name":"ZAKER_KV","namespace_id":"$NS"}],"observability":{"enabled":true}}
EOF

# 3) رفع الكود
UP=$(curl -s -X PUT "$API/workers/scripts/$NAME" -H "$AUTH" \
  -F "metadata=@$META;type=application/json" \
  -F "worker.mjs=@$DIR/worker.mjs;type=application/javascript+module")
rm -f "$META"
echo "$UP" | jq -c '{success, errors}'
echo "$UP" | jq -e '.success == true' >/dev/null || { echo "فشل رفع الـWorker"; exit 1; }

# 4) السر (الباسورد) — بيتكتب في ملف مؤقت ٦٠٠ عشان ما يبانش في ps
SEC=$(mktemp)
chmod 600 "$SEC"
jq -nc --arg v "$ZAKER_PASS" '{name:"ZAKER_PASS",text:$v,type:"secret_text"}' > "$SEC"
curl -s -X PUT "$API/workers/scripts/$NAME/secrets" -H "$AUTH" -H 'Content-Type: application/json' \
  --data @"$SEC" | jq -c '{success, errors}'
rm -f "$SEC"

# 5) تفعيل workers.dev
curl -s -X POST "$API/workers/scripts/$NAME/subdomain" -H "$AUTH" \
  -H 'Content-Type: application/json' --data '{"enabled":true}' | jq -c '{success, errors}'

# 6) فحص سريع
sleep 3
echo "URL: https://$NAME.$SUBDOMAIN.workers.dev"
curl -s "https://$NAME.$SUBDOMAIN.workers.dev/api/health"; echo
