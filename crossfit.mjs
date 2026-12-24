import {readMaribel,saveMaribel} from './supabase.mjs?v=7';
import {date as parseDate} from './model.mjs?v=7';
import {$ as el,metric,feedback,trend,state as dashboard} from './ui.mjs?v=7';
import {totals,limitDates} from './tracking.mjs?v=7';

let read,draw,allDates;
export const dates=()=>allDates();
export const refresh=()=>read();
export const render=p=>draw(p);

export function init(renderAll){
  el('demoButton').remove();
  el('recLabel').textContent='CrossFit';
  el('recTitle').textContent='Tu box';
  el('recDetail').textContent='Tus marcas y pesos de trabajo.';
  el('recMore').hidden=false;
  el('recMore').firstChild.textContent='Calcular porcentajes';
  el('recMore').onclick=()=>el('calculator').scrollIntoView();
  el('awardSlot').innerHTML=`
    <section class="panel" id="crossfit">
      <div class="award">
        <div>
          <div class="award-title" data-icon="medal"><h2 id="awardTitle">1RM personal</h2></div>
          <strong id="awardKg">—</strong><p id="awardNote"></p>
        </div>
        <div class="selection">
          <label>Movimiento<select id="move"></select></label>
          <details id="movements"><summary>Gestionar movimientos</summary>
            <form id="add" class="line"><input required maxlength="65" aria-label="Nuevo movimiento" id="custom" placeholder="Otro movimiento"><button>Añadir</button></form>
            <div class="actions"><button id="rename">Cambiar nombre</button><button class="danger" id="removeMove">Eliminar movimiento</button></div>
          </details>
        </div>
      </div>
    </section>
    <dialog id="editor"><form id="correct"><h2>Editar bloque</h2>
 <label>Movimiento<select id="changeMove"></select></label>
 <label>Fecha<input id="changeDay" type="date" min="1900-01-01" required></label>
 <div id="changeFields"></div><button class="save">Guardar cambios</button>
 <button type="button" id="cancel" >Cancelar</button></form></dialog>
 <button hidden id="undo">Deshacer eliminación</button>

  `;
  el('training').innerHTML=`
    <div class="stack">
      <section class="panel" id="record">
        <div class="panel-head"><h2>Registro de ejercicio</h2></div>
        <p id="logName"></p>
        <form id="log">
          <label>Fecha<input id="day" type="date" required min="1900-01-01"></label>
          <button type="button" class="link" id="repeat" hidden></button>
          <div id="blocks"></div>
          <p id="sum" aria-live="polite"></p>
          <div class="pair"><button type="button" id="more" data-icon="plus">Añadir bloque</button>
          <button class="save">Guardar ejercicio</button></div>
        </form>
        <p role="status" id="msg"></p>
      </section>
      <section class="panel records"><h2>Récords personales</h2><div id="pr"></div></section>
    </div>
    <section class="panel" id="calculator">
      <div class="panel-head"><h2>Calculadora</h2><span>1RM de referencia</span></div>
      <strong id="rm">—</strong><p id="origin"></p>
      <label>Serie de referencia<select id="base"></select></label>
 <div class="pair"><label>Porcentaje (%)<input type="number" id="pct" min="1" max="150" step=".1" value="75"></label>
 <label>Redondeo<select id="step"><option value="0">Sin redondeo</option><option>0.5</option><option>1</option><option>2.5</option><option>5</option></select></label></div>
 <strong id="target" aria-live="polite"></strong><p>Pesos de trabajo · kg</p><div class="bars" id="bars"></div>
 
      <details><summary>Cómo se calcula el 1RM</summary>
        <p>Para una repetición se usa la carga levantada. De 2 a 10 se estima con Epley (peso × (1 + repeticiones / 30)). La estimación supone una serie cercana al máximo. Las series más largas solo cuentan en el historial y los récords.</p>
      </details>
    </section>`;
  el('historial').innerHTML='<div class="panel-head"><h2>Historial</h2><button class="link" id="choose">Cambiar movimiento</button></div><p id="historyName"></p><div id="history"></div>';
  el('trend').replaceChildren(new Option('Volumen','volume'),new Option('Series','sets'),new Option('Repeticiones','reps'),new Option('Días activos','days'));
  el('choose').onclick=()=>{el('crossfit').scrollIntoView();el('move').focus({preventScroll:true});};
  el('register').onclick=()=>{el('record').scrollIntoView();el('day').focus({preventScroll:true});};
 const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Madrid'})
 const n=x=>x.toLocaleString('es-ES',{maximumFractionDigits:2}), date=d=>d.split('-').reverse().join('/')
 const estimate=r=>r.k*(r.r===1?1:1+r.r/30)
 const detail=r=>(r.s??1)+' × '+r.r+' con '+n(r.k)+' kg'
 const label=r=>date(r.d)+' · '+detail(r)
 function summary(rows){
 let sets=0,reps=0,volume=0
 for(const x of rows){let s=x.s??1;sets+=s;reps+=s*x.r;volume+=s*x.r*x.k}
 return sets+(sets===1?' serie':' series')+' · '+reps+' rep. · '+n(volume)+' kg de volumen'
 }

 const state=el('cloudState')
 let data={moves:[],rows:[],version:''},busy=false,available=false
 function lock(on){
 busy=on
 for(const x of document.querySelectorAll('#training form,#movements,#history,#undo,#move,#editor form,#repeat,#bars,#register'))x.inert=on||!available
 el('refresh').disabled=on
 el('register').disabled=on||!available
 }
 async function refresh(){
 if(busy||editor.open)return
 lock(true);feedback('');state.textContent='Leyendo Supabase…'
 try{
 const result=await readMaribel()
 validate(result)
 data=result;available=true
 options(data.moves.includes(move.value)?move.value:data.moves[0])
 el('undo').hidden=true
 state.textContent='Supabase · '+data.rows.length+' bloques'
 }catch(e){available=false;state.textContent='Sin actualizar';feedback('No se pudo leer el perfil. Pulsa Actualizar.',true)}
 finally{lock(false)}
 }
 const signature=model=>JSON.stringify([model.moves,model.rows.map(x=>JSON.stringify([x.id,x.d,x.m,x.s,x.r,x.k])).sort()])
 async function save(next){
 if(busy||!available)return false
 lock(true);let sent=false
 try{
 validate(next)
 next={...next,rows:next.rows.map(r=>r.id?r:{...r,id:crypto.randomUUID()})}
 state.textContent='Guardando en Supabase…'
 sent=true
 const check=await saveMaribel(data.version,next.moves,next.rows)
 if(signature(check)!==signature(next))throw Error('No se pudo confirmar el resultado.')
 data=check
 el('undo').hidden=true
 state.textContent='Guardado · '+data.rows.length+' bloques'
 return true
 }catch(e){state.textContent=sent?'Revisa el historial antes de repetir.':'No se ha guardado.';el('msg').textContent=e.message+(sent?' Pulsa Actualizar antes de repetir.':'');alert(el('msg').textContent);return false}
 finally{lock(false)}
 }
 const move=el('move'),base=el('base')
 function options(m){move.replaceChildren(...data.moves.map(x=>new Option(x,x)));if(m)move.value=m;drawMovement()}
 el('day').value=el('day').max=today()
 el('add').onsubmit=async e=>{
 e.preventDefault()
 let m=el('custom').value.trim()
 if(!m)return
 let found=data.moves.find(x=>x.toLowerCase()===m.toLowerCase())
 if(found||await save({...data,moves:[...data.moves,m]})){options(found||m);el('custom').value=''}
 }
 const blocks=el('blocks')
 function readBlocks(){
 return Array.from(blocks.children,b=>{
 const [sets,reps,kg]=b.querySelectorAll('input')
 return {m:move.value,d:el('day').value,s:+sets.value,r:+reps.value,k:Number(kg.value.replace(',','.'))}
 })
 }
 function preview(){
 const complete=Array.from(blocks.querySelectorAll('input')).every(i=>i.validity.valid)
 el('sum').textContent=complete?summary(readBlocks()):'Indica las repeticiones de cada serie y el peso de la barra con los discos.'
 el('msg').textContent=''
 }
 function numberBlocks(){
 Array.from(blocks.children).forEach((b,i)=>{
 b.querySelector('b').textContent='Bloque '+(i+1)
 b.querySelector('button').hidden=blocks.children.length===1
 })
 preview()
 }
 function makeBlock(){
 const b=document.createElement('div')
 b.innerHTML='<div class="line"><b></b><button type="button">Quitar</button></div><div style="display:grid;grid-template-columns:1fr 1fr 1.25fr;gap:8px"><label>Series<input type="number" inputmode="numeric" min="1" max="999" value="1" required></label><label>Rep./serie<input type="number" inputmode="numeric" min="1" max="9999" placeholder="3" required></label><label>Peso (kg)<input type="text" inputmode="decimal" pattern="[0-9]{1,4}([.,][0-9]{1,2})?" placeholder="42,5" required></label></div>'
 const kg=b.querySelectorAll('input')[2]
 kg.oninput=()=>{const v=Number(kg.value.replace(',','.'));kg.setCustomValidity(kg.value&&!(v>0&&v<=2000)?'Introduce un peso entre 0,01 y 2000 kg.':'')}
 return b
 }
 function addBlock(values){
 const b=makeBlock()
 b.querySelector('button').onclick=()=>{b.remove();numberBlocks()}
 if(values?.k)b.querySelectorAll('input').forEach((input,i)=>input.value=[values.s??1,values.r,values.k][i])
 blocks.append(b);numberBlocks()
 }
 blocks.oninput=preview
 el('more').onclick=addBlock
 addBlock()
 el('log').onsubmit=async e=>{
 e.preventDefault()
 const rows=readBlocks()
 const records=[...new Set(rows.filter(r=>!data.rows.some(x=>x.m===r.m&&x.r===r.r&&x.k>=r.k)).map(r=>r.r))]
 if(await save({...data,rows:[...rows,...data.rows]})){
 dashboard.anchor=parseDate(rows[0].d)
 blocks.replaceChildren();addBlock();drawMovement()
 el('msg').textContent='Guardado · '+summary(rows)+(records.length?' · Nueva marca para '+records.join(' y ')+' rep.':'')
 }
 }
 function line(id,a,b){
 const div=document.createElement('div');div.className='line'
 const span=document.createElement('span');span.textContent=a;div.append(span,b);el(id).append(div)
 }
 async function remove(next){
 const prior=data,name=move.value
 if(!await save(next))return
 options(next.moves.includes(name)?name:next.moves[0])
 el('undo').hidden=false
 el('undo').onclick=async()=>{if(await save(prior))options(name)}
 }
 el('rename').onclick=async()=>{
 const old=move.value,m=prompt('Nombre del movimiento',old)?.trim()
 if(!m||m===old)return
 if(m.length>65||data.moves.some(x=>x!==old&&x.toLowerCase()===m.toLowerCase()))return alert('Elige un nombre único de hasta 65 caracteres.')
 if(await save({...data,moves:data.moves.map(x=>x===old?m:x),rows:data.rows.map(x=>x.m===old?{...x,m}:x)}))options(m)
 }
 el('removeMove').onclick=()=>{
 const name=move.value,count=data.rows.filter(x=>x.m===name).length
 if(data.moves.length===1)return alert('Añade otro movimiento antes de eliminar el último.')
 if(count?prompt('Se eliminarán los '+count+' bloques y las marcas de «'+name+'». Escribe el nombre del movimiento para confirmar.')===name:confirm('¿Eliminar «'+name+'»?'))remove({...data,moves:data.moves.filter(x=>x!==name),rows:data.rows.filter(x=>x.m!==name)})
 }
 const editor=el('editor')
 el('cancel').onclick=()=>editor.close()
 function edit(row){
 const b=makeBlock()
 b.querySelector('.line').remove()
 el('changeFields').replaceChildren(b)
 const [sets,reps,kg]=b.querySelectorAll('input')
 sets.value=row.s??1;reps.value=row.r;kg.value=String(row.k).replace('.',',')
 const sel=el('changeMove'),day=el('changeDay')
 sel.replaceChildren(...data.moves.map(x=>new Option(x,x)));sel.value=row.m
 day.max=today();day.value=row.d
 el('correct').onsubmit=async e=>{
 e.preventDefault()
 const updated={...row,m:sel.value,d:day.value,s:+sets.value,r:+reps.value,k:Number(kg.value.replace(',','.'))}
 if(await save({...data,rows:data.rows.map(x=>x===row?updated:x)})){
 editor.close();options(updated.m);el('msg').textContent='Bloque actualizado · '+label(updated)
 }
 }
 editor.showModal()
 }
 function drawMovement(){
 renderAll()
 el('msg').textContent=''
 let rows=data.rows.filter(x=>x.m===move.value).sort((a,b)=>b.d.localeCompare(a.d))
 el('history').textContent=el('pr').textContent=rows.length?'':'Todavía no hay series.'
 for(const d of new Set(rows.map(r=>r.d))){
 const dayRows=rows.filter(r=>r.d===d)
 const head=document.createElement('h3'),total=document.createElement('p')
 head.textContent=date(d);total.textContent=summary(dayRows)
 el('history').append(head,total)
 for(let r of dayRows){
 let btn=document.createElement('button');btn.textContent='Eliminar'
 btn.className='danger'
 btn.onclick=()=>{if(confirm('¿Eliminar este bloque de '+r.m+'? '+label(r)))remove({...data,rows:data.rows.filter(x=>x!==r)})}
 const actions=document.createElement('div'),update=document.createElement('button')
 actions.className='actions';update.textContent='Editar';update.onclick=()=>edit(r)
 actions.append(update,btn);line('history',detail(r),actions)
 }
 }
 for(let count of [...new Set(rows.map(x=>x.r))].sort((a,b)=>a-b)){
 let best=rows.filter(x=>x.r===count).sort((a,b)=>b.k-a.k)[0]
 line('pr',count+' rep. · '+date(best.d),n(best.k)+' kg')
 }
 const last=rows.filter(r=>r.d===rows[0]?.d)
 el('repeat').hidden=!last.length
 el('repeat').textContent=last.length?'Repetir bloques del '+date(last[0].d):''
 el('repeat').onclick=()=>{
 if(Array.from(blocks.querySelectorAll('input')).some((x,i)=>i%3&&x.value)&&!confirm('¿Sustituir los bloques que estás preparando?'))return
 blocks.replaceChildren();last.forEach(addBlock);el('day').value=today()
 }
 let valid=rows.filter(x=>x.r<=10)
 const single=valid.filter(x=>x.r===1).sort((a,b)=>b.k-a.k)[0]
 const record=single||[...valid].sort((a,b)=>estimate(b)-estimate(a))[0]
 el('awardTitle').textContent=single?'1RM realizado':record?'1RM estimado':'1RM personal'
 el('awardKg').textContent=record?n(estimate(record))+' kg':'—'
 el('awardNote').textContent=record?label(record):'Registra una serie de 1 a 10 repeticiones.'
 let cutoff=new Date(today()+'T00:00Z');cutoff.setUTCDate(cutoff.getUTCDate()-89)
 let recent=valid.filter(x=>x.d>=cutoff.toISOString().slice(0,10))
 let best=[...recent].sort((a,b)=>estimate(b)-estimate(a))[0]
 base.replaceChildren(new Option(best?'Mejor serie · últimos 90 días':'Selecciona una serie',''),...valid.map((x,i)=>new Option(label(x),i)))
 base.disabled=!valid.length
 function calculate(){
 let r=base.value===''?best:valid[+base.value],rm=r?estimate(r):0,s=+el('step').value
 const weight=p=>{let v=rm*p/100;return r?n(s?Math.round(v/s)*s:v):'—'}
 el('rm').textContent=r?n(rm)+' kg':'—'
 el('origin').textContent=r?label(r):valid.length?'Elige una serie anterior.':'Registra una serie de 1 a 10 repeticiones.'
 el('target').textContent=r&&el('pct').value&&el('pct').checkValidity()?weight(+el('pct').value)+' kg':'—'
 el('bars').innerHTML=[45,50,55,60,65,70,75,80,85,90,95,100].map(p=>'<button type="button" aria-pressed="'+(+el('pct').value===p)+'" data-pct="'+p+'"><b>'+p+'%</b>'+weight(p)+'</button>').join('')
 }
 el('bars').onclick=e=>{
 const b=e.target.closest('button')
 if(b){el('pct').value=b.dataset.pct;calculate()}
 }
 base.onchange=el('pct').oninput=el('step').onchange=calculate;calculate()
 }

 function validate(x){
 if(!Array.isArray(x.moves)||!x.moves.length||!x.moves.every(m=>typeof m==='string'&&m.trim()&&m.length<=65)||!Array.isArray(x.rows)||!x.rows.every(r=>x.moves.includes(r.m)&&(r.s===undefined||Number.isInteger(r.s)&&r.s>0&&r.s<=999)&&Number.isFinite(r.k)&&r.k>0&&r.k<=2000&&Number.isInteger(r.r)&&r.r>0&&r.r<=9999&&typeof r.d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.d)&&Number.isFinite(Date.parse(r.d))&&new Date(r.d).toISOString().slice(0,10)===r.d&&r.d<='9999-12-31'))throw Error('Revisa el movimiento, la fecha, las series, las repeticiones y el peso.')
 }

 allDates=()=>data.rows.map(r=>parseDate(r.d));
 read=refresh;
 draw=p=>{
   const agg=totals(limitDates(data.rows,p));
   el('metrics').innerHTML=metric('sets','Series',available?n(agg.sets):'—')
     +metric('reps','Repeticiones',available?n(agg.reps):'—')
     +metric('volume','Volumen',available?n(agg.volume)+' kg':'—')
     +metric('days','Días activos',available?n(agg.days):'—');
   el('logName').textContent=move.value;
   el('historyName').textContent=move.value+' · Todas las fechas';
   const field=el('trend').value;
   trend(p,b=>totals(limitDates(data.rows,b))[field],{volume:'kg',sets:'series',reps:'repeticiones',days:'días activos'}[field]+' · todos los movimientos');
 };
 move.onchange=drawMovement;
 lock(false);
}
