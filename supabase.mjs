// Supabase is the single source of truth. Only the public API key belongs in this file.
export const PROJECT_URL = "https://btsxkaltwpbntmeimbqd.supabase.co";
export const PUBLISHABLE_KEY = "sb_publishable_wk-BkVJjAVfPNOcTlIbYuQ_k7fWSV3q";
let clientPromise;
async function getClient(){
  if(!clientPromise)clientPromise=(async()=>{
    if(!window.supabase?.createClient){
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0';
        script.async=true;
        const timer=setTimeout(()=>{script.remove();reject(new Error('No se pudo cargar Supabase.'));},15000);
        script.onload=()=>{clearTimeout(timer);resolve();};
        script.onerror=()=>{clearTimeout(timer);script.remove();reject(new Error('No se pudo cargar Supabase.'));};
        document.head.append(script);
      });
    }
    if(!window.supabase?.createClient)throw new Error('No se pudo iniciar Supabase.');
    return window.supabase.createClient(PROJECT_URL,PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  })().catch(error=>{clientPromise=null;throw error;});
  return clientPromise;
}
async function result(request){
  const {data,error}=await request;
  if(error)throw new Error(error.message||'No se pudo consultar Supabase.');
  return data;
}
async function getMembership(client){
  return result(client.from('stayfit_members').select('profile').maybeSingle());
}
export async function activate(code,password){
  const response=await fetch(PROJECT_URL+'/functions/v1/stayfit-activate',{
    method:'POST',headers:{apikey:PUBLISHABLE_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({code,password})
  });
  const reply=await response.json().catch(()=>({}));
  if(!response.ok||!reply.email)throw new Error(reply.error||'No se pudo activar la cuenta.');
  return reply;
}
export async function ensureAccess(){
  const main=document.querySelector('main');
  main.hidden=true;
  const gatedControls=['source','demoButton'].map(id=>document.getElementById(id)).filter(Boolean);
  gatedControls.forEach(control=>control.hidden=true);
  const panel=document.createElement('section');
  panel.className='auth-panel';
  panel.innerHTML='<div class="auth-card"><h1>Stay Fit</h1><p>Acceso privado para Fernando y Maribel.</p><form id="stayfit-login"></form><p id="auth-message" role="status" aria-live="polite"></p><button id="auth-switch" type="button" class="auth-link"></button></div>';
  main.before(panel);
  const form=panel.querySelector('form'),msg=panel.querySelector('#auth-message'),toggle=panel.querySelector('#auth-switch');
  let activation=false,busy=false;
  function showForm(){
    form.innerHTML=activation
      ? '<label>Código de activación<input name="code" required maxlength="24" autocomplete="off" autocapitalize="off" spellcheck="false"></label><label>Nueva contraseña<input type="password" name="password" minlength="12" maxlength="72" autocomplete="new-password" required></label><label>Repite la contraseña<input type="password" name="confirm" minlength="12" maxlength="72" autocomplete="new-password" required></label><button type="submit">Activar cuenta</button>'
      : '<label>Correo electrónico<input type="email" name="email" required autocomplete="username"></label><label>Contraseña<input type="password" name="password" required autocomplete="current-password"></label><button type="submit">Entrar</button>';
    toggle.textContent=activation?'Ya tengo una cuenta':'Activar mi cuenta por primera vez';
  }
  showForm();
  toggle.onclick=()=>{if(!busy){activation=!activation;msg.textContent='';showForm();}};
  return new Promise(resolve=>{
    async function enter(client){
      if(!await getMembership(client))throw new Error('Esta cuenta no tiene acceso a Stay Fit.');
      panel.remove();
      main.hidden=false;
      gatedControls.forEach(control=>control.hidden=false);
      const button=document.createElement('button');button.type='button';button.className='text-action';button.textContent='Cerrar sesión';
      document.querySelector('.top-actions').append(button);
      button.onclick=async()=>{button.disabled=true;const {error}=await client.auth.signOut({scope:'local'});if(error){button.disabled=false;alert('No se pudo cerrar sesión.');return;}location.reload();};
      resolve();
    }
    form.onsubmit=async event=>{
      event.preventDefault();
      if(busy)return;
      const fields=new FormData(form),password=String(fields.get('password')||'');
      if(activation&&password!==fields.get('confirm')){msg.textContent='Las contraseñas no coinciden.';return;}
      busy=true;form.querySelector('button').disabled=toggle.disabled=true;
      msg.textContent=activation?'Activando cuenta…':'Iniciando sesión…';
      try{
        const client=await getClient();
        let email=String(fields.get('email')||'').trim();
        if(activation){
          const activated=await activate(String(fields.get('code')||'').trim(),password);
          email=activated.email;
          activation=false;showForm();form.elements.email.value=email;
          msg.textContent='Cuenta activada. Iniciando sesión…';
        }
        const {error}=await client.auth.signInWithPassword({email,password});
        if(error)throw new Error('No se pudo iniciar sesión. Revisa el correo y la contraseña.');
        await enter(client);
      }catch(error){msg.textContent=error.message||'No se pudo conectar.';}
      finally{busy=false;form.querySelector('button').disabled=toggle.disabled=false;}
    };
    (async()=>{
      busy=true;form.querySelector('button').disabled=toggle.disabled=true;msg.textContent='Comprobando conexión…';
      try{
        const client=await getClient();
        const {data:{session},error}=await client.auth.getSession();
        if(error)throw error;
        if(session){await enter(client);return;}
        msg.textContent='';
      }catch(error){msg.textContent=error.message||'No se pudo conectar. Inténtalo de nuevo.';}
      finally{busy=false;form.querySelector('button').disabled=toggle.disabled=false;}
    })();
  });
}
// Adapt typed database rows to the existing, tested dashboard model.
export function ferRows(strength,sessions,profile){
  return [
    strength.map(r=>[null,r.date,r.exercise,r.sets,r.reps,r.seconds,r.load_kg,r.load_basis,r.rir,r.main_muscle,r.secondary_1,r.secondary_2,r.notes]),
    sessions.map(r=>[null,r.date,r.type,r.minutes,r.distance_km,r.rpe,r.notes]),
    profile.map(r=>[null,r.field,r.value])
  ];
}
async function allRows(client,table,columns,order){
  const rows=[];
  for(let offset=0;;offset+=1000){
    const page=await result(client.from(table).select(columns).order(order).range(offset,offset+999));
    rows.push(...page);if(page.length<1000)return rows;
  }
}
export async function readFer(){
  const client=await getClient();
  if(!await getMembership(client))throw new Error('Inicia sesión con una cuenta autorizada.');
  return ferRows(...await Promise.all([
    allRows(client,'fer_strength','date,exercise,sets,reps,seconds,load_kg,load_basis,rir,main_muscle,secondary_1,secondary_2,notes','id'),
    allRows(client,'fer_sessions','date,type,minutes,distance_km,rpe,notes','id'),
    allRows(client,'fer_profile','field,value','field')
  ]));
}
export function normalizeMaribel(value){
  if(!value||!Array.isArray(value.moves)||!Array.isArray(value.rows)||typeof value.version!=='string')throw new Error('Respuesta no válida de Supabase.');
  return {...value,rows:value.rows.map(r=>({...r,s:Number(r.s),r:Number(r.r),k:Number(r.k)}))};
}
export async function readMaribel(){
  const client=await getClient();
  return normalizeMaribel(await result(client.rpc('stayfit_maribel_read')));
}
export async function saveMaribel(version,moves,rows){
  const client=await getClient();
  return normalizeMaribel(await result(client.rpc('stayfit_maribel_save',{expected_version:version,next_moves:moves,next_rows:rows})));
}
