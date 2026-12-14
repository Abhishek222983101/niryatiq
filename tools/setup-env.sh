#!/usr/bin/env bash
# Fills .env from ~/.config/voight without printing any value. Safe to rerun: only adds names that are missing.
set -euo pipefail
cd "$(dirname "$0")/.."
ENV=.env; V="$HOME/.config/voight"; touch "$ENV"; chmod 600 "$ENV"
added=()
have() { grep -qE "^$1=" "$ENV"; }
copy() { local file=$1; shift; for n in "$@"; do have "$n" && continue
  if grep -qE "^$n=" "$V/$file" 2>/dev/null; then grep -E "^$n=" "$V/$file" | head -1 >> "$ENV"; added+=("$n"); else echo "not found in $file: $n"; fi; done; }
def() { have "$1" || { printf '%s=%s\n' "$1" "$2" >> "$ENV"; added+=("$1"); }; }
copy groq.env GROQ_API_KEY GROQ_API_KEY_2
copy mail.env IMAP_HOST IMAP_USER IMAP_APP_PASSWORD IMAP_FOLDER
copy twilio.env TWILIO_ACCOUNT_SID TWILIO_AUTH_TOKEN TWILIO_CALLER_ID TWILIO_WHATSAPP_FROM TWILIO_ALLOWED_NUMBERS CALL_TO
def CALLS_ENABLED 0; def CALL_DRY_RUN 1; def CALL_DAILY_CAP 6; def CALL_TOTAL_CAP 15
def SMTP_HOST smtp.gmail.com; def SMTP_PORT 465
def LLM_MODE fixture; def HS_MODEL_MODE off; def PUBLIC_BASE_URL http://localhost:3000; def WANDB_PROJECT niryatiq-hs
if ! have MAIL_ALLOWLIST && have IMAP_USER; then
  u=$(grep -E '^IMAP_USER=' "$ENV" | head -1 | cut -d= -f2- | tr -d "\"' "); l=${u%@*}; d=${u#*@}
  printf 'MAIL_ALLOWLIST=%s+cha@%s,%s+buyer@%s,%s+niryatiq@%s\n' "$l" "$d" "$l" "$d" "$l" "$d" >> "$ENV"; added+=(MAIL_ALLOWLIST)
fi
have INTERNAL_SECRET || { printf 'INTERNAL_SECRET=%s\n' "$(openssl rand -hex 24)" >> "$ENV"; added+=(INTERNAL_SECRET); }
have HS_SIDECAR_TOKEN || { printf 'HS_SIDECAR_TOKEN=%s\n' "$(openssl rand -hex 24)" >> "$ENV"; added+=(HS_SIDECAR_TOKEN); }
have WEBHOOK_SIGNING_SECRET || { printf 'WEBHOOK_SIGNING_SECRET=%s\n' "$(openssl rand -hex 24)" >> "$ENV"; added+=(WEBHOOK_SIGNING_SECRET); }
echo "added: ${added[*]:-nothing new}"
echo -n "filled later by the agent or optional: "; for n in DATABASE_URL DATABASE_URL_UNPOOLED HS_MODEL_URL COMTRADE_API_KEY; do have "$n" || echo -n "$n "; done; echo
