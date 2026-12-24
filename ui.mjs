import {today, move, period, displayDate} from './model.mjs?v=7';
import {trendPeriods,previousPeriod} from './tracking.mjs?v=7';

export const $=id=>document.getElementById(id);
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const fmt=(n,d=1)=>n==null?'—':Number(n).toLocaleString('es-ES',{maximumFractionDigits:d});
export function duration(minutes){
  if(minutes==null)return '—';
  const rounded=Math.round(minutes), h=Math.floor(rounded/60),m=rounded%60;
  return h?h+' h'+(m?' '+m+' min':''):m+' min';
}
const icons={
  plus:'M5 12h14M12 5v14',close:'M6 6l12 12M6 18 18 6',
  left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',arrow:'M5 19 19 5M6 5h13v13',
  refresh:'M20 11a8 8 0 1 1-2.4-5.7L21 8m0-5v5h-5',
  logout:'M14 7V4H3v16h11v-3m-5-5h12m-4-4 4 4-4 4',
  bolt:'M14 2 3 14h8l-1 8 11-12h-8z',
  weight:'M4 3h16q2 0 2 2v14q0 2-2 2H4q-2 0-2-2V5q0-2 2-2ZM7 8q5-4 10 0l-2 3H9zM12 11l1-2',
  moon:'M20.5 14.5A9 9 0 0 1 9.5 3.4a9 9 0 1 0 11 11.1Z',
  sets:'M4 8v8m3-11v14M17 5v14m3-11v8M7 12h10M1 12h3m16 0h3',
  time:'M10 2h4M12 2v3M17 7l2-2M12 9v4M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0Z',
  pulse:'M1 12h6l3-9 5 18 3-9h5',
  days:'M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3ZM8 3v4m8-4v4M3 10h18',
  reps:'M20 11a8 8 0 0 0-14-4L3 10m0-5v5h5m-4 3a8 8 0 0 0 14 4l3-3m0 5v-5h-5',
  volume:'M5 8h14l3 13H2ZM9 6a3 3 0 1 1 6 0v2H9Z',
  search:'M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM16 16l5 5',
  medal:'M8 11 3 2h6l3 5 3-5h6l-5 9M18 16a6 6 0 1 1-12 0 6 6 0 1 1 12 0Z'
};
export const icon=k=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
export function decorate(root=document){
  root.querySelectorAll('[data-icon],[data-after]').forEach(node=>{
    if(!node.querySelector('.icon'))node.insertAdjacentHTML(node.dataset.after?'beforeend':'afterbegin',icon(node.dataset.icon||node.dataset.after));
  });
  root.querySelectorAll('.close').forEach(button=>button.onclick=()=>button.closest('dialog').close());
}
export function metric(k,label,value,detail=''){
  return '<div class="metric">'+icon(k)+'<div><div class="metric-label">'+esc(label)+'</div><strong>'+esc(value)+'</strong>'+(detail?'<small>'+esc(detail)+'</small>':'')+'</div></div>';
}
export const shortDate=d=>new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short'}).format(d);
export const state={mode:'week',anchor:today(),demo:false};
export function getPeriod(dates){
  const p=period(state.mode,state.anchor,dates);
  const sameMonth=p.start.getMonth()===p.end.getMonth()&&p.start.getFullYear()===p.end.getFullYear();
  const first=sameMonth?p.start.getDate():p.start.getFullYear()===p.end.getFullYear()?shortDate(p.start):displayDate(p.start);
  $('periodDate').textContent=first+' – '+displayDate(p.end);
  $('periodMobile').textContent=state.mode==='all'?'Todo':state.mode==='month'?
    new Intl.DateTimeFormat('es-ES',{month:'short',year:'numeric'}).format(p.start):
    state.mode==='quarter'?[p.start,p.end].map(d=>new Intl.DateTimeFormat('es-ES',{month:'short',year:'2-digit'}).format(d)).join(' – '):
    (sameMonth?first:shortDate(p.start))+' – '+shortDate(p.end)+(p.end.getFullYear()===today().getFullYear()?'':' '+String(p.end.getFullYear()).slice(-2));
  $('now').title='Volver a hoy';
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===state.mode)));
  $('prev').disabled=state.mode==='all';
  $('next').disabled=state.mode==='all'||p.end>=today();
  return p;
}
export function bindDates(render){
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
    if(state.mode==='all')state.anchor=today();
    state.mode=b.dataset.mode;render();
  });
  for(const [name,n] of [['prev',-1],['next',1]])$(name).onclick=()=>{state.anchor=move(state.mode,state.anchor,n);render();};
  $('now').onclick=()=>{state.anchor=today();if(state.mode==='all')state.mode='week';render();};
  $('trend').onchange=render;
}
export function feedback(text,warning=false){
  $('notice').textContent=text;
  $('notice').classList.toggle('error',warning);
}
export function empty(title,details=''){
  return '<div class="empty"><strong>'+esc(title)+'</strong>'+esc(details)+'</div>';
}
export function trend(p,compute,unit){
  const periods=trendPeriods(state.mode,p).filter(b=>b.start<=today());
  const points=periods.map(b=>({...b,value:compute(b)}));
  const previous=previousPeriod(state.mode,state.anchor,p,today());
  const delta=previous?compute(p)-compute(previous):null;
  $('change').textContent=delta!=null&&compute(previous)>0?
    (delta>0?'+':'')+fmt(delta)+' '+unit+' frente a '+(p.end>today()?'los mismos días del período anterior':'todo el período anterior'):'';
  $('evoSubtitle').textContent=state.mode==='week'?'Últimas 6 semanas · '+unit:'Por intervalos del período · '+unit;
  const max=Math.max(0,...points.map(b=>b.value));
  if(!max){$('evolutionChart').innerHTML=empty('Sin registros','Prueba con otro período.');return;}
  const width=540,left=48,right=width-35,top=20,base=144;
  const step=Math.max(1,Math.ceil(max/4)),y=v=>base-(base-top)*v/(4*step);
  const x=i=>points.length===1?width/2:left+(right-left)*i/(points.length-1);
  let html='<svg viewBox="0 0 540 174" role="img" aria-label="'+esc(points.map(b=>shortDate(b.start)+' · '+fmt(b.value)+' '+unit).join(', '))+'"><defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#d4fc3d" stop-opacity=".28"/><stop offset="100%" stop-color="#d4fc3d" stop-opacity=".01"/></linearGradient></defs>';
  for(let i=0;i<5;i++){
    const v=i*step;
    html+='<line x1="'+left+'" x2="'+right+'" y1="'+y(v)+'" y2="'+y(v)+'"/><text x="40" y="'+(y(v)+4)+'" text-anchor="end">'+fmt(v)+'</text>';
  }
  const coords=points.map((b,i)=>x(i)+','+y(b.value)).join(' ');
  html+='<polygon points="'+x(0)+','+base+' '+coords+' '+x(points.length-1)+','+base+'" fill="url(#area)"/><polyline points="'+coords+'" stroke="var(--lime)" stroke-width="3" fill="none"/>';
  points.forEach((b,i)=>{
    const title=shortDate(b.start)+' – '+shortDate(b.end)+' · '+fmt(b.value)+' '+unit;
    html+='<circle cx="'+x(i)+'" cy="'+y(b.value)+'" r="4.3" stroke="white" fill="#809d09" stroke-width="2"><title>'+title+'</title></circle>';
    if(points.length<=6||i%2===0)html+='<text x="'+x(i)+'" y="167" text-anchor="middle">'+shortDate(b.start)+'</text>';
  });
  $('evolutionChart').innerHTML=html+'</svg>';
}
