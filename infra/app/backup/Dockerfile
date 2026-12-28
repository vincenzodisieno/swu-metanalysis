FROM restic/restic:0.20.0 AS restic

# The same version as the database in ../docker-stack.yml: pg_dump refuses a server
# newer than itself, so the two move together.
FROM postgres:18.1-alpine

COPY --from=restic /usr/bin/restic /usr/local/bin/restic
COPY backup.sh /usr/local/bin/backup.sh

ENTRYPOINT ["sh", "/usr/local/bin/backup.sh"]
