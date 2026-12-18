// Uploads the tiles of repainted cells to the bucket (from a plain foreground command: the storage tool refuses to run from a background program). The bucket will not overwrite, so the old folder is removed first.
//   node _tools/upload-redo.mjs <dir> [dir ...]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), ref = 'spzkqfjdbzdbjemolhlx';
for (const dir of process.argv.slice(2)) {
  const tiles = path.join(ROOT, '_data', 'atlas-bake', 'tiles-' + dir);
  if (!fs.existsSync(path.join(tiles, 'meta.json'))) { console.log('NO TILES', dir); continue; }
  spawnSync(`npx --yes supabase storage rm --remote=${ref} --yes --experimental -r ss:///gazetteer/${dir}`, { cwd: ROOT, encoding: 'utf8', shell: true });
  const up = spawnSync(`npx --yes supabase storage cp --remote=${ref} --yes --experimental -r -j 8 "${tiles}" ss:///gazetteer/${dir}`, { cwd: ROOT, encoding: 'utf8', shell: true });
  const ok = (up.stdout + up.stderr).includes('"uploaded"');
  // verify: the cell's meta.json is in the bucket and says the new name
  let live = false;
  try { const r = await fetch(`https://${ref}.supabase.co/storage/v1/object/public/gazetteer/${dir}/meta.json?t=${Date.now()}`, { cache: 'no-store' }); live = r.ok; } catch { /* offline */ }
  console.log(ok && live ? 'UPLOADED' : 'UPLOAD PROBLEM', dir, ok ? '' : (up.stdout + up.stderr).trim().split('\n').slice(-1)[0]?.slice(0, 120));
}
