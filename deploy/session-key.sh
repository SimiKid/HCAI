#!/bin/sh
# Makes the session key on first start and keeps it in the volume, so a new
# deployment does not sign everyone out. The key is never in the repo.
set -e
dir=/var/lib/charles
mkdir -p "$dir"
[ -s "$dir/session.key" ] || head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$dir/session.key"
printf 'map "" $session_key { default "%s"; }\n' "$(cat "$dir/session.key")" > /etc/nginx/conf.d/00-session-key.conf
