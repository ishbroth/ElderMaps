# Render status (what the "Scribing..." bar reads)

While a neighbourhood a player owns has no picture yet, the map shows a small bar with "Scribing..." over its square (src/App.tsx, the effect after the Town Atlas skin). It checks the bucket every 30 seconds.

- **Done:** `gazetteer/<metro>-<hood>/meta.json` exists: the bar goes and the picture is laid on the map.
- **Drawn again:** the renderer writes `gazetteer/status/<metro>-<hood>.json` = `{ "attempt": N }` at the START of every try (1 for the first). When the first picture fails its checks (tools/bake-qa.mjs) and it is drawn again, the renderer writes `{ "attempt": 2 }` (then 3): the bar is taken down and put up again, starting over, and its text says "Re-scribing...".
- The status file may be left in place or deleted when the picture is done (the bar is gone then anyway).

The renderer that does this live for players (a worker running the same steps as _tools/render-downtowns-2km.mjs) is not built yet; until it is, nothing writes the status file and the bar always says "Scribing...".

## The live renderer (built)
- Buying a neighbourhood with no picture adds a row to `render_jobs` (town-legend `unlock`, deployed).
- `node _tools/render-worker.mjs` (needs `SUPABASE_SERVICE_KEY` and the painting keys, on a machine with the repo's `_tools`): claims one job at a time, up to 3 tries (each writes `status/<dir>.json`), sea by `SEA_MODE=auto` (flood from a point, falling back to the side of the coastline), checks with `bake-qa`, tiles, uploads (meta.json last), marks the job `done`. Three failed tries: `needs_look` and the buyer is refunded (`refund_gazetteer`).
- Not yet run against a real purchase; per-style colour references (`_data/style-refs/<style>.json`) are not made, so tone/greenery checks are skipped until they are.
