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
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="364" viewBox="0 0 1080 364">
<title>${active} active days in the past year</title>
<style>
text{font-family:monospace;fill:#fff4dd}
@media(prefers-reduced-motion:no-preference){
  .week{animation:trace 15.9s linear infinite}
  @keyframes trace{0%,2.8%,100%{opacity:1} .45%,1.85%{stroke:#fff1bc;stroke-width:5}}
}
</style>
<rect width="1080" height="364" fill="#0c0908"/>
<text x="48" y="68" font-size="26" letter-spacing="2" style="fill:#ff7944">LAST 365 DAYS</text>
<text x="43" y="154" font-size="70" font-weight="bold" letter-spacing="-4">${active} active days</text>
${grid}
<text x="48" y="326" font-size="22">${days[0][0]}</text>
<text x="630" y="326" font-size="22" text-anchor="end">${days.at(-1)[0]}</text>
<g transform="translate(856 194) rotate(24) scale(.82)" fill="none" stroke-linecap="round" stroke-linejoin="round">${paths}</g>
</svg>`;
writeFileSync('art/activity.svg',svg);
console.log('Active days:',active,'through',days.at(-1)[0]);
