import {add, key, monday, period, move, sum} from './model.mjs?v=7';

export function dailyValues({weight,energy,hours,minutes}){
  const read=s=>s===''?null:Number(s);
  const sleep=hours===''&&minutes===''?null:Number(hours)*60+Number(minutes);
  const values={weight_kg:read(weight),energy:read(energy),sleep_minutes:sleep};
  if(Object.values(values).every(v=>v==null))throw Error('Indica al menos una medida.');
  if(sleep>1440)throw Error('El sueño no puede superar las 24 horas.');
  return values;
}

export function physicalStats(rows,p){
  const entries=rows.filter(r=>r.day>=key(p.start)&&r.day<=key(p.end)).sort((a,b)=>b.day.localeCompare(a.day));
  const weights=entries.filter(r=>r.weight_kg!=null);
  const mean=field=>{
    const values=entries.map(r=>r[field]).filter(v=>v!=null);
    return values.length?sum(values,v=>Number(v))/values.length:null;
  };
  return {entries,weight:weights[0]?.weight_kg,day:weights[0]?.day,
    delta:weights.length>1?weights[0].weight_kg-weights.at(-1).weight_kg:null,
    sleep:mean('sleep_minutes'),energy:mean('energy')};
}

export function totals(rows){
  return {sets:sum(rows,r=>r.s??1),reps:sum(rows,r=>(r.s??1)*r.r),
    volume:sum(rows,r=>(r.s??1)*r.r*r.k),days:new Set(rows.map(r=>r.d)).size};
}

export function ferSet({qty,amount,load,unit,measure}){
  const plates=unit==='Placas',body=unit==='Peso corporal',timed=measure==='Segundos';
  if(!body&&load==='')throw Error('Indica la carga o selecciona peso corporal.');
  return {sets:Number(qty),reps:timed?null:Number(amount),seconds:timed?Number(amount):null,
    load_kg:plates||body?null:Number(load),
    load_basis:plates?Number(load)+(Number(load)===1?' placa':' placas'):unit==='Lastre (kg)'?'Lastre':body?unit:'Total'};
}

// Keep the comparison aligned with the elapsed portion of the current period.
export function previousPeriod(mode,anchor,p,now){
  if(mode==='all')return null;
  const prev=period(mode,move(mode,anchor,-1));
  if(p.end>now){
    const limit=add(prev.start,Math.round((now-p.start)/86400000));
    if(limit<prev.end)prev.end=limit;
  }
  return prev;
}

export function trendPeriods(mode,p){
  if(mode==='week')return Array.from({length:6},(_,i)=>{
    const start=add(monday(p.start),7*(i-5));
    return {start,end:add(start,6)};
  });
  const result=[];
  const days=Math.round((p.end-p.start)/86400000)+1;
  const stride=days<=7?1:Math.max(1,Math.ceil(days/8));
  for(let start=p.start;start<=p.end;start=add(start,stride)){
    const end=add(start,stride-1);
    result.push({start,end:end>p.end?p.end:end});
  }
  return result;
}

export function limitDates(rows,p){
  const min=key(p.start),max=key(p.end);
  return rows.filter(r=>r.d>=min&&r.d<=max);
}
