import {ensureAccess,readDaily,writeDaily,readPortrait} from './supabase.mjs?v=9';
import {today,date,key,displayDate} from './model.mjs?v=7';
import {dailyValues,physicalStats} from './tracking.mjs?v=7';
import {$,fmt,duration,decorate,metric,shortDate,state,bindDates,getPeriod} from './ui.mjs?v=7';

const cf=new URLSearchParams(location.search).get('perfil')==='maribel';
const profile=cf?'maribel':'fer',name=cf?'Maribel':'Fer';
document.body.classList.toggle('cf',cf);
document.querySelector('.athlete').src=cf?'assets/crossfit.webp':'assets/strength.webp';
$(profile+'Link').setAttribute('aria-current','page');
$('greeting').textContent='Hola, '+name;
await ensureAccess();

// Keep the public cover until the authenticated portrait has decoded.
async function showPortrait(){
  const url=await readPortrait(profile);
  if(!url)return;
  const full=$('portrait').querySelector('img');
  full.src=url;
  await full.decode();
  full.alt='Retrato deportivo de '+name;
  const banner=document.querySelector('.athlete');
  banner.src=url;
  banner.classList.add('personal');
  $('enlarge').onclick=()=>$('portrait').showModal();
  $('enlarge').hidden=false;
}
showPortrait().catch(()=>{ /* The dashboard works without a portrait. */ });
document.title=name+' · StayFit';
const page=await import(cf?'./crossfit.mjs?v=9':'./app.mjs?v=10');
let readings=[],ready=false;
const daily=$('daily'),form=$('dailyForm'),fields=form.elements;
const dailyDay=fields.day;
dailyDay.max=key(today());
function render(){
  const dates=state.demo?[]:readings.map(r=>date(r.day));
  const p=getPeriod([...dates,...page.dates()]);
  page.render(p);
  $('measure').disabled=!ready||state.demo;
  $('dailyHistory').hidden=state.demo;
  const stats=physicalStats(state.demo?[]:readings,p);
  const {weight,day,delta,sleep,energy,entries}=stats;
  const label=day?shortDate(date(day))+(delta!=null?' · '+(delta>0?'+':'')+fmt(delta,2)+' kg':''):'Sin medición';
  $('readings').innerHTML=metric('weight','Peso',weight!=null?fmt(weight,2)+' kg':'—',label)
    +metric('moon','Sueño',duration(sleep),'Media por noche')
    +metric('bolt','Energía',energy==null?'—':fmt(energy)+' / 10','Media del período');
  $('dailyHistory').querySelector('summary').textContent='Mediciones del período ('+entries.length+')';
  $('dailyList').replaceChildren();
  if(!entries.length)$('dailyList').textContent='Pulsa Anotar para guardar tu primera medición del período.';
  if(delta!=null)$('dailyList').textContent='El cambio de peso compara la última medición con la primera del período.';
  for(const r of entries){
    const button=document.createElement('button');
    button.className='reading';
    button.textContent=displayDate(date(r.day))+' · '+[r.weight_kg!=null?fmt(r.weight_kg,2)+' kg':'',r.sleep_minutes!=null?duration(r.sleep_minutes):'',r.energy!=null?fmt(r.energy)+'/10':''].filter(Boolean).join(' · ');
    button.insertAdjacentHTML('beforeend','<b>Editar</b>');
    button.onclick=()=>openDaily(r.day);
    $('dailyList').append(button);
  }
}
function loadDay(){
  const row=readings.find(r=>r.day===dailyDay.value);
  fields.weight.value=row?.weight_kg??'';
  fields.energy.value=row?.energy??'';
  fields.hours.value=row?.sleep_minutes!=null?Math.floor(row.sleep_minutes/60):'';
  fields.minutes.value=row?.sleep_minutes!=null?row.sleep_minutes%60:'';
  $('dailyTitle').textContent=(row?'Editar':'Estado físico')+' · '+name;
  $('dailyError').textContent='';
  $('deleteDaily').hidden=!row;
}
function openDaily(day){
  if(!ready||state.demo)return;
  dailyDay.max=key(today());dailyDay.value=day;loadDay();daily.showModal();
}
dailyDay.onchange=loadDay;
$('measure').onclick=()=>openDaily(key(today()));
async function saveDay(remove){
  if(!ready||state.demo||form.inert||(!remove&&!form.reportValidity()))return;
  const day=dailyDay.value,previous=readings.find(r=>r.day===day);
  if(remove&&(!previous||!confirm('¿Eliminar la medición del '+displayDate(date(day))+' de '+name+'?')))return;
  let values;
  try{values=remove?null:dailyValues(Object.fromEntries(new FormData(form)));}
  catch(error){$('dailyError').textContent=error.message;return;}
  form.inert=true;daily.oncancel=e=>e.preventDefault();
  try{
    const saved=await writeDaily(profile,day,previous,values);
    readings=readings.filter(r=>r.day!==day);
    if(!remove)readings.unshift(saved);
    state.anchor=date(day);
    $('dailyState').textContent=remove?'Medición eliminada.':'Guardado · '+displayDate(date(day));
    daily.close();render();
  }catch{
    $('dailyError').textContent='No se pudo confirmar el cambio. Cierra y actualiza antes de repetir.';
  }finally{form.inert=false;daily.oncancel=null;}
}
form.onsubmit=e=>{e.preventDefault();saveDay(false);};
$('deleteDaily').onclick=()=>saveDay(true);

async function refresh(){
  if($('refresh').disabled)return;
  $('refresh').disabled=true;
  $('measure').disabled=true;ready=false;
  $('dailyState').textContent='';$('dailyHistory').open=false;
  const measurements=readDaily(profile).then(rows=>{readings=rows;ready=true;}).catch(()=>{
    readings=[];$('dailyState').textContent='No se pudieron leer las mediciones. Pulsa Actualizar.';
  });
  await Promise.all([page.refresh(),measurements]);
  $('refresh').disabled=false;
  render();
}
page.init(render);
bindDates(render);decorate();
$('refresh').onclick=refresh;
const tabs=[...document.querySelectorAll('.tabs a')].filter(a=>cf||!a.classList.contains('only-cf'));
function highlight(){
  const active=tabs.filter(a=>document.querySelector(a.hash).getBoundingClientRect().top<=document.querySelector('header').offsetHeight+25).at(-1)||tabs[0];
  const end=scrollY>0 && innerHeight+scrollY>=document.documentElement.scrollHeight-3;
  for(const a of tabs){
    if(a===(end?tabs.at(-1):active))a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  }
}
addEventListener('scroll',highlight,{passive:true});
render();
await refresh();
if(tabs.some(a=>a.hash===location.hash))document.querySelector(location.hash)?.scrollIntoView();
highlight();
