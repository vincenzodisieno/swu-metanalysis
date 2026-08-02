#!/bin/sh

export PGPASSWORD="$DB_PASSWORD"
until psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_DATABASE" -c "SELECT 1;"; do
  echo "Waiting PostgreSQL..."
  sleep 4
done
echo "PostgreSQL is up"

set -e
node build/bin/console.js migration:run --force
node build/bin/console.js db:seed

exec "$@"
