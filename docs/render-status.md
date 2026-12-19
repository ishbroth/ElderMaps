# Render status (what the "Scribing..." bar reads)

While a neighbourhood a player owns has no picture yet, the map shows a small bar with "Scribing..." over its square (src/App.tsx, the effect after the Town Atlas skin). It checks the bucket every 30 seconds.

- **Done:** `gazetteer/<metro>-<hood>/meta.json` exists: the bar goes and the picture is laid on the map.
- **Drawn again:** the renderer writes `gazetteer/status/<metro>-<hood>.json` = `{ "attempt": N }` at the START of every try (1 for the first). When the first picture fails its checks (tools/bake-qa.mjs) and it is drawn again, the renderer writes `{ "attempt": 2 }` (then 3): the bar is taken down and put up again, starting over, and its text says "Re-scribing...".
- The status file may be left in place or deleted when the picture is done (the bar is gone then anyway).

The renderer that does this live for players (a worker running the same steps as _tools/render-downtowns-2km.mjs) is not built yet; until it is, nothing writes the status file and the bar always says "Scribing...".
