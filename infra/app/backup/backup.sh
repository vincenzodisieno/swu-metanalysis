#!/bin/sh
# Copies the database once a night into a restic repository on another machine's disk.
#
# Every copy is a whole one to restore from, and only what changed since the night before
# takes up room. How to get one back is written in CLAUDE.md, "The database's copies".

set -u
umask 077

# From this hour on, in UTC: the night's imports are over by then.
FIRST_HOUR=4
CHECK_EVERY=600
RETRY_AFTER=3600

# The disk is shared with OpenBao and the certificates, which stop working on a full one.
FREE_KILOBYTES_NEEDED=$((3 * 1024 * 1024))

main() {
  name_the_database
  open_repository || exit 1
  say "ready"

  while true; do
    if ! is_due; then
      sleep "$CHECK_EVERY"
    elif back_up; then
      say "done"
    else
      say "failed, trying again in $RETRY_AFTER seconds"
      sleep "$RETRY_AFTER"
    fi
  done
}

name_the_database() {
  PGPASSWORD="$(cat "$POSTGRES_PASSWORD_FILE")"
  export PGPASSWORD PGHOST="$POSTGRES_HOST" PGUSER="$POSTGRES_USER" PGDATABASE="$POSTGRES_DB"
}

open_repository() {
  export RESTIC_REPOSITORY="/backups/$APP_NAME/restic"

  if ! copies cat config >/dev/null 2>&1; then
    copies init || return 1
  fi
  # A deploy can stop a copy half way, and its lock would stop every later one. Nobody
  # else writes here, so whatever lock is found at the start is a dead one.
  copies unlock --remove-all
}

is_due() {
  [ "$(date -u +%-H)" -ge "$FIRST_HOUR" ] || return 1

  # Anything but a plain zero is not a yes: on the first start the table may not exist yet.
  made_today="$(ask "select count(*) from database_backups
    where (finished_at at time zone 'UTC')::date = (now() at time zone 'UTC')::date")"
  [ "$made_today" = "0" ]
}

back_up() {
  has_room &&
    copy_database &&
    forget_old_copies &&
    check_some_of_it &&
    write_it_down
}

has_room() {
  free="$(df -Pk /backups | awk 'NR == 2 { print $4 }')"
  [ "$free" -ge "$FREE_KILOBYTES_NEEDED" ] && return 0

  say "only $free KB free on the disk, not copying"
  return 1
}

copy_database() {
  # restic runs pg_dump itself, so a dump that dies half way leaves no copy behind
  # instead of a short one. Uncompressed, or two nights would have no block in common:
  # restic compresses what it stores.
  copies backup --host "$APP_NAME" --stdin-filename database.dump \
    --stdin-from-command -- pg_dump --format=custom --compress=0
}

# The privacy page says that what somebody deletes is gone from the copies within six months.
forget_old_copies() {
  copies forget --keep-daily 14 --keep-weekly 8 --keep-monthly 6 --prune
}

# A seventh of the stored data is read back every day, so in a week all of it has been.
check_some_of_it() {
  copies check --read-data-subset="$(date -u +%u)/7"
}

# The site's morning report reads this table, and speaks up when last night is missing.
write_it_down() {
  ask "insert into database_backups (finished_at) values (now())" >/dev/null
}

# No password on the repository. Whoever can read this folder is root on the server and can
# read the database itself, while a password kept in OpenBao would be lost together with the
# disk OpenBao is on, and every copy with it.
copies() {
  restic --insecure-no-password --no-cache --quiet "$@"
}

ask() {
  psql -tAXq -v ON_ERROR_STOP=1 -c "$1"
}

say() {
  echo "backup: $(date -u +%FT%TZ) $*"
}

main
