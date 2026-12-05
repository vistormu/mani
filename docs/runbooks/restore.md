# restore

the database is one sqlite file, `/opt/homelab/mani/data/mani.sqlite`. copies live in `/opt/homelab/mani/data/backup/`.

1. `cd /opt/homelab/mani && docker compose stop`.
2. `cd data`, then `mv mani.sqlite mani.sqlite.broken`.
3. `rm -f mani.sqlite-wal mani.sqlite-shm`. stale wal files corrupt the restored copy.
4. `cp backup/<copy>.sqlite mani.sqlite`, then `chown 1000:1000 mani.sqlite`.
5. rolling back to an older version: set `MANI_VERSION` in `.env` to the image tag that matches the copy's schema version.
6. `docker compose up -d`.
7. `curl -s http://127.0.0.1:3000/healthz` returns `ok`, and `docker exec mani mani op sub list` shows the expected rows.

## phones

1. each phone keeps its own copy and an outbox.
2. after a restore the server `rev` returns to the restored `server_rev`. a phone whose `since` is above it gets `reset: true` on its next sync and replaces its copy with the server state. what the server lacks is lost, unless it is still in the outbox.
3. a phone whose `since <= server_rev` syncs incrementally: it pulls the changes and merges its pending outbox ops.

## manual backup

`docker exec mani mani backup /data/backup/<name>.sqlite`. it takes a consistent snapshot and refuses to overwrite.
