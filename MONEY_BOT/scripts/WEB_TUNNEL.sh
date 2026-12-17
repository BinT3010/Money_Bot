#!/usr/bin/env bash
set -euo pipefail

unit=moneybot-demo-tunnel.service
state_dir=${XDG_STATE_HOME:-"$HOME/.local/state"}/moneybot-demo-tunnel

current_url() {
    local invocation
    invocation=$(systemctl show "$unit" --property=InvocationID --value)
    [ -n "$invocation" ] || return 1
    sudo journalctl -q --no-pager -o cat "_SYSTEMD_INVOCATION_ID=$invocation" |
        sed -nE 's@.*(https://[a-z0-9-]+\.trycloudflare\.com).*@\1@p' | tail -n 1
}

case "${1:-status}" in
    on)
        sudo systemctl start "$unit"
        for ((attempt = 0; attempt < 25; attempt++)); do
            url=$(current_url) || url=
            if [ -n "$url" ]; then
                install -d -m 700 "$state_dir"
                temporary=$(mktemp "$state_dir/.url.XXXXXXXX")
                printf '%s\n' "$url" > "$temporary"
                mv "$temporary" "$state_dir/url"
                printf '%s/web/\n' "$url"
                exit 0
            fi
            sleep 1
        done
        printf 'The tunnel is starting or has no public address. Check its status again.\n' >&2
        exit 1
        ;;
    off)
        sudo systemctl stop "$unit"
        printf 'Public tunnel stopped.\n'
        ;;
    status)
        if systemctl is-active --quiet "$unit"; then
            url=$(current_url) || url=
            if [ -n "$url" ]; then
                printf '%s/web/\n' "$url"
            else
                printf 'Tunnel is running and waiting for a public address.\n'
            fi
        else
            printf 'Public tunnel is off.\n'
        fi
        ;;
    *)
        printf 'Usage: %s {on|off|status}\n' "$0" >&2
        exit 2
        ;;
esac
