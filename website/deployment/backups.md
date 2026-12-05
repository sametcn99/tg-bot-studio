## Decide what to save

Studio uses SQLite with WAL. Built-in database backups use `VACUUM INTO` to take an online consistent snapshot. An automatic backup runs once per UTC day while Studio is running, unless `DISABLE_NIGHTLY_BACKUP=1`. Studio keeps the newest ten database backups in `DATA_DIR/backups/`. Each companion `.manifest.json` records the schema migration, row counts and a fingerprint of the JWT secret.

A full recovery point should include:

- A SQLite snapshot or a cold copy of the database and any companion WAL files.
- The rest of `DATA_DIR`, including disk-based state such as AI conversation files, generated games and media or metadata kept alongside SQLite. The built-in database snapshot also embeds referenced achievement icon files.
- Runtime variables and credentials, particularly `JWT_SECRET`, saved separately in a password manager or encrypted backup. Rotate it only with a plan to reauthenticate active operators and reconnect scan accounts.
- The deployed release or commit, Compose overrides, mounted volume name and proxy configuration.

Store an encrypted copy off-host. The same disk that holds Studio also holds its automatic backups by default. A bot configuration export is useful for portability, but it omits some secrets and preserves references to uploaded media. Use a full database or volume backup for disaster recovery.

## Create and download an online SQLite snapshot

Sign in and open `https://studio.example.com/api/docs` in the same browser session. Use the authenticated backup endpoints:

1. Execute `POST /api/backup` to take a snapshot.
2. Use `GET /api/backup` to find its `studio_backup_….db` filename and size.
3. Open `/api/backup/<filename>/download` on the same origin to download the database. Copy the matching manifest from `DATA_DIR/backups/` through your host or service filesystem access.
4. Verify that the file can be opened and store it outside the running server. `sqlite3 -readonly studio_backup.db 'PRAGMA integrity_check;'` should report `ok`.

## Archive the full Compose volume

This example is for the named volume in the shipped Compose stack. If your platform renames it, identify the volume mounted at `/app/data` before running the archive. If you use overrides, include the same files and project name when stopping and starting Studio. A cold archive includes all SQLite files together and prevents writes during the copy.

```bash
umask 077
backup_dir="$HOME/studio-backups/$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$backup_dir"

docker volume inspect tg_bot_studio_data --format '{{.Name}}'
docker compose stop studio
docker run --rm \
  --mount type=volume,source=tg_bot_studio_data,target=/source,readonly \
  alpine:3.22 tar -C /source -czf - . > "$backup_dir/studio-data.tar.gz"
gzip -t "$backup_dir/studio-data.tar.gz"
tar -tzf "$backup_dir/studio-data.tar.gz" | head -25
docker compose start studio
```

Check that the archive contains `./studio.sqlite` and the expected data directories before relying on it. Copy deployment configuration and secrets separately to encrypted storage. For systemd, stop the service and archive the entire `DATA_DIR` with file ownership intact. For managed hosting, use the platform's filesystem access or disk tools together with the application database backup. Confirm you can retrieve files off the service.

## Restore a full archive to a new volume

Stop Studio first. Choose a unique new volume name and an archive whose release is compatible with the code you intend to run. The new volume keeps the original available in case you need to retry the recovery.

```bash
restore_volume=tg_bot_studio_restore_20261205
archive=/absolute/path/to/studio-data.tar.gz

# If this prints an existing volume, choose a different name before continuing.
docker volume ls --filter "name=^$restore_volume$" --format '{{.Name}}'
gzip -t "$archive"
docker volume create "$restore_volume"
docker run --rm -i \
  --mount "type=volume,source=$restore_volume,target=/restore" \
  alpine:3.22 tar -xzpf - -C /restore < "$archive"
```

Create `compose.restore.yml` with the actual name you just made:

```yaml
volumes:
  studio_data:
    external: true
    name: tg_bot_studio_restore_20261205
```

Start the selected release with the restoration override and any other existing overrides. Add the extra `-f compose.override.yml` before `-f compose.restore.yml` if the proxy uses the local port mapping.

```bash
docker compose -f docker-compose.yml -f compose.restore.yml config --quiet
docker compose -f docker-compose.yml -f compose.restore.yml up -d --build
docker compose -f docker-compose.yml -f compose.restore.yml logs --tail=150 studio
```

Keep the restore override in future Compose commands for that deployment. Verify the mount, database contents, API health, dashboard sessions and Telegram features before retiring the previous volume.

## Restore only the built-in SQLite snapshot

1. Stop Studio and copy the entire current data directory somewhere safe. Preserve the known-good backup and its manifest.
2. Verify the backup database offline. Copy it to the configured `DB_PATH` as the service user, or fix ownership so that user can write to it. When replacing with a standalone database snapshot, move aside the previous database's `-wal` and `-shm` files with the old database. Preserve matching WAL files when restoring a complete cold archive.
3. Restore companion files separately from the matching volume backup if the features you use store files outside SQLite.
4. Start the matching code version. If intentionally restoring to newer code, boot will attempt to migrate the snapshot forward. Confirm bots, members and orders or forms, and reconnect scan accounts if the original secret is unavailable.

## Move to another host

Prepare the destination and transfer encrypted copies of the backup and configuration. Stop the source before taking the final cold copy, then restore that copy on the destination. Keep exactly one deployment polling each production bot token during cutover. Verify the new host via its private address or proxy, then point DNS at it and confirm HTTPS. If the public origin changed, update `APP_URL`, `CORS_ORIGINS`, published Mini App links and integrations. Keep the old deployment stopped and available until recovery checks pass.

[Docker volumes and migration](https://docs.docker.com/engine/storage/volumes/#back-up-restore-or-migrate-data-volumes)
