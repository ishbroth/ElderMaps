// node _tools/dragon3d/info.mjs model.glb  -> prints the pieces (triangles and extent) of a model
import { open } from './run.mjs';
const { r, close } = await open('/_data/dragon3d/' + process.argv[2], 300, '&hide=');
console.log(await r.ev('JSON.stringify({ info: window.__info.size, pieces: window.__info.pieces })'));
close(); process.exit(0);
