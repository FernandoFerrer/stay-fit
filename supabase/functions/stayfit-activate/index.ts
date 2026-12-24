const ORIGIN = 'https://fernandoferrer.github.io';
const cors = {'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Methods':'POST, OPTIONS', 'Access-Control-Allow-Headers':'content-type, apikey, authorization, x-client-info', 'Vary':'Origin', 'Cache-Control':'no-store'};
const reply = (status: number, body: unknown) => Response.json(body,{status,headers:cors});
Deno.serve(async (req: Request) => {
  if(req.headers.get('origin') !== ORIGIN) return reply(403,{error:'Origen no autorizado.'});
  if(req.method === 'OPTIONS') return new Response(null,{status:204,headers:cors});
  if(req.method !== 'POST') return reply(405,{error:'Método no permitido.'});
  try {
    const raw = await req.text();
    if(raw.length > 4096) return reply(400,{error:'Solicitud no válida.'});
    const {code,password} = JSON.parse(raw);
    if(typeof code !== 'string' || !/^[A-Za-z0-9_-]{24}$/.test(code) || typeof password !== 'string' || password.length < 12 || new TextEncoder().encode(password).length > 72) return reply(400,{error:'Revisa el código y utiliza una contraseña de 12 a 72 caracteres (máximo 72 bytes).'});
    const url = Deno.env.get('SUPABASE_URL');
    const secret = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default;
    const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if(!url || (!secret && !legacy)) return reply(503,{error:'Servicio de activación no disponible.'});
    const headers: Record<string,string> = {'apikey':secret || legacy!, 'Content-Type':'application/json'};
    if(!secret && legacy) headers.Authorization = 'Bearer '+legacy;
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code))),b=>b.toString(16).padStart(2,'0')).join('');
    const filter = 'activation_hash=eq.'+hash+'&auth_user_id=is.null';
    const found = await fetch(url+'/rest/v1/stayfit_members?select=profile,email&'+filter,{headers});
    if(!found.ok) return reply(503,{error:'No se pudo consultar la activación.'});
    const members = await found.json();
    if(members.length !== 1) return reply(403,{error:'Código incorrecto o ya utilizado.'});
    const member = members[0];
    const created = await fetch(url+'/auth/v1/admin/users',{method:'POST',headers,body:JSON.stringify({email:member.email,password,email_confirm:true})});
    if(!created.ok) return reply(409,{error:'No se pudo activar la cuenta. Contacta con Fernando si ya existe.'});
    const user = await created.json();
    if(!user.id) return reply(503,{error:'No se pudo confirmar la cuenta.'});
    const saved = await fetch(url+'/rest/v1/stayfit_members?'+filter,{
      method:'PATCH',headers:{...headers,Prefer:'return=representation'},
      body:JSON.stringify({auth_user_id:user.id,activation_hash:null,activated_at:new Date().toISOString()})
    });
    if(!saved.ok || (await saved.json()).length !== 1) return reply(503,{error:'La cuenta se creó pero no se pudo asignar el acceso. Contacta con Fernando.'});
    return reply(200,{email:member.email,profile:member.profile});
  } catch { return reply(500,{error:'No se pudo completar la activación.'}); }
});