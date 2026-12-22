#!/bin/bash
# Puts ElderMaps' sign-up and sign-in email templates (supabase/templates) on the live project, and nothing else: it runs the Supabase CLI from a scratch folder whose config declares only the templates
# (the project's own config also holds settings that must not be overwritten, like the native app's sign-in address).   bash _tools/push-email-templates.sh [diff|push]
cd "$(dirname "$0")/.."
MODE="${1:-diff}"; REF=spzkqfjdbzdbjemolhlx
T="${TEMP:-/tmp}/em-email-cfg"; rm -rf "$T"; mkdir -p "$T/supabase/templates"
cp supabase/templates/confirmation.html supabase/templates/magic_link.html "$T/supabase/templates/"
cat > "$T/supabase/config.toml" <<'TOML'
project_id = "eldermaps"

[auth.email.template.confirmation]
subject = "Welcome to ElderMaps: confirm your email"
content_path = "./supabase/templates/confirmation.html"

[auth.email.template.magic_link]
subject = "Your ElderMaps sign-in link"
content_path = "./supabase/templates/magic_link.html"
TOML
cd "$T"
if [ "$MODE" = push ]; then npx --yes supabase config push --remote=$REF --yes 2>&1 | tail -5 | cut -c1-300; else npx --yes supabase config diff --remote=$REF 2>&1 | tail -1 | cut -c1-1500; fi
