// The riding horse galloping, filmed by the video model from its own painted still, so that the stride moves like a horse's: _data/horse-film/<take>.mp4 (cut by build-horse-film.mjs)
//   node _tools/gen-horse-film.mjs [take]
import fs from 'node:fs';
import sharp from 'sharp';
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/"/g, '')]));
const TOKEN = process.env.REPLICATE_API_TOKEN || env.REPLICATE_API_TOKEN, take = process.argv[2] || 'take1', S = 720;
const H = { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, wait = (ms) => new Promise((z) => setTimeout(z, ms));
const fig = await sharp('public/rider/horse3-0.webp').trim().resize({ height: 520, fit: 'inside' }).png().toBuffer(), m = await sharp(fig).metadata();
const still = await sharp({ create: { width: S, height: S, channels: 4, background: '#00b140' } }).composite([{ input: fig, left: Math.round((S - m.width) / 2), top: Math.round((S - m.height) / 2) }]).flatten().png().toBuffer();
const input = { image: 'data:image/png;base64,' + still.toString('base64'), resolution: '720p', num_frames: 81, frames_per_second: 16, prompt: 'Top-down view looking straight down on a riderless saddled horse that gallops at an easy canter toward the top of the frame, in place as if on a treadmill. A natural, smooth, rhythmic horse gallop: the forelegs reach far forward past the head and shoulders and sweep back, the hind legs drive far back behind the tail and swing forward, the hooves clearly visible at front and back, the neck and head nodding forward and back with each stride, mane and tail streaming behind. The body and saddle stay in the centre of the frame at the same size. The camera is completely static, directly overhead, no zoom, no pan, no rotation. The plain flat green background does not change. Nothing else appears. Same painted realistic style and colours throughout.' };
let r = await (await fetch('https://api.replicate.com/v1/models/wan-video/wan-2.2-i2v-fast/predictions', { method: 'POST', headers: H, body: JSON.stringify({ input }) })).json();
if (!r.urls) { console.log(JSON.stringify(r).slice(0, 300)); process.exit(1); }
for (let i = 0; i < 300 && !['succeeded', 'failed', 'canceled'].includes(r.status); i++) { await wait(4000); r = await (await fetch(r.urls.get, { headers: H })).json(); }
if (r.status !== 'succeeded') { console.log(r.status, r.error); process.exit(1); }
fs.writeFileSync(`_data/horse-film/${take}.mp4`, Buffer.from(await (await fetch([].concat(r.output)[0])).arrayBuffer()));
console.log(take, 'made');
