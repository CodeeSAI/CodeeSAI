// Build a symbolic print from GitHub's public calendar. No biometric input.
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
const colors=['#484440','#ab4225','#fe592b','#ff9962','#ffe5bd'];
const num=n=>n.toFixed(1);
let paths='',j=0;
for(let ring=0;ring<25;ring++){
  const total=ring<10?14:15;
  const r=12+ring*6.65;
  const point=t=>{
    const x=r*Math.cos(t)*(1-.09*Math.sin(t))+.10*r*Math.sin(2*t);
    const y=r*1.18*Math.sin(t)+.17*r*Math.cos(2*t)+.08*r*Math.sin(t*3);
    return num(x)+','+num(y);
  };
  for(let k=0;k<total;k++){
    const [date,v]=days[j++];
    const step=2*Math.PI/total;
    const a=step*(k+ring*.21)+1.5;
    const d=Array.from({length:6},(_,i)=>point(a+step*(i*.182))).join(' ');
    const highlight='class="week" style="animation-delay:'+num(Math.floor((j-1)/7)*.3)+'s"';
    paths+='<polyline '+highlight+' points="'+d+'" stroke="'+colors[v]+'" stroke-width="'+(v?4.2:2.6)+'"><title>'+date+' / '+v+'</title></polyline>\n';
  }
}
const grid=days.map(([date,v],i)=>{
  const week=Math.floor(i/7);
  return '<rect class="week" style="animation-delay:'+num(week*.3)+'s" x="'+(48+week*11)+'" y="'+(201+(i%7)*11)+'" width="9" height="9" rx="1" fill="'+colors[v]+'"><title>'+date+'</title></rect>'
}).join('');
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
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="404" viewBox="0 0 1080 404">
<title>R Sai Ganesh • ${total} contributions in 365 days • ${active} active days • best streak ${best} days</title>
<defs>
<linearGradient id="laser" x2="0" y2="1"><stop stop-color="#ff1700" stop-opacity="0"/><stop offset=".92" stop-color="#ff2a00" stop-opacity=".26"/><stop offset=".98" stop-color="#ff3000"/><stop offset="1" stop-color="#fff"/></linearGradient>
<radialGradient id="glow"><stop stop-color="#ff3e0e" stop-opacity=".68"/><stop offset="1" stop-color="#ff1700" stop-opacity="0"/></radialGradient>
</defs>
<style>
text{font-family:monospace;fill:#f4f2ee}
.scan{opacity:0}
@media(prefers-reduced-motion:no-preference){
.week{animation:trace 15.9s linear infinite}
@keyframes trace{0%,2.8%,100%{opacity:1} .45%,1.85%{stroke:#fff1bc;stroke-width:5}}
.scan{animation:read 5.3s ease-in-out infinite alternate}
@keyframes read{0%{transform:translateY(-30px)}10%,90%{opacity:1}100%{transform:translateY(311px)}}
}
</style>
<rect width="1080" height="404" fill="#060606"/>
<text x="48" y="60" font-size="22" letter-spacing="3" style="fill:#ff754c">R SAI GANESH   /   365 DAYS</text>
<text x="42" y="144" font-size="71" font-weight="bold" letter-spacing="-4">${total}</text>
<text x="${60+String(total).length*40}" y="140" font-size="37">contributions</text>
<text x="47" y="203" font-size="26">${active} active days · Best streak ${best} days</text>
<g transform="translate(0 46)">${grid}</g>
<text x="48" y="372" font-size="22">${days[0][0]}</text>
<text x="630" y="372" font-size="22" text-anchor="end">${days.at(-1)[0]}</text>
<g transform="translate(856 215) rotate(24) scale(.85)" fill="none" stroke-linecap="round" stroke-linejoin="round">${paths}</g>
<path d="M704 29h-27v27m0 292v27h27m302 0h27v-27m0-292V29h-27" fill="none" stroke="#ff6231" stroke-width="2"/>
<g class="scan"><ellipse cx="855" cy="60" rx="213" ry="19" fill="url(#glow)"/><rect x="677" width="356" height="60" fill="url(#laser)"/><path d="M670 60h370" stroke="#fff5eb" stroke-width="1.5"/></g>
</svg>`;
writeFileSync('art/activity.svg',svg);
console.log({total,active,best,end:days.at(-1)[0]});
