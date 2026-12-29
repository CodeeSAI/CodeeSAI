// Graph only the calendar GitHub makes public.
import {readFileSync,writeFileSync} from 'node:fs';
let html;
if (process.argv[2]) html=readFileSync(process.argv[2],'utf8');
else {
  const response=await fetch('https://github.com/users/CodeeSAI/contributions',{signal:AbortSignal.timeout(20000)});
  if(!response.ok) throw new Error('Calendar unavailable: '+response.status);
  html=await response.text();
}
const calendar=new Map();
for(const [cell] of html.matchAll(/<td\b[^>]*>/gi)){
  const date=cell.match(/data-date="(\d{4}-\d\d-\d\d)"/)?.[1];
  const level=cell.match(/data-level="([0-4])"/)?.[1];
  if(date && level) calendar.set(date,Number(level));
}
const days=[...calendar.entries()].sort(([a],[b])=>a.localeCompare(b)).slice(-365);
if(days.length!==365 || days.some(([d],i)=>Date.parse(d)!==Date.parse(days[0][0])+i*86400000))
  throw new Error('Unexpected calendar. Keeping last good print.');
const active=days.filter(([,v])=>v>0).length;
// Only use anonymous calendar totals. Never add the restricted count again.
const counts=new Map();
for(const [,id,n] of html.matchAll(/<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>\s*(No|[\d,]+) contributions? on /gi))
  counts.set(id,n.toLowerCase()==='no'?0:Number(n.replaceAll(',','')));
const daily=new Map();
for(const [cell] of html.matchAll(/<td\b[^>]*>/gi)){
  const date=cell.match(/data-date="([^"]+)"/)?.[1], id=cell.match(/\bid="([^"]+)"/)?.[1];
  if(date && counts.has(id)) daily.set(date,counts.get(id));
}
let total=0,best=0,run=0;
for(const [day,v] of days){
  const n=daily.get(day);
  if(!Number.isInteger(n)||Boolean(v)!==Boolean(n)) throw Error('Calendar counts unavailable. Keeping existing artwork.');
  total+=n;
  run=n?run+1:0;
  best=Math.max(run,best);
}

const buckets=new Map();
for(const [date,v] of days){
  const month=date.slice(0,7);
  buckets.set(month,(buckets.get(month)||0)+(v?1:0));
}
const entries=[...buckets],step=900/(entries.length-1);
const floor=277,unit=Math.min(11,164/Math.max(1,...buckets.values()));
const points=entries.map(([date,n],i)=>({x:Math.round(50+step*i),y:floor-Math.round(n*unit),date,n}));
const line=points.map(({x,y},i)=>{
 if(!i)return 'M'+x+' '+y;
 const prev=points[i-1],mid=(prev.x+x)/2;
 return 'C'+mid+' '+prev.y+' '+mid+' '+y+' '+x+' '+y;
}).join(' ');
const buildings=points.map(({x,y,date,n},i)=>{
 const h=floor-y,delay=(i*3.6/(entries.length-1)).toFixed(2);
 const month=new Date(date+'-01').toLocaleString('en',{month:'short',timeZone:'UTC'});
 let windows='';
 for(let row=0;row<n;row++){
   for(let col=0;col<5;col++){
     const lit=(row*13+col*7+i*5+row*col)%11;
     windows+='<rect x="'+(col*10-23)+'" y="'+(-(row+1)*unit+unit*.23).toFixed(1)+'" width="6" height="'+(unit*.51).toFixed(1)+'" rx=".8" fill="'+(lit<4?'#245842':lit<8?'#49c87f':'#bdffd3')+'"/>';
   }
 }
 return `<g transform="translate(${x} ${floor})"><title>${date} · ${n} active days</title>
 ${n?`<g class="building" style="animation-delay:${delay}s"><rect x="-28" y="-${h}" width="56" height="${h}" fill="url(#glass)" stroke="#399662"/><g class="lights" style="animation-delay:${delay}s">${windows}</g><path d="M-28 -${h}h56" stroke="#97ffb6" stroke-width="3"/></g>`:''}
 <text y="36">${month}</text><text y="-${h+16}" fill="white">${n}</text></g>`;
}).join('');
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="365" viewBox="0 0 1000 365">
<title>${total} contributions in the past 365 days. Each lit floor represents one active day.</title>
<defs>
<linearGradient id="glass" x2="0" y2="1"><stop stop-color="#145a36"/><stop offset="1" stop-color="#092017"/></linearGradient>
<radialGradient id="halo"><stop stop-color="#baffcd"/><stop offset="1" stop-color="#40ff84" stop-opacity="0"/></radialGradient>
</defs>
<style>
text{font:24px Arial,sans-serif}
.tip{offset-path:path("${line}");opacity:0}
@media(prefers-reduced-motion:no-preference){
.building{animation:build 10s cubic-bezier(.24,.72,.24,1) infinite both}
.lights{animation:light 10s linear infinite both}
.trace{animation:draw 10s linear infinite}
.tip{animation:ride 10s linear infinite}
@keyframes build{0%,99%,100%{transform:scaleY(.02)}11%,93%{transform:scaleY(1)}}
@keyframes light{0%,99%,100%{opacity:0}11%,50%{opacity:1}65%{opacity:.62}82%,93%{opacity:1}}
@keyframes draw{0%,11%{stroke-dashoffset:1}49%,100%{stroke-dashoffset:0}0%,89%{opacity:1}98%,100%{opacity:0}}
@keyframes ride{0%,11%{offset-distance:0%;opacity:0}13%,49%{opacity:1}49%,100%{offset-distance:100%}60%,100%{opacity:0}}
}</style>
<rect width="1000" height="365" rx="18" fill="#0b0b0b"/>
<text x="30" y="49" style="font:bold 33px Arial" fill="white">${total} contributions</text>
<text x="970" y="48" text-anchor="end" fill="#dedede">${active} active days · Best streak ${best} days</text>
${[0,1,2,3,4].map(i=>'<path d="M28 '+(floor-i*47)+'H972" stroke="#262a27"/>').join('')}
<g text-anchor="middle" fill="#ccc">${buildings}</g>
<path d="${line}" fill="none" stroke="#39664c" stroke-width="3"/>
<path class="trace" d="${line}" fill="none" stroke="#72f59a" stroke-width="4" pathLength="1" stroke-dasharray="1"/>
${points.map(({x,y})=>'<circle cx="'+x+'" cy="'+y+'" r="5" fill="#e2ffeb"/>').join('')}
<g class="tip"><circle r="24" fill="url(#halo)"/><circle r="6" fill="white"/></g>
<text x="30" y="347" style="font-size:20px" fill="#aaa">${days[0][0]} — ${days.at(-1)[0]}</text>
</svg>`;
writeFileSync('art/activity.svg',svg.replace(/[ \t]+$/gm,""));
console.log({total,active,best,months:entries.length});
