// DO THE STREETS STAND WHERE THE MAP HAS THEM? Measured, not judged by eye. In each of 8 x 8 squares: how well the guide's streets can be told from the painting at the same spot (by its
// lightness, colour and grain). A painting of another street plan (a block pasted from a finished town) looks fine and passed every other check, but its streets are not where the guide's are.
// Measured on Dec 26: good paintings have 0 to 8 percent of their squares not following; the pasted ones had 19 and 56.
//   node _tools/grid-check.mjs <guide.png> <painted.png>     prints "GRID <percent of squares that do not follow>"; exit 1 when too many, or too many together (see the end)
import sharp from 'sharp';
const N=1024,C=128,M0=0;
const ROAD=['#e8dec3','#d6c697','#b8a273','#f6ecd1','#f9f0d6','#efe3c4'].map(h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)));
const load=f=>sharp(f).ensureAlpha().resize(N,N,{fit:'fill'}).raw().toBuffer();
const box=(a,R)=>{const I=new Float64Array((N+1)*(N+1)),o=new Float32Array(N*N);for(let y=0;y<N;y++){let s=0;for(let x=0;x<N;x++){s+=a[y*N+x];I[(y+1)*(N+1)+x+1]=I[y*(N+1)+x+1]+s}}for(let y=0;y<N;y++)for(let x=0;x<N;x++){const a0=Math.max(0,x-R),a1=Math.min(N,x+R+1),b0=Math.max(0,y-R),b1=Math.min(N,y+R+1);o[y*N+x]=(I[b1*(N+1)+a1]-I[b0*(N+1)+a1]-I[b1*(N+1)+a0]+I[b0*(N+1)+a0])/((a1-a0)*(b1-b0))}return o};
function solve(M,v){const n=v.length;for(let i=0;i<n;i++){for(let k=i+1;k<n;k++){const f=M[k][i]/M[i][i];for(let j=i;j<n;j++)M[k][j]-=f*M[i][j];v[k]-=f*v[i]}}const x=Array(n).fill(0);for(let i=n-1;i>=0;i--){let s=v[i];for(let j=i+1;j<n;j++)s-=M[i][j]*x[j];x[i]=s/M[i][i]}return x}
async function score(gf,pf){const g=await load(gf),p=await load(pf);
 const road=new Float32Array(N*N),lum=new Float32Array(N*N),sat=new Float32Array(N*N),tex=new Float32Array(N*N);
 for(let i=0;i<N*N;i++){const j=i*4;road[i]=ROAD.some(c=>Math.abs(g[j]-c[0])+Math.abs(g[j+1]-c[1])+Math.abs(g[j+2]-c[2])<22)?1:0;lum[i]=p[j]*.3+p[j+1]*.59+p[j+2]*.11;sat[i]=Math.max(p[j],p[j+1],p[j+2])-Math.min(p[j],p[j+1],p[j+2])}
 for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){const i=y*N+x;tex[i]=Math.min(120,Math.abs(lum[i+1]-lum[i-1])+Math.abs(lum[i+N]-lum[i-N]))}
 const F=[box(lum,2),box(sat,2),box(tex,3)],r=box(road,1),out=[];
 for(let c=0;c<64;c++){const x0=(c%8)*C,y0=(c>>3)*C;let best=-1;
  for(let dy=-6;dy<=6;dy+=3)for(let dx=-6;dx<=6;dx+=3){const rows=[];for(let y=y0+8;y<y0+C-8;y+=2)for(let x=x0+8;x<x0+C-8;x+=2){if(g[(y*N+x)*4+3]<200)continue;const i=(y+dy)*N+x+dx;rows.push([r[y*N+x],F[0][i],F[1][i],F[2][i]])}
   if(rows.length<1800)continue;const m=[0,0,0,0];for(const q of rows)for(let k=0;k<4;k++)m[k]+=q[k]/rows.length;
   const S=[[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];for(const q of rows){const d=q.map((v,k)=>v-m[k]);for(let a=0;a<4;a++)for(let b=a;b<4;b++)S[a][b]+=d[a]*d[b]}
   for(let a=0;a<4;a++)for(let b=0;b<a;b++)S[a][b]=S[b][a];const share=m[0];if(share<.07||share>.75)continue;
   const M=[1,2,3].map(a=>[1,2,3].map(b=>S[a][b]+(a===b?1e-3:0))),v=[1,2,3].map(a=>S[a][0]),w=solve(M.map(x=>x.slice()),v.slice());
   const R=Math.sqrt(Math.max(0,(w[0]*v[0]+w[1]*v[1]+w[2]*v[2])/(S[0][0]||1)));if(R>best)best=R}
  if(best>=0)out.push([c,best])}
 return out}
const [guide, painted] = process.argv.slice(2);
const s = await score(guide, painted), bad = s.filter(([, r]) => r < 0.2).length, pct = s.length ? Math.round((bad / s.length) * 100) : 0;
console.log('GRID', pct, `(${bad} of ${s.length} squares)`);
// A FEW SCATTERED SQUARES ARE ALLOWED (it is another realm): tall crowded towers hide their streets and read as misses. A pasted plan shows as misses that TOUCH one another, so over 13 percent
// still passes while there are no more than 25 percent and no more than 5 of them together.
const off = new Set(s.filter(([, r]) => r < 0.2).map(([c]) => c)), seen = new Set(); let group = 0;
for (const c of off) { if (seen.has(c)) continue; let n = 0; const q = [c]; seen.add(c); while (q.length) { const a = q.pop(); n++; for (const b of [a % 8 ? a - 1 : -1, a % 8 < 7 ? a + 1 : -1, a - 8, a + 8]) if (off.has(b) && !seen.has(b)) { seen.add(b); q.push(b); } } group = Math.max(group, n); }
console.log('GRID GROUP', group);
process.exit(s.length >= 12 && pct > 13 && bad >= 4 && (pct > 25 || group > 5) ? 1 : 0);
