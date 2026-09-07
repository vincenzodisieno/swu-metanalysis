#!/bin/sh

# Resolve X from the file named by X_FILE, the same convention
# backend/start/env.ts applies inside the application.
#
# It has to be done twice, in two languages, because this script runs before Node
# does: the wait loop below calls psql directly and would see only the path, which
# is why it sat there asking for a password nobody was going to type.
#
# `$(cat)` drops trailing newlines, which is what a file written by
# `docker secret create` usually ends with. A file that cannot be read stops the
# container rather than letting it start without a credential and fail later
# somewhere unrelated.
for name in $(env | sed -n 's/^\([A-Za-z_][A-Za-z0-9_]*\)_FILE=.*/\1/p'); do
  eval "path=\$${name}_FILE"
  if [ ! -r "$path" ]; then
    echo "${name}_FILE points at $path, which could not be read" >&2
    exit 1
  fi
  eval "export ${name}=\"\$(cat \"\$path\")\""
done

export PGPASSWORD="$DB_PASSWORD"
# -w so a missing password fails instead of blocking on an interactive prompt: the
# loop is meant to wait for a database that is not up yet, not for a human.
until psql -w -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_DATABASE" -c "SELECT 1;"; do
  echo "Waiting PostgreSQL..."
  sleep 4
done
echo "PostgreSQL is up"

set -e
node build/bin/console.js migration:run --force
node build/bin/console.js db:seed
# Records what the changelog now describes and posts the new versions to the
# community channel. Every service in the stack runs this line; the command
# claims each announcement with a conditional update, so the three that boot
# together post once between them.
node build/bin/console.js release:sync
# The cadence every fresh number on the site depends on, declared in
# `#constants/schedules` rather than clicked into the jobs page. Idempotent: a
# schedule's id is `key:label`, so the three services that boot together apply
# the same list without racing, and an entry whose cron changed moves rather
# than doubling. Deletions are deliberate and stay manual - no --prune here.
node build/bin/console.js schedules:sync

exec "$@"
