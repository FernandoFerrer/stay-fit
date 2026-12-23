import {MUSCLES,TYPES,num,key,today,add,monday,period,move,parseStrength,parseSessions,parseProfile,category,within,sum,aggregate,buckets,displayDate,demoData,weeklyRecommendation} from './model.mjs?v=5';
import {readPublic,SHEET_URL} from './connector.mjs?v=2';
import {drawBody} from './body.mjs?v=4';
const $=id=>document.getElementById(id);const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>v==null?'—':new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}).format(v);
const colors={'Fuerza':'#a5e92f','Cardio':'#69c5f3','Movilidad':'#b8a4f5','Otro':'#a3afbf'};
const icons={sessions:'<path d="M4 8v8m4-11v14M16 5v14m4-11v8M8 12h8M2 12h2m16 0h2"/>',sets:'<path d="m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5"/>',cardio:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/><path d="M2 12h5l2-4 3 8 2-4h8"/>',days:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',weight:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 4v5a4 4 0 0 0 8 0V4m-4 5 2-2"/>'};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[k]}</svg>`;
const state={mode:'week',anchor:today(),data:null,demo:false,phase:'loading',error:'',metric:'combined',activityMetric:'count',allMuscles:false,selectedMuscle:'',tab:'strength',rows:8,loading:false,updatedAt:null};
const emptyData={strength:[],sessions:[],profile:{}};const activeData=()=>state.demo?demoData(today()):state.data||emptyData;
function empty(title,details){return `<div class="empty"><strong>${esc(title)}</strong>${esc(details)}</div>`;}
function chartEmpty(title,details){return `<div class="empty-chart">${empty(title,details)}</div>`;}
function setPressed(ids,selected){ids.forEach(id=>$(id).setAttribute('aria-pressed',String(id===selected)));}
function showConnection(){const el=$('connection'),source=$('source');el.className='connection';source.className='source';source.innerHTML='<i></i>Google Sheets';$('demoButton').textContent=state.demo?'Ver datos reales':'Ver ejemplo';$('refresh').disabled=state.loading;$('refresh').querySelector('svg').classList.toggle('spin',state.loading);if(state.demo){el.classList.add('demo');el.innerHTML='<span class="demo-alert">DEMO</span> Datos ficticios para explorar el dashboard. No se guardan en Google Sheets.';source.innerHTML='<i></i>Modo ejemplo';return;}if(state.loading){el.textContent='Leyendo Google Sheets…';return;}if(state.phase==='ready'){source.classList.add('connected');el.textContent=`Google Sheets conectado · actualizado ${state.updatedAt.toLocaleTimeString('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit'})} · solo lectura`;return;}if(state.phase==='error'){el.classList.add('error');source.classList.add('error');el.textContent=(state.data?'Datos anteriores (sin actualizar). ':'')+(state.error||'No se pudo leer Google Sheets.');const a=document.createElement('a');a.className='text-action';a.textContent='Abrir hoja';a.href=SHEET_URL;a.target='_blank';a.rel='noopener noreferrer';el.append(' ',a);return;}el.textContent='Conectando con Google Sheets…';}
function metric(iconName,value,label,detail,cls=''){return `<div class="metric"><div class="metric-icon ${cls}">${icon(iconName)}</div><div><div class="metric-value">${esc(value)}</div><div class="metric-label">${esc(label)}</div>${detail?`<div class="metric-detail">${esc(detail)}</div>`:''}</div></div>`;}
function setupActivityControl(){
  const toggle=$('activityTotal');toggle.className='small-segment';toggle.setAttribute('role','group');toggle.setAttribute('aria-label','Medida de actividad');
  toggle.innerHTML='<button id="activityCount" aria-pressed="true">Actividades</button><button id="activityMinutes" aria-pressed="false">Minutos</button>';
  const note=document.createElement('p');note.className='muted footnote';note.id='activityNote';$('activityLegend').after(note);
  $('activityCount').onclick=()=>{state.activityMetric='count';render();};
  $('activityMinutes').onclick=()=>{state.activityMetric='minutes';render();};
}
function drawActivity(p,agg,known){
  const count=state.activityMetric==='count',missing=agg.sessionCount-agg.durationCount;
  setPressed(['activityCount','activityMinutes'],count?'activityCount':'activityMinutes');
  document.querySelector('.activity .panel-head p').textContent=!known?'Por tipo de actividad':count?`${fmt(agg.sessionCount)} actividades registradas`:`${agg.durationCount?fmt(agg.minutes)+' min registrados':'Sin duración registrada'}`;
  $('activityNote').textContent=known&&missing?(count?`${fmt(agg.minutes)} min registrados · ${missing} sin duración`:`${missing} actividades sin duración no incluidas en esta vista.`):'';
  $('activityLegend').innerHTML=TYPES.map(t=>`<span><i class="swatch" style="background:${colors[t]}"></i>${t}</span>`).join('');
  if(!known){$('activityChart').innerHTML=chartEmpty('Conecta tus datos','Las sesiones aparecerán aquí.');return;}
  const bs=buckets(p,agg,state.mode);
  for(const b of bs){
    b.values=count?b.counts:Object.fromEntries(TYPES.map(t=>[t,0]));
    if(!count)for(const r of agg.sessions)if(within(r,b))b.values[category(r.type)]+=r.minutes??0;
  }
  const max=Math.max(0,...bs.map(b=>sum(TYPES,t=>b.values[t])));
  if(!max){$('activityChart').innerHTML=count?chartEmpty('Sin actividades registradas','No hay sesiones en este período.'):chartEmpty('Sin minutos registrados','Selecciona Actividades para ver las sesiones.');return;}
  const W=760,H=252,L=46,R=15,T=22,B=44,plotW=W-L-R,plotH=H-T-B,step=plotW/bs.length,bar=Math.min(62,step*.66);
  const tick=count?Math.max(1,Math.ceil(max/4)):Math.max(5,Math.ceil(max/20)*5),scaleMax=tick*4,y=v=>T+plotH-v/scaleMax*plotH;
  let out=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${count?'Actividades registradas por período':'Minutos registrados por período'}">`;
  for(let i=0;i<=4;i++){const v=tick*i,yy=y(v);out+=`<line x1="${L}" x2="${W-R}" y1="${yy}" y2="${yy}" stroke="#e4e9ef"/><text x="${L-8}" y="${yy+4}" text-anchor="end">${fmt(v)}</text>`;}
  bs.forEach((b,i)=>{
    const x=L+step*(i+.5);let base=0;
    for(const t of TYPES){const v=b.values[t];if(v){out+=`<rect x="${x-bar/2}" y="${y(base+v)}" width="${bar}" height="${Math.max(1,y(base)-y(base+v))}" fill="${colors[t]}" rx="3"><title>${esc(displayDate(b.start))} · ${t}: ${fmt(v)} ${count?(v===1?'actividad':'actividades'):'min'}</title></rect>`;base+=v;}}
    if(base)out+=`<text class="data-label" x="${x}" y="${y(base)-7}" text-anchor="middle">${fmt(base)}</text>`;
    if(bs.length<=9||i%2===0)out+=`<text x="${x}" y="${H-22}" text-anchor="middle">${esc(b.label)}</text>`;
    if(state.mode==='week')out+=`<text x="${x}" y="${H-6}" text-anchor="middle">${b.start.getDate()}/${b.start.getMonth()+1}</text>`;
  });
  $('activityChart').innerHTML=out+'</svg>';
}
function drawMuscles(agg,known){const metric=state.metric, combined=metric==='combined';
  $('metricHint').textContent=combined?'Para el color y las barras, cada serie directa suma 1 punto y cada secundaria 0,5.':'Series por grupo muscular';
  const sorted=agg.muscles.map(m=>({...m,combined:m.direct+m.secondary/2})).sort((a,b)=>b[metric]-a[metric]||b.direct-a.direct);const max=Math.max(0,...sorted.map(m=>m[metric]));const showing=state.allMuscles?sorted:sorted.slice(0,6);$('muscleMax').textContent=fmt(max);$('muscleBars').innerHTML=showing.map(m=>`<button class="muscle-row ${state.selectedMuscle===m.name?'is-selected':''}" data-muscle="${esc(m.name)}"><div class="muscle-row-head"><span class="muscle-name">${esc(m.name)}</span><span class="muscle-num">${known?fmt(m[metric]):'—'} ${combined?'pts':'series'}</span></div><div class="track"><div class="fill" style="width:${max?100*m[metric]/max:0}%"></div></div></button>`).join('');$('allMuscles').textContent=state.allMuscles?'Ver menos':'Ver todos los grupos';drawBody($('bodyOverlay'),sorted,metric,max,state.selectedMuscle,selectMuscle);const selected=sorted.find(m=>m.name===state.selectedMuscle);
  $('selectedMuscle').textContent=selected&&known?`${selected.name} · ${selected.direct} directas · ${selected.secondary} secundarias`:'Selecciona una zona';
  document.querySelectorAll('[data-muscle]').forEach(btn=>btn.addEventListener('click',()=>selectMuscle(btn.dataset.muscle)));}
function selectMuscle(name){state.selectedMuscle=state.selectedMuscle===name?'':name;const data=activeData(),p=period(state.mode,state.anchor,[...data.strength,...data.sessions].map(r=>r.date));drawMuscles(aggregate(data,p),state.demo||!!state.data);}
function drawEvolution(p,data,agg,known){const end=p.end;const trendP=state.mode==='week'?{start:add(monday(p.start),-35),end}:p;const trendAgg=aggregate(data,trendP);const bs=state.mode==='week'?Array.from({length:6},(_,i)=>{const start=add(trendP.start,i*7),finish=add(start,6);return{start,end:finish,label:new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short'}).format(start),sets:sum(trendAgg.strength.filter(r=>within(r,{start,end:finish})),r=>r.sets)};}):buckets(p,agg,'quarter');$('evoSubtitle').textContent=state.mode==='week'?'Series de fuerza · últimas 6 semanas':'Series de fuerza · período seleccionado';$('change').textContent='';if(known&&state.mode!=='all'){const prevP=period(state.mode,move(state.mode,state.anchor,-1));const inProgress=p.end>today(); if(inProgress){const elapsed=Math.round((today()-p.start)/86400000);const cutoff=add(prevP.start,elapsed);if(cutoff<prevP.end)prevP.end=cutoff;} const prev=aggregate(data,prevP).sets;if(prev>0){const difference=agg.sets-prev;$('change').textContent=`${difference>0?'+':''}${fmt(difference)} series vs. ${inProgress?'mismos días anteriores':'período anterior'}`;}}const max=Math.max(0,...bs.map(b=>b.sets));if(!known||!max){$('evolutionChart').innerHTML=chartEmpty('Sin evolución disponible','Registra series de fuerza para empezar a ver tendencias.');return;}const W=650,H=205,L=40,R=22,T=18,B=35,ww=W-L-R,hh=H-T-B,top=Math.ceil(max/20)*20||20;const x=i=>bs.length===1?L+ww/2:L+i*ww/(bs.length-1),y=v=>T+hh-v/top*hh;let out=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolución de series de fuerza"><defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#a5ec2f" stop-opacity=".40"/><stop offset="100%" stop-color="#a5ec2f" stop-opacity=".02"/></linearGradient></defs>`;for(let i=0;i<=4;i++){const v=top*i/4,yy=y(v);out+=`<line x1="${L}" x2="${W-R}" y1="${yy}" y2="${yy}" stroke="#e4e9ef"/><text x="${L-7}" y="${yy+4}" text-anchor="end">${fmt(v)}</text>`;}const pts=bs.map((b,i)=>`${x(i)},${y(b.sets)}`).join(' ');out+=`<polygon points="${x(0)},${y(0)} ${pts} ${x(bs.length-1)},${y(0)}" fill="url(#area)"/><polyline points="${pts}" fill="none" stroke="#83cd09" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;bs.forEach((b,i)=>{out+=`<circle cx="${x(i)}" cy="${y(b.sets)}" r="4.8" fill="white" stroke="#83cd09" stroke-width="2.5"><title>${esc(displayDate(b.start))} · ${fmt(b.sets)} series</title></circle>`;if(bs.length<=8||i%2===0)out+=`<text class="data-label" x="${x(i)+(i===0?8:i===bs.length-1?-5:0)}" y="${y(b.sets)-10}" text-anchor="${i===0?'start':i===bs.length-1?'end':'middle'}">${fmt(b.sets)}</text><text x="${x(i)}" y="${H-9}" text-anchor="middle">${esc(b.label)}</text>`;});$('evolutionChart').innerHTML=out+'</svg>';}
function drawPhysical(data,agg,known){const pr=data.profile;const weight=num(pr['peso inicial aproximado (kg)']);const height=num(pr['altura (cm)']);$('physicalContent').innerHTML=`<div class="physical-main"><div class="physical-icon">${icon('weight')}</div><div><div class="physical-stat-label">Peso inicial</div><div class="physical-value">${weight===null?'—':fmt(weight)+' kg'}</div><div class="physical-caption">${esc(pr['fecha del perfil']||'Sin registro')}</div></div></div><div class="physical-list"><div><span>Altura</span><strong>${height===null?'—':fmt(height)+' cm'}</strong></div><div><span>RPE medio</span><strong>${agg.rpe===null?'—':fmt(agg.rpe)+' / 10'}</strong></div><div><span>Duración registrada</span><strong>${known&&agg.durationCount?fmt(agg.minutes)+' min':'—'}</strong></div></div>`;}
function drawTable(agg,known){const list=[...(state.tab==='strength'?agg.strength:agg.sessions)].reverse().sort((a,b)=>b.date-a.date);const rows=list.slice(0,state.rows);const head=state.tab==='strength'?['Fecha','Ejercicio','Series','Reps/serie','Carga']:['Fecha','Tipo','Duración','Distancia','RPE'];let html='<table><thead><tr>'+head.map(s=>`<th scope="col">${s}</th>`).join('')+'</tr></thead><tbody>';if(!rows.length)html+=`<tr><td colspan="5">${empty(known?'No hay registros en este período':'No se han cargado datos',known?'Los registros nuevos aparecerán al actualizar.':'Conecta Google Sheets o activa el ejemplo.')}</td></tr>`;else for(const r of rows){const vals=state.tab==='strength'?[displayDate(r.date),r.exercise,fmt(r.sets),r.reps!=null?fmt(r.reps):r.seconds!=null?fmt(r.seconds)+' s':'—',r.load==null?(r.basis||'—'):fmt(r.load)+' kg'+(r.basis?' · '+r.basis:'')]:[displayDate(r.date),r.type,r.minutes==null?'—':fmt(r.minutes)+' min',r.distance==null?'—':fmt(r.distance)+' km',fmt(r.rpe)];html+='<tr>'+vals.map(v=>`<td>${esc(v)}</td>`).join('')+'</tr>';}$('table').innerHTML=html+'</tbody></table>';$('tableCount').textContent=`${rows.length} de ${list.length} registros`;$('moreRows').hidden=rows.length>=list.length;}
function drawRecommendation(data){
  if(!$('recommendation'))return;
  const title=$('recTitle'),detail=$('recDetail'),more=$('recMore'),stat=$('recStat'),label=$('recLabel');
  more.hidden=true;stat.hidden=true;label.textContent='Recomendación · semana actual'+(state.demo?' · ejemplo':'');
  if(!state.demo&&(state.loading||state.phase!=='ready')){
    title.textContent='Hola, Fernando';
    detail.textContent=state.phase==='error'?'No se han podido actualizar tus entrenamientos. Pulsa Actualizar para calcular la recomendación.':'Cargando tus entrenamientos…';
    return;
  }
  const rec=weeklyRecommendation(data);
  if(!rec.hasStrength){
    title.textContent='Hola, Fernando. ¿Empezamos la semana?';
    detail.textContent='Todavía no hay series de fuerza registradas esta semana. Si estás recuperado, puedes empezar por piernas.';
    return;
  }
  if(!rec.mapped){
    title.textContent='Hola, Fernando';
    detail.textContent='Registra el músculo principal de tus ejercicios para poder recomendarte un grupo muscular.';
    return;
  }
  if(!rec.priority){
    title.textContent='Hola, Fernando. ¡Semana equilibrada!';
    detail.textContent='Todos los grupos musculares tienen series directas registradas. Decide tu próximo entreno según tu recuperación.';
    return;
  }
  const p=rec.priority;
  title.textContent='Hola, Fernando. Te recomiendo un entreno de '+p.name+'.';
  detail.textContent='Sin trabajo directo esta semana: '+p.missing.map(m=>m.toLocaleLowerCase('es')).join(', ')+'.';
  if(rec.remaining.length){more.textContent='También pendientes: '+rec.remaining.map(g=>g.name).join(', ')+'.';more.hidden=false;}
  $('recCount').textContent=fmt(p.direct);
  stat.hidden=false;
}
function render(){const data=activeData(),known=state.demo||!!state.data;const p=period(state.mode,state.anchor,[...data.strength,...data.sessions].map(r=>r.date)),agg=aggregate(data,p);$('periodDate').textContent=`${displayDate(p.start)} — ${displayDate(p.end)}`;document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===state.mode)));$('prev').disabled=$('next').disabled=state.mode==='all';$('next').disabled=state.mode==='all'||p.end>=today();showConnection();drawRecommendation(data);$('metrics').innerHTML=metric('sessions',known?fmt(agg.sessionCount):'—','Sesiones','Sesiones registradas')+metric('sets',known?fmt(agg.sets):'—','Series','Series de fuerza','purple')+metric('cardio',known?(agg.cardioMissing&&!agg.cardio?'—':fmt(agg.cardio)):'—','Minutos cardio',agg.cardioMissing?'Hay duraciones sin registrar':'Carrera y otro cardio','blue')+metric('days',known?fmt(agg.active):'—','Días activos','Con actividad registrada');drawActivity(p,agg,known);drawMuscles(agg,known);drawEvolution(p,data,agg,known);drawPhysical(data,agg,known);drawTable(agg,known);}
async function refresh(){if(state.loading)return;state.demo=false;state.loading=true;state.phase='loading';render();try{const [force,sessions,profile]=await readPublic();state.data={strength:parseStrength(force),sessions:parseSessions(sessions),profile:parseProfile(profile)};state.phase='ready';state.updatedAt=new Date();}catch(e){state.phase='error';state.error=e instanceof Error?e.message:'No se pudo leer Google Sheets.';}finally{state.loading=false;render();}}
document.querySelectorAll('[data-mode]').forEach(btn=>btn.addEventListener('click',()=>{state.mode=btn.dataset.mode;state.rows=8;render();}));$('prev').onclick=()=>{state.anchor=move(state.mode,state.anchor,-1);render();};$('next').onclick=()=>{state.anchor=move(state.mode,state.anchor,1);render();};$('now').onclick=()=>{state.anchor=today();render();};$('refresh').onclick=refresh;$('demoButton').onclick=()=>{state.demo=!state.demo;state.anchor=state.demo?add(monday(today()),-1):today();state.rows=8;render();if(!state.demo&&!state.data)refresh();};const metrics=['combined','direct','secondary'];
for(const id of metrics) $(id).onclick=()=>{state.metric=id;setPressed(metrics,id);render();};
$('allMuscles').onclick=()=>{state.allMuscles=!state.allMuscles;render();};$('strengthTab').onclick=()=>{state.tab='strength';state.rows=8;setPressed(['strengthTab','sessionsTab'],'strengthTab');render();};$('sessionsTab').onclick=()=>{state.tab='sessions';state.rows=8;setPressed(['strengthTab','sessionsTab'],'sessionsTab');render();};$('moreRows').onclick=()=>{state.rows+=12;render();};setupActivityControl();render();refresh();
