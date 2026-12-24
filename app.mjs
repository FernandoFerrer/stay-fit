import {MUSCLES,TYPES,num,key,today,date,add,monday,normalize,parseStrength,parseSessions,parseProfile,category,within,sum,aggregate,buckets,displayDate,demoData,weeklyRecommendation,externalLoad} from './model.mjs?v=10';
import {readFer,logFer} from './supabase.mjs?v=9';
import {drawBody} from './body.mjs?v=7';
import {ferSet} from './tracking.mjs?v=7';
import {$,esc,fmt,duration,metric,icon,state,feedback,empty,trend} from './ui.mjs?v=7';

const colors={Fuerza:'#d4fc3d',Cardio:'#82d4fe',Movilidad:'#c6a2ff',Otro:'#ffb994'};
Object.assign(state,{data:null,metric:'combined',activityMetric:'minutes',selectedMuscle:'',tab:'strength',rows:8,loading:true});
const activeData=()=>state.demo?demoData(today()):state.data||{strength:[],sessions:[],profile:{}};
let renderAll;
export const dates=()=>{const d=activeData();return [...d.strength,...d.sessions].map(r=>r.date);};
function setPressed(ids,selected){ids.forEach(id=>$(id).setAttribute('aria-pressed',String(id===selected)));}

export function init(update){
  renderAll=update;
  $('training').innerHTML=`
    <section class="panel activity">
      <div class="panel-head"><h2>Actividad</h2><div class="segment small"><button id="activityCount">Sesiones</button><button id="activityMinutes">Minutos</button></div></div>
      <p id="activitySubtitle"></p><div class="chart" id="activityChart"></div>
      <div class="legend" id="activityLegend"></div><p id="activityNote"></p>
    </section>
    <section class="panel muscle">
      <div class="panel-head"><h2>Mapa muscular</h2>
        <div class="segment small"><button id="combined" aria-pressed="true">Combinadas</button><button id="direct">Directas</button><button id="secondary">Secundarias</button></div>
      </div>
      <div class="muscle-content">
        <div class="body-card">
          <div class="body-visual"><img src="body-map.png" alt="Mapa muscular frontal y posterior"><svg id="bodyOverlay" preserveAspectRatio="none" aria-hidden="true"></svg></div>
          <div id="selectedMuscle" aria-live="polite"></div>
        </div>
        <div><div id="muscleBars"></div><button id="allMuscles" class="link"></button></div>
      </div>
      <p id="metricHint"></p><span id="muscleMax" hidden></span>
    </section>`;
  $('historial').innerHTML=`
    <div class="panel-head"><h2>Historial</h2>
      <div class="segment small"><button id="strengthTab" aria-pressed="true">Fuerza</button><button id="sessionsTab">Sesiones</button></div>
      <label class="search" data-icon="search"><input id="filter" type="search" placeholder="Buscar ejercicio…" aria-label="Buscar en el historial"></label>
    </div>
    <div id="table"></div><div class="history-footer"><span id="tableCount"></span><button id="moreRows" class="link">Ver más</button></div>`;
  $('trend').replaceChildren(new Option('Series de fuerza','sets'),new Option('Volumen (kg)','volume'),new Option('Tiempo activo','minutes'),new Option('Cardio','cardio'),new Option('Días activos','active'));
  $('activityCount').onclick=()=>{state.activityMetric='count';update();};
  $('activityMinutes').onclick=()=>{state.activityMetric='minutes';update();};
  const metrics=['combined','direct','secondary'];
  for(const id of metrics)$(id).onclick=()=>{state.metric=id;setPressed(metrics,id);update();};
  $('allMuscles').onclick=()=>{state.allMuscles=!state.allMuscles;update();};
  for(const id of ['strength','sessions'])$(id+'Tab').onclick=()=>{
    state.tab=id;state.rows=8;$('filter').value='';
    setPressed(['strengthTab','sessionsTab'],id+'Tab');update();
  };
  $('filter').oninput=()=>{state.rows=8;update();};
  $('moreRows').onclick=()=>{state.rows+=12;update();};
  $('recMore').onclick=()=>$('coverage').showModal();
  $('demoButton').onclick=()=>{
    state.demo=!state.demo;
    state.anchor=state.demo?add(monday(today()),-1):today();
    state.rows=8;
    feedback(state.demo?'Modo ejemplo · Datos ficticios. El registro está desactivado.':state.error||'',!!state.error&&!state.demo);
    update();scrollTo(0,0);
  };
  setupEntry();
}
function drawActivity(p,agg,known){
  const count=state.activityMetric==='count',missing=agg.sessionCount-agg.durationCount;
  setPressed(['activityCount','activityMinutes'],count?'activityCount':'activityMinutes');
  $('activitySubtitle').textContent=known?fmt(agg.sessionCount)+(agg.sessionCount===1?' sesión':' sesiones')+(agg.durationCount?' · '+duration(agg.minutes):''):'Por tipo de actividad';
  $('activityNote').textContent=known&&missing?(count?`${fmt(agg.minutes)} min registrados · ${missing} sin duración`:`${missing} actividades sin duración no incluidas en esta vista.`):'';
  $('activityLegend').innerHTML=TYPES.map(t=>`<span><i class="swatch" style="background:${colors[t]}"></i>${t}</span>`).join('');
  if(!known){$('activityChart').innerHTML=empty('Conecta tus datos','Las sesiones aparecerán aquí.');return;}
  const bs=buckets(p,agg,state.mode);
  for(const b of bs){
    b.values=count?b.counts:Object.fromEntries(TYPES.map(t=>[t,0]));
    if(!count)for(const r of agg.sessions)if(within(r,b))b.values[category(r.type)]+=r.minutes??0;
  }
  const max=Math.max(0,...bs.map(b=>sum(TYPES,t=>b.values[t])));
  if(!max){$('activityChart').innerHTML=count?empty('Sin actividades registradas','No hay sesiones en este período.'):empty('Sin minutos registrados','Selecciona Sesiones para ver la actividad.');return;}
  const W=550,H=230,L=38,R=14,T=22,B=44,plotW=W-L-R,plotH=H-T-B,step=plotW/bs.length,bar=Math.min(62,step*.66);
  const tick=count?Math.max(1,Math.ceil(max/4)):Math.max(5,Math.ceil(max/20)*5),scaleMax=tick*4,y=v=>T+plotH-v/scaleMax*plotH;
  let out=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${count?'Actividades registradas por período':'Minutos registrados por período'}">`;
  for(let i=0;i<=4;i++){const v=tick*i,yy=y(v);out+=`<line x1="${L}" x2="${W-R}" y1="${yy}" y2="${yy}" /><text x="${L-8}" y="${yy+4}" text-anchor="end">${fmt(v)}</text>`;}
  bs.forEach((b,i)=>{
    const x=L+step*(i+.5);let base=0;
    for(const t of TYPES){const v=b.values[t];if(v){out+=`<rect x="${x-bar/2}" y="${y(base+v)}" width="${bar}" height="${Math.max(1,y(base)-y(base+v))}" fill="${colors[t]}" rx="2"><title>${esc(displayDate(b.start))} · ${t}: ${fmt(v)} ${count?(v===1?'actividad':'actividades'):'min'}</title></rect>`;base+=v;}}
    if(base)out+=`<text class="data-label" x="${x}" y="${y(base)-7}" text-anchor="middle">${fmt(base)}</text>`;
    if(bs.length<=8||i%2===0)out+=`<text x="${x}" y="${H-22}" text-anchor="middle">${esc(b.label)}</text>`;
    if(state.mode==='week')out+=`<text x="${x}" y="${H-6}" text-anchor="middle">${b.start.getDate()}/${b.start.getMonth()+1}</text>`;
  });
  $('activityChart').innerHTML=out+'</svg>';
}
function drawMuscles(agg,known){const metric=state.metric, combined=metric==='combined';
  $('metricHint').textContent=combined?'Directa = 1 punto · Secundaria = 0,5':'Series por grupo muscular';
  const sorted=agg.muscles.map(m=>({...m,combined:m.direct+m.secondary/2})).sort((a,b)=>b[metric]-a[metric]||b.direct-a.direct);const max=Math.max(0,...sorted.map(m=>m[metric]));const showing=state.allMuscles?sorted:sorted.slice(0,6);$('muscleMax').textContent=fmt(max);$('muscleBars').innerHTML=showing.map(m=>`<button class="muscle-row ${state.selectedMuscle===m.name?'is-selected':''}" data-muscle="${esc(m.name)}"><div class="muscle-row-head"><span class="muscle-name">${esc(m.name)}</span><span class="muscle-num">${known?fmt(m[metric]):'—'} ${combined?'pts':'series'}</span></div><div class="track"><div class="fill" style="width:${max?100*m[metric]/max:0}%"></div></div></button>`).join('');$('allMuscles').textContent=state.allMuscles?'Ver menos':'Ver todos los grupos';drawBody($('bodyOverlay'),sorted,metric,max,state.selectedMuscle,selectMuscle);const selected=sorted.find(m=>m.name===state.selectedMuscle);
  $('selectedMuscle').textContent=selected&&known?`${selected.name} · ${selected.direct} directas · ${selected.secondary} secundarias`:'Toca una zona';
  document.querySelectorAll('[data-muscle]').forEach(btn=>btn.addEventListener('click',()=>selectMuscle(btn.dataset.muscle)));}

function selectMuscle(name){
  state.selectedMuscle=state.selectedMuscle===name?'':name;
  renderAll();
}
function recommendation(data,known){
  const rec=weeklyRecommendation(data);
  const title=$('recTitle'),detail=$('recDetail');
  $('recMore').hidden=!known||!rec.mapped;
  $('recLabel').textContent=state.demo?'Ejemplo · Esta semana':'Esta semana';
  if(!known){
    title.textContent=state.loading?'Cargando…':'Sin conexión';
    detail.textContent=state.loading?'Consultando tus sesiones.':'Pulsa Actualizar para volver a intentarlo.';
    return;
  }
  if(!rec.hasStrength){
    title.textContent='Empieza la semana';
    detail.textContent='Sin series registradas. Si te has recuperado, puedes empezar por piernas.';
  }else if(!rec.mapped){
    title.textContent='Tu entreno';
    detail.textContent='Indica el músculo principal de cada ejercicio para ver qué grupos faltan.';
  }else if(!rec.priority){
    title.textContent='Semana completa';
    detail.textContent='Has trabajado todos los grupos de forma directa.';
  }else{
    title.textContent=(['piernas','hombros','brazos'].includes(rec.priority.name)?'Tocan ':'Toca ')+rec.priority.name;
    const pending=rec.priority.missing.map(m=>m.toLocaleLowerCase('es'));
    detail.textContent='Sin series directas de '+new Intl.ListFormat('es').format(pending)+'.';
  }
  $('recMore').firstChild.textContent=rec.priority?'Ver grupos pendientes':'Ver grupos trabajados';
  $('groupList').innerHTML=rec.groups.map(g=>'<div class="line"><strong>'+esc(g.name)+' · '+g.direct+' series</strong><span>'+esc(g.missing.join(', ')||'Completo')+'</span></div>').join('');
}
function drawTable(agg,known){
  const strength=state.tab==='strength',filter=normalize($('filter').value);
  $('filter').placeholder=strength?'Buscar ejercicio…':'Buscar sesión…';
  const list=[...(strength?agg.strength:agg.sessions)].reverse().filter(r=>normalize([r.exercise,r.type,r.main,r.notes,r.basis,displayDate(r.date)].join(' ')).includes(filter)).sort((a,b)=>b.date-a.date);
  const rows=list.slice(0,state.rows);
  const head=strength?['Fecha','Ejercicio','Grupo','Series × reps','Carga','RIR']:['Fecha','Actividad','Tiempo','Distancia','RPE'];
  let html='<table><thead><tr>'+head.map(s=>'<th scope="col">'+s+'</th>').join('')+'</tr></thead><tbody>';
  for(const r of rows){
    const vals=strength?[displayDate(r.date),r.exercise,r.main||'—',r.sets+' × '+(r.reps!=null?fmt(r.reps):r.seconds!=null?fmt(r.seconds)+' s':'—'),r.load==null?(externalLoad(r)!=null?`${r.basis} · ≈ ${fmt(externalLoad(r),2)} kg`:r.basis||'—'):fmt(r.load,2)+' kg'+(r.basis?' · '+r.basis:''),fmt(r.rir)]
      :[displayDate(r.date),r.type,r.minutes==null?'—':duration(r.minutes),r.distance==null?'—':fmt(r.distance,2)+' km',fmt(r.rpe)];
    html+='<tr>'+vals.map((v,i)=>'<td data-label="'+head[i]+'">'+esc(v)+(i===1&&r.notes?'<small>'+esc(r.notes)+'</small>':'')+'</td>').join('')+'</tr>';
  }
  $('table').innerHTML=rows.length?html+'</tbody></table>':empty(!known?'Sin datos':filter?'Sin coincidencias':'No hay registros en este período');
  $('tableCount').textContent=rows.length+' de '+list.length+' registros';
  $('moreRows').hidden=rows.length>=list.length;
}
export function render(p){
  const data=activeData(),known=state.demo||!!state.data;
  const agg=aggregate(data,p);
  $('register').disabled=state.demo||state.loading||!state.data||!!state.error;
  $('demoButton').disabled=state.loading;
  $('demoButton').textContent=state.demo?'Ver datos reales':'Ver ejemplo';
  recommendation(data,known);
  $('metrics').innerHTML=metric('sets','Series de fuerza',known?fmt(agg.sets):'—')
    +metric('time','Tiempo activo',known&&agg.durationCount?duration(agg.minutes):'—')
    +metric('pulse','Cardio',known&&(!agg.cardioMissing||agg.cardio)?fmt(agg.cardio)+' min':'—')
    +metric('days','Días activos',known?fmt(agg.active):'—')
    +metric('volume','Volumen',known&&(!agg.sets||agg.volumeSets)?(agg.volumeEstimated?'≈ ':'')+fmt(agg.volume,1)+' kg':'—','Carga externa · poleas S8000');
  drawActivity(p,agg,known);drawMuscles(agg,known);
  const k=$('trend').value;
  trend(p,b=>aggregate(data,b)[k],{sets:'series',volume:'kg',minutes:'minutos',cardio:'minutos de cardio',active:'días activos'}[k]);
  const start=num(data.profile['peso inicial aproximado (kg)']),height=num(data.profile['altura (cm)']);
  $('profileInfo').textContent=[start?'Peso inicial '+fmt(start)+' kg':'',height?fmt(height)+' cm':'',agg.rpe!=null?'RPE medio '+fmt(agg.rpe)+'/10':''].filter(Boolean).join(' · ');
  drawTable(agg,known);
}
export async function refresh(){
  state.loading=true;state.demo=false;state.error='';feedback('');
  $('cloudState').textContent='Consultando Supabase…';
  renderAll();
  try{
    const [force,sessions,profile]=await readFer();
    state.data={strength:parseStrength(force),sessions:parseSessions(sessions),profile:parseProfile(profile)};
    $('cloudState').textContent='Actualizado · '+new Date().toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'});
  }catch{
    state.error=(state.data?'Se muestran datos anteriores. ':'')+'No se pudo actualizar. Comprueba tu conexión.';
    $('cloudState').textContent='Sin actualizar';feedback(state.error,true);
  }finally{state.loading=false;}
}

function setupEntry(){
  const form=$('ferForm'),dialog=$('entry'),f=form.elements,rows=$('setRows');
  const strength=()=>!$('setFields').disabled;
  for(const field of [f.muscle,f.second,f.third]){
    field.replaceChildren(new Option(field===f.muscle?'Seleccionar':'Ninguno',''),...MUSCLES.map(m=>new Option(m,m)));
  }
  function updateRows(){
    const body=f.unit.value==='Peso corporal';
    for(const row of rows.children){
      const inputs=row.querySelectorAll('input');
      row.querySelector('button').hidden=rows.children.length===1;
      inputs[2].disabled=body;
      inputs[2].step=f.unit.value==='Placas'?'1':'.01';
      row.querySelector('.amount').textContent=f.measure.value==='Segundos'?'Seg.':'Reps';
      row.querySelector('.load').textContent=f.unit.value==='Placas'?'Placas':'Kg';
    }
  }
  function addRow(){
    const row=document.createElement('div');
    row.className='set-row';
    row.innerHTML='<label>Series<input type="number" inputmode="numeric" min="1" max="999" required value="1"></label><label><span class="amount">Reps</span><input type="number" min="1" max="9999" inputmode="numeric" required></label><label><span class="load">Kg</span><input type="number" inputmode="decimal" min="0" max="5000" required></label><button aria-label="Quitar serie" type="button">'+icon('close')+'</button>';
    const previous=rows.lastElementChild?.querySelectorAll('input');
    if(previous)row.querySelectorAll('input').forEach((input,i)=>input.value=previous[i].value);
    row.querySelector('button').onclick=()=>{row.remove();updateRows();};
    rows.append(row);updateRows();
  }
  function switchMode(sets){
    $('sessionFields').hidden=$('sessionFields').disabled=sets;
    $('setFields').hidden=$('setFields').disabled=!sets;
    setPressed(['sessionMode','setMode'],sets?'setMode':'sessionMode');
    form.querySelector('.save').textContent=sets?'Guardar series':'Guardar sesión';
    $('entryError').textContent='';
  }
  switchMode(false);
  f.unit.onchange=f.measure.onchange=updateRows;
  $('sessionMode').onclick=()=>switchMode(false);
  $('setMode').onclick=()=>switchMode(true);
  $('addSet').onclick=addRow;
  f.exercise.onchange=()=>{
    const r=[...state.data.strength].reverse().find(x=>normalize(x.exercise)===normalize(f.exercise.value));
    f.muscle.value=r?.main||'';f.second.value=r?.secondary[0]||'';f.third.value=r?.secondary[1]||'';
    f.unit.value=/placa/i.test(r?.basis)?'Placas':/lastre/i.test(r?.basis)?'Lastre (kg)':/peso corporal/i.test(r?.basis)?'Peso corporal':'Kg totales';
    f.measure.value=r?.seconds?'Segundos':'Repeticiones';updateRows();
  };
  $('register').onclick=()=>{
    if(state.demo||!state.data)return;
    $('exercises').replaceChildren(...Array.from(new Set(state.data.strength.map(r=>r.exercise)),v=>new Option(v,v)));
    $('activities').replaceChildren(...Array.from(new Set(['Fuerza','Cardio','Carrera','Movilidad','Baile','Paseo',...state.data.sessions.map(r=>r.type)]),v=>new Option(v,v)));
    f.day.max=key(today());if(!f.day.value)f.day.value=f.day.max;
    if(!rows.children.length)addRow();
    dialog.showModal();
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    if(dialog.inert||state.demo||!state.data)return;
    const sets=strength(),common={date:f.day.value,notes:f.notes.value.trim()||null};
    let entries;
    try{
      if(!(sets?f.exercise:f.activity).value.trim())throw Error('Indica el nombre.');
      if(sets){
        const groups=[f.muscle.value,f.second.value,f.third.value].filter(Boolean);
        if(new Set(groups).size!==groups.length)throw Error('Revisa los músculos repetidos.');
        entries=Array.from(rows.children,row=>{
          const [qty,amount,load]=Array.from(row.querySelectorAll('input'),input=>input.value);
          return {...common,exercise:f.exercise.value.trim(),main_muscle:f.muscle.value,
            secondary_1:f.second.value||null,secondary_2:f.third.value||null,
            ...ferSet({qty,amount,load,unit:f.unit.value,measure:f.measure.value})};
        });
      }else entries=[{...common,type:f.activity.value.trim(),minutes:+f.duration.value,
        distance_km:f.km.value?+f.km.value:null,rpe:f.rpe.value?+f.rpe.value:null}];
    }catch(error){$('entryError').textContent=error.message;return;}
    dialog.inert=true;dialog.oncancel=e=>e.preventDefault();
    $('entryError').textContent='Guardando…';
    try{
      await logFer(sets,entries);
      dialog.close();form.reset();rows.replaceChildren();switchMode(sets);
      state.anchor=date(common.date);$('filter').value='';
      state.tab=sets?'strength':'sessions';
      setPressed(['strengthTab','sessionsTab'],state.tab+'Tab');
      await refresh();renderAll();
      if(!state.error)feedback((sets?'Series guardadas':'Sesión guardada')+' · '+displayDate(state.anchor));
    }catch{
      $('entryError').textContent='No se pudo confirmar el registro. Comprueba el historial antes de repetir.';
    }finally{dialog.inert=false;dialog.oncancel=null;}
  };
}
