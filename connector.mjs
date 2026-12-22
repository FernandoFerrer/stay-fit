// Read-only connection to the linked Google Sheets workbook. No OAuth/API key.
// This identifier is intentionally public. The workbook must allow link viewers.
export const SHEET_ID='1b2cXOO3s_Vt5dn17GCzRcr9AJ-kqN20wINHeKMSQzDo';
export const SHEET_URL=`https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit`;
let sequence=0;

// Translate Google Visualization dates/numbers without losing the source units.
export function cellValue(cell){
  if(!cell)return null;
  const value=cell.v;
  if(value instanceof Date){return `${value.getFullYear()}-${String(value.getMonth()+1).padStart(2,'0')}-${String(value.getDate()).padStart(2,'0')}`;}
  if(typeof value==='string'){
    const date=/^Date\((\d{4}),\s*(\d{1,2}),\s*(\d{1,2})(?:,.*)?\)$/.exec(value);
    if(date)return `${date[1]}-${String(Number(date[2])+1).padStart(2,'0')}-${date[3].padStart(2,'0')}`;
  }
  return value??cell.f??null;
}

// The original model expects column B at index 1. Preserve missing cells.
export function tableToRows(response,columns){
  if(!['ok','warning'].includes(response?.status)||!Array.isArray(response?.table?.rows)){
    throw new Error('No se pudo leer Google Sheets. Comprueba que cualquier persona con el enlace puede acceder como lector.');
  }
  return response.table.rows.map(row=>[null,...Array.from({length:columns},(_,i)=>cellValue(row?.c?.[i]))]);
}

// Google Visualization supports responseHandler callbacks for read-only public
// spreadsheets; loading the official Google endpoint avoids a third-party proxy.
export function querySheet({gid,range,headers,columns},timeoutMs=15000){
  return new Promise((resolve,reject)=>{
    const callback=`__stayFitSheet_${Date.now()}_${++sequence}`;
    const url=new URL(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq`);
    url.searchParams.set('gid',String(gid));
    url.searchParams.set('range',range);
    url.searchParams.set('headers',String(headers));
    url.searchParams.set('tqx',`out:json;responseHandler:${callback};reqId:${sequence}`);
    const script=document.createElement('script');
    let settled=false,timer;
    const finish=(error,rows)=>{
      if(settled)return;
      settled=true;clearTimeout(timer);script.remove();delete window[callback];
      if(error)reject(error);else resolve(rows);
    };
    const accessError=()=>new Error('No se pudo acceder a Google Sheets. Abre la hoja y activa «Cualquier persona con el enlace → Lector». Después pulsa Actualizar.');
    window[callback]=response=>{try{finish(null,tableToRows(response,columns));}catch(e){finish(e);}};
    script.onerror=()=>finish(accessError());
    script.onload=()=>{if(!settled)finish(accessError());};
    script.src=url.href;
    script.async=true;
    timer=setTimeout(()=>finish(new Error('Google Sheets no respondió a tiempo. Comprueba el acceso de lectura y vuelve a actualizar.')),timeoutMs);
    document.head.append(script);
  });
}

const FORCE={gid:58461432,range:'B6:M2006',headers:1,columns:12};
const SESSIONS={gid:1709450448,range:'B6:G1006',headers:1,columns:6};
// Query one profile row at a time: the value column mixes text, numbers and dates.
const PROFILE=[7,8,9].map(n=>({gid:930670137,range:`B${n}:C${n}`,headers:0,columns:2}));
export async function readPublic(query=querySheet){
  const [force,sessions,...profile]=await Promise.all([FORCE,SESSIONS,...PROFILE].map(spec=>query(spec)));
  return [force,sessions,profile.flat()];
}
