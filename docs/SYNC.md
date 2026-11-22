# Synchronisation

## Today (v0.1)

* All data is local (IndexedDB). Nothing leaves the device on its own.
* Move progress between devices with **Settings → Export / Import** (import merges records by id).
  On Android, Export opens the share sheet (save to Files/Drive or send to yourself); the dictionary cache
  is left out there to keep the file small (it can be re-fetched).

## Planned: Supabase sync (not built yet)

Design for the next stage:

* Auth: Supabase email magic link; one row-level-security policy per table: `user_id = auth.uid()`.
* Tables mirror the local stores: `cards`, `revlog`, `notes`, `sessions`, `kv` (settings without secrets).
  Each row: `id text primary key, user_id uuid, data jsonb, updated_at timestamptz, deleted boolean`.
* Books and chunks are **not** synced (copyright and size); each device imports its own copy.
* Sync loop: push local rows with `updated_at > last_push`, pull remote rows with `updated_at > last_pull`,
  last-writer-wins per row; revlog is append-only.
