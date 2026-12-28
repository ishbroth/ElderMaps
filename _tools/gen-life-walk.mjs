// The walking of the Viviograph's carts, dogs, cats and children, made as the wards' own walking was: a short clip from each painted still (video model), then cut to a looping strip.
//   node _tools/gen-life-walk.mjs [name ...]   stills: _data/life-walk/<name>.png (transparent)  ->  _data/life-walk/<name>.mp4
import fs from 'node:fs';
import sharp from 'sharp';
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/"/g, '')]));
const TOKEN = process.env.REPLICATE_API_TOKEN || env.REPLICATE_API_TOKEN, DIR = '_data/life-walk/', S = 720;
const KEEP = 'The camera is completely static, no zoom, no pan, no cuts. The plain flat green background does not change. Nothing else appears. Same painted realistic style, same colours throughout.';
const ASK = {
  dog: 'The dog runs steadily toward the right, in place as if on a treadmill, staying in the centre of the frame: a natural full running gait, all four legs galloping, ears and tail moving.',
  cat: 'The cat runs steadily toward the right, in place as if on a treadmill, staying in the centre of the frame: a natural full running gait, all four legs bounding, tail up.',
  child: 'The child runs happily toward the right, in place as if on a treadmill, staying in the centre of the frame: legs stepping alternately, knees bending, one hand held up high and still.',
  cart: 'The horse walks steadily toward the right pulling the cart, in place as if on a treadmill, staying in the centre of the frame: all four legs stepping naturally, head nodding, the cart wheels turning, the driver swaying a little.',
  'cart-toward': 'The horse walks steadily straight toward the viewer pulling the cart, in place as if on a treadmill, staying in the centre of the frame and keeping exactly the same size: front legs stepping alternately, head nodding.',
  'cart-away': 'The horse walks steadily straight away from the viewer pulling the cart, in place as if on a treadmill, staying in the centre of the frame and keeping exactly the same size: legs stepping alternately, the cart rocking a little.',
};
const wait = (ms) => new Promise((z) => setTimeout(z, ms));
async function call(url, init) {
  for (let i = 0; ; i++) {
    const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(90_000) });
    const json = await res.json();
    if (res.status !== 429 || i > 30) return json;
    await wait(1000 * (json.retry_after ?? 10) + 1000);
  }
}
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(ASK);
for (const name of names) {
  if (fs.existsSync(DIR + name + '.mp4')) continue;
  const fig = await sharp(DIR + name + '.png').resize({ width: 620, height: 600, fit: 'inside' }).png().toBuffer(), m = await sharp(fig).metadata();
  const still = await sharp({ create: { width: S, height: S, channels: 4, background: '#00b140' } }).composite([{ input: fig, left: Math.round((S - m.width) / 2), top: 660 - m.height }]).flatten().png().toBuffer();
  const input = { image: 'data:image/png;base64,' + still.toString('base64'), resolution: '720p', num_frames: 81, frames_per_second: 16, prompt: `${ASK[name]} ${KEEP}` };
  let r = await call('https://api.replicate.com/v1/models/wan-video/wan-2.2-i2v-fast/predictions', { method: 'POST', body: JSON.stringify({ input }) });
  if (!r.urls) { console.log(name, JSON.stringify(r).slice(0, 200)); continue; }
  for (let i = 0; i < 200 && !['succeeded', 'failed', 'canceled'].includes(r.status); i++) { await wait(4000); r = await call(r.urls.get); }
  if (r.status !== 'succeeded') { console.log(name, r.status, r.error); continue; }
  fs.writeFileSync(DIR + name + '.mp4', Buffer.from(await (await fetch([].concat(r.output)[0])).arrayBuffer()));
  console.log(name, 'made');
}
