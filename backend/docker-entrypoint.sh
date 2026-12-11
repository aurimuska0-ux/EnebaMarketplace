#!/bin/sh
set -eu

# Render supplies PORT at runtime. Keep a useful default for local containers.
PORT="${PORT:-10000}"
case "$PORT" in
    ''|*[!0-9]*)
        echo "PORT must be a numeric TCP port." >&2
        exit 1
        ;;
esac
if [ "$PORT" -lt 1 ] || [ "$PORT" -gt 65535 ]; then
    echo "PORT must be between 1 and 65535." >&2
    exit 1
fi

# Set the virtual host port and define the one Apache Listen directive in ports.conf.
sed -i "s/__PORT__/${PORT}/g" /etc/apache2/sites-available/000-default.conf
printf 'Listen %s\n' "$PORT" > /etc/apache2/ports.conf

exec apache2-foreground
