// The filmed attack of the Icefang Spider grew a pale tail on some frames: erased here, by outline. Run once after build-enemy-anim.mjs (again if the strip is rebuilt).
const sharp=require('sharp'),fs=require('fs');
sharp.cache(false);
const FILE='public/combat/anim/frostspider-attack.webp';
const OUTLINES={0:[[396,28],[446,28],[446,118],[428,128],[414,104],[396,78]],1:[[905,52],[955,52],[940,94],[922,106],[910,100]],12:[[406,1190],[450,1188],[446,1240],[428,1246],[412,1228]],13:[[906,1182],[948,1182],[942,1228],[916,1230]],14:[[1392,1165],[1445,1165],[1442,1212],[1418,1232],[1394,1214]],15:[[1872,1155],[1940,1155],[1934,1228],[1892,1246],[1870,1224]]};
(async()=>{const m=JSON.parse(fs.readFileSync('public/combat/anim/meta.json')).frostspider.attack;
const polys=Object.entries(OUTLINES).map(([i,p])=>{const col=i%4,row=Math.floor(i/4);return `<polygon fill="#fff" points="${p.map(([x,y])=>`${i*m.w+x*1.032-col*(m.w+6)},${y*1.032-row*(m.h+6)}`).join(' ')}"/>`}).join('');
const mask=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${m.n*m.w}" height="${m.h}">${polys}</svg>`);
const cut=await sharp(fs.readFileSync(FILE)).composite([{input:mask,blend:'dest-out'}]).png().toBuffer();
// (the last picture is the same pose as the one before, which came out cleaner: it is used twice)
const prev=await sharp(cut).extract({left:14*m.w,top:0,width:m.w,height:m.h}).png().toBuffer();
const hole=await sharp({create:{width:m.w,height:m.h,channels:4,background:'#fff'}}).png().toBuffer();
const cleared=await sharp(cut).composite([{input:hole,left:15*m.w,top:0,blend:'dest-out'}]).png().toBuffer();
const out=await sharp(cleared).composite([{input:prev,left:15*m.w,top:0}]).webp({quality:90,alphaQuality:95}).toBuffer();
fs.writeFileSync(FILE,out);console.log('erased')})();
