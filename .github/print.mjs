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
    paths+='<polyline points="'+d+'" stroke="'+colors[v]+'" stroke-width="'+(v?4.2:2.6)+'"><title>'+date+' / '+v+'</title></polyline>\n';
  }
}
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="480" viewBox="0 0 1080 480" role="img" aria-label="Contribution fingerprint, ${active} active days">
<title>CodeeSAI / public contribution calendar</title>
<defs><radialGradient id="red"><stop stop-color="#49170d"/><stop offset="1" stop-color="#100e0d"/></radialGradient>
<linearGradient id="light" x2="0" y2="1"><stop stop-color="#ff6838" stop-opacity="0"/><stop offset=".98" stop-color="#ff6838" stop-opacity=".16"/><stop offset="1" stop-color="#ffbe71"/></linearGradient></defs>
<style>text{font-family:Arial,Helvetica,sans-serif;fill:#faf5ee}.small{font:18px monospace;letter-spacing:2px;fill:#ff8251}.scan{animation:sweep 7s ease-in-out infinite;opacity:0}@keyframes sweep{0%{transform:translateY(-80px);opacity:0}15%,66%{opacity:1}82%,100%{transform:translateY(444px);opacity:0}}@media(prefers-reduced-motion:reduce){.scan{animation:none}}</style>
<rect width="1080" height="480" fill="#100e0d"/><ellipse cx="811" cy="240" rx="265" ry="236" fill="url(#red)"/>
<text x="54" y="66" class="small">GITHUB  /  365 DAYS</text>
<g font-size="72" font-weight="bold" letter-spacing="-3"><text x="50" y="165">My code,</text><text x="50" y="239">in one print.</text></g>
<text x="54" y="304" font-size="28">${active} active days</text>
<text x="54" y="347" font-size="22" opacity=".8">One segment per day. Brighter marks</text>
<text x="54" y="377" font-size="22" opacity=".8">mean more contributions.</text>
<text x="54" y="437" class="small">${days[0][0]}  —  ${days.at(-1)[0]}</text>
<g transform="translate(811 252) rotate(24)" fill="none" stroke-linecap="round" stroke-linejoin="round">${paths}</g>
<path d="M629 42h-38v38m0 320v38h38m356 0h38v-38m0-320V42h-38" stroke="#997363" fill="none"/>
<rect x="592" width="430" height="80" class="scan" fill="url(#light)"/>
</svg>`;
writeFileSync('art/activity.svg',svg);
console.log('Active days:',active,'through',days.at(-1)[0]);
