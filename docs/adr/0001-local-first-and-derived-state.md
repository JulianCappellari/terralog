# ADR 0001 — Local-first storage; derived statistics
Status: accepted. IndexedDB (Dexie) is the primary store so the app works with no account/keys; Supabase sync is Phase 4.
Statistics are computed from places+visits and never persisted, avoiding drift after deletes (spec §10).
