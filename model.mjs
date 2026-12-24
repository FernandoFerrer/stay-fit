export const MUSCLES=['Pectoral','Dorsales','Espalda alta','Deltoides anterior','Deltoides lateral','Deltoides posterior','Bíceps','Tríceps','Antebrazos','Abdominales / core','Lumbar','Glúteos','Cuádriceps','Isquiotibiales','Gemelos','Abductores / aductores','Serrato'];
export const TYPES=['Fuerza','Cardio','Movilidad','Otro'];
export const normalize=s=>String(s??'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function num(v){if(v===null||v===undefined||String(v).trim()==='')return null; if(typeof v==='number')return Number.isFinite(v)?v:null; const s=String(v).trim().replace(/\s/g,''); const n=Number(s.includes(',')?s.replace(/\./g,'').replace(',','.'):s);return Number.isFinite(n)?n:null;}
export function date(v){if(v==null||v==='')return null; if(typeof v==='number'){const d=new Date(Date.UTC(1899,11,30)+v*86400000);return date(d.toISOString().slice(0,10));}const s=String(v).trim();let m=s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/); if(m){const d=new Date(+m[3],+m[2]-1,+m[1],12);return d.getMonth()===+m[2]-1&&d.getDate()===+m[1]?d:null;}m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m){const d=new Date(+m[1],+m[2]-1,+m[3],12);return d.getMonth()===+m[2]-1&&d.getDate()===+m[3]?d:null;}return null;}
export function key(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
export function today(){return date(new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()));}
export function add(d,n){return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n,12);}
export function monday(d){return add(d,-((d.getDay()+6)%7));}
const startMonth=(d,n=0)=>new Date(d.getFullYear(),d.getMonth()+n,1,12);
export function period(mode,anchor,dates=[]){let start,end;if(mode==='week'){start=monday(anchor);end=add(start,6);}else if(mode==='month'){start=startMonth(anchor);end=add(startMonth(anchor,1),-1);}else if(mode==='quarter'){start=startMonth(anchor,-2);end=add(startMonth(anchor,1),-1);}else{const sorted=[...dates,anchor].sort((a,b)=>a-b);start=sorted[0];end=sorted.at(-1);}return {start,end};}
export function move(mode,anchor,delta){if(mode==='week')return add(anchor,7*delta);if(mode==='month'||mode==='quarter')return startMonth(anchor,delta*(mode==='month'?1:3));return anchor;}
const positive=v=>{const n=num(v);return n!==null&&n>=0?n:null;};
export function parseStrength(rows){return rows.map(r=>({date:date(r[1]),exercise:String(r[2]??'').trim(),sets:positive(r[3]),reps:positive(r[4]),seconds:positive(r[5]),load:positive(r[6]),basis:String(r[7]??'').trim(),rir:positive(r[8]),main:String(r[9]??'').trim(),secondary:[r[10],r[11]].filter(Boolean).map(s=>String(s).trim()),notes:String(r[12]??'')})).filter(r=>r.date&&r.exercise&&r.sets>0);}
export function parseSessions(rows){return rows.map(r=>({date:date(r[1]),type:String(r[2]??'').trim(),minutes:positive(r[3]),distance:positive(r[4]),rpe:positive(r[5]),notes:String(r[6]??'')})).filter(r=>r.date&&r.type);}
export function parseProfile(rows){return Object.fromEntries(rows.filter(r=>r[1]&&r[2]).map(r=>[normalize(r[1]),String(r[2])]));}
export const category=t=>/^fuerza\b/.test(normalize(t))?'Fuerza':/carrera|cardio|baile|paseo|caminar|bicicleta|ciclismo|natacion|running|senderismo/.test(normalize(t))?'Cardio':/movilidad|estiramiento/.test(normalize(t))?'Movilidad':'Otro';
export const within=(r,p)=>r.date>=p.start&&r.date<=p.end;
export const sum=(arr,fn)=>arr.reduce((s,x)=>s+(fn(x)||0),0);
// Fitness Tech Smith S8000, nominal stack mass and 2:1 pulley ratio.
// Fixed block mass is estimated from total stack minus the selectable plates.
export const S8000={stackKg:75,selectable:12,plateKg:5.6,ratio:2};
export function externalLoad(r,config=S8000){
  const basis=normalize(r.basis);
  if(/peso corporal/.test(basis))return null;
  if(Number.isFinite(r.load)&&r.load>=0)return r.load;
  const plates=basis.match(/^(\d+)\s*placas?$/);
  const count=plates?Number(plates[1]):/^(solo placa fija|sin placas?)$/.test(basis)?0:null;
  if(count===null||count>config.selectable)return null;
  const fixedKg=config.stackKg-config.selectable*config.plateKg;
  return (fixedKg+count*config.plateKg)/config.ratio;
}
export function volumeStats(strength){
  let volume=0,volumeSets=0,estimated=false;
  for(const r of strength){
    const kg=externalLoad(r);
    if(!(r.reps>0)||kg===null)continue;
    const sides=/\bpor (?:brazo|pierna|lado)\b|\b cada (?:brazo|pierna|lado)\b/.test(normalize(r.notes))?2:1;
    volume+=r.sets*r.reps*kg*sides;
    volumeSets+=r.sets;
    estimated||=r.load==null;
  }
  return {volume,volumeSets,volumeEstimated:estimated};
}
export function aggregate(data,p){const strength=data.strength.filter(r=>within(r,p));const sessions=data.sessions.filter(r=>within(r,p)); const muscles=new Map(MUSCLES.map(m=>[normalize(m),{name:m,direct:0,secondary:0}]));const ensure=m=>{const k=normalize(m);if(!muscles.has(k))muscles.set(k,{name:m,direct:0,secondary:0});return muscles.get(k);};for(const r of strength){if(r.main)ensure(r.main).direct+=r.sets;for(const m of new Set(r.secondary.map(normalize))){if(m&&m!==normalize(r.main)){const label=r.secondary.find(x=>normalize(x)===m);ensure(label).secondary+=r.sets;}}}const rpe=sessions.map(s=>s.rpe).filter(v=>v!==null&&v>=1&&v<=10); const active=new Set([...strength,...sessions].map(r=>key(r.date)));const cardio=sessions.filter(r=>category(r.type)==='Cardio');return{strength,sessions,...volumeStats(strength),muscles:[...muscles.values()].sort((a,b)=>b.direct-a.direct||b.secondary-a.secondary),sets:sum(strength,r=>r.sets),sessionCount:sessions.length,cardio:sum(cardio,r=>r.minutes),cardioMissing:cardio.filter(r=>r.minutes===null).length,active:active.size,minutes:sum(sessions,r=>r.minutes),durationCount:sessions.filter(r=>r.minutes!==null).length,rpe:rpe.length?sum(rpe,x=>x)/rpe.length:null};}
export function buckets(p,agg,mode){const days=Math.round((p.end-p.start)/86400000)+1;const stride=mode==='week'?1:days<=31?Math.max(1,Math.ceil(days/10)):Math.max(7,Math.ceil(days/12));const result=[];for(let d=p.start;d<=p.end;d=add(d,stride)){const end=add(d,stride-1)>p.end?p.end:add(d,stride-1);const b={start:d,end,label:days<=7?new Intl.DateTimeFormat('es-ES',{weekday:'short'}).format(d).replace('.',''):new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short'}).format(d),sets:0,counts:Object.fromEntries(TYPES.map(t=>[t,0]))};for(const r of agg.strength)if(within(r,{start:d,end}))b.sets+=r.sets;for(const r of agg.sessions)if(within(r,{start:d,end}))b.counts[category(r.type)]++;result.push(b);}return result;}
export function displayDate(d){return new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short',year:'numeric'}).format(d);}
export function demoData(anchor=today()){const strength=[],sessions=[];const m=monday(anchor);const names=[['Press banca','Pectoral',['Tríceps','Deltoides anterior'],4,8,55],['Dominadas neutras','Dorsales',['Bíceps'],4,6,5],['Remo','Espalda alta',['Bíceps','Deltoides posterior'],3,10,35],['Sentadilla','Cuádriceps',['Glúteos','Lumbar'],4,8,60],['Peso muerto rumano','Isquiotibiales',['Glúteos','Lumbar'],3,10,55],['Elevación lateral','Deltoides lateral',[],3,12,8],['Curl bíceps','Bíceps',['Antebrazos'],3,10,12],['Plancha','Abdominales / core',[],3,null,null]];for(let w=-11;w<=0;w++){for(const day of [0,2,4,5]){const d=add(m,w*7+day);if(d>anchor)continue;sessions.push({date:d,type:'Fuerza',minutes:55+(day%3)*10,rpe:6+(day%3),distance:null,notes:''});for(let i=0;i<4;i++){const [exercise,main,secondary,sets,reps,load]=names[(day*2+i)%names.length];strength.push({date:d,exercise,main,secondary,sets:sets+(w%3===0?1:0),reps,load:load===null?null:Math.max(1,load+w*.5),basis:'Total',seconds:reps===null?40:null,notes:''});}if(day===2||day===5)sessions.push({date:d,type:'Carrera',minutes:22+day,distance:3.5,rpe:5,notes:''});if(day===0)sessions.push({date:d,type:'Movilidad',minutes:15,distance:null,rpe:3,notes:''});}}return {strength,sessions,profile:{'peso inicial aproximado (kg)':'75','altura (cm)':'175','fecha del perfil':'Ejemplo','frecuencia habitual':'4 sesiones de fuerza por semana.'}};}

// Current calendar week, independent of the dashboard's historical filters.
const TRAINING_GROUPS=[
  {name:'piernas',muscles:['Cuádriceps','Isquiotibiales','Glúteos','Gemelos','Abductores / aductores']},
  {name:'hombros',muscles:['Deltoides anterior','Deltoides lateral','Deltoides posterior']},
  {name:'espalda',muscles:['Dorsales','Espalda alta','Serrato']},
  {name:'pecho',muscles:['Pectoral']},
  {name:'brazos',muscles:['Bíceps','Tríceps','Antebrazos']},
  {name:'core y lumbar',muscles:['Abdominales / core','Lumbar']}
];
export function weeklyRecommendation(data,anchor=today()){
  const start=monday(anchor);
  const agg=aggregate(data,{start,end:anchor});
  const counts=new Map(agg.muscles.map(m=>[normalize(m.name),m]));
  const groups=TRAINING_GROUPS.map(g=>{
    const muscles=g.muscles.map(name=>counts.get(normalize(name))||{name,direct:0,secondary:0});
    const direct=sum(muscles,m=>m.direct),secondary=sum(muscles,m=>m.secondary);
    return {name:g.name,direct,secondary,missing:muscles.filter(m=>m.direct===0).map(m=>m.name),
      score:(direct+secondary*.25)/muscles.length};
  });
  const missing=groups.filter(g=>g.missing.length).sort((a,b)=>a.score-b.score||b.missing.length-a.missing.length);
  const mapped=groups.some(g=>g.direct>0||g.secondary>0);
  return {start,end:anchor,groups,priority:missing[0]||null,remaining:missing.slice(1),hasStrength:agg.strength.length>0,mapped};
}
