import sharp from 'sharp'; import fs from 'fs';
const [dir, out, colsArg = '8'] = process.argv.slice(2);
const files = fs.readdirSync(dir).filter(f=>f.endsWith('.jpg')).sort();
const W=195,H=Math.round(195*620/390),cols=Number(colsArg); const rows=Math.ceil(files.length/cols);
const comps=[]; for(let i=0;i<files.length;i++){ const b=await sharp(`${dir}/${files[i]}`).extract({left:0,top:60,width:390,height:620}).resize(W,H).toBuffer(); comps.push({input:b,left:(i%cols)*W,top:Math.floor(i/cols)*H}); }
await sharp({create:{width:W*cols,height:H*rows,channels:3,background:'#000'}}).composite(comps).jpeg({quality:80}).toFile(out);
