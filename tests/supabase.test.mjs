import test from 'node:test';
import assert from 'node:assert/strict';
import {ferRows,normalizeMaribel} from '../supabase.mjs';
import {parseStrength,parseSessions,parseProfile} from '../model.mjs';
test('Fer: typed database rows preserve null and zero loads, plate units and notes',()=>{
 const fixture=[{date:'2026-12-24',exercise:'Polea',sets:2,reps:5,seconds:null,load_kg:null,load_basis:'3 placas',rir:null,main_muscle:'Deltoides lateral',secondary_1:'Tríceps',secondary_2:null,notes:'Por brazo'},{date:'2026-12-24',exercise:'Dominadas',sets:1,reps:10,load_kg:0,load_basis:'Lastre'}];
 const [f,s,p]=ferRows(fixture,[{date:'2026-12-24',type:'Fuerza',minutes:40,distance_km:null,rpe:7,notes:'Sesión'}],[{field:'Altura (cm)',value:176},{field:'Fecha del perfil',value:'2026-12-21'}]);
 const rows=parseStrength(f);
 assert.equal(rows[0].basis,'3 placas');
 assert.equal(rows[0].load,null);
 assert.equal(rows[1].load,0);
 assert.equal(rows[0].sets,2);
 assert.equal(rows[0].notes,'Por brazo');
 assert.equal(parseSessions(s)[0].minutes,40);
 assert.equal(parseProfile(p)['altura (cm)'],'176');
 assert.equal(parseProfile(p)['fecha del perfil'],'2026-12-21');
});
test('Maribel: snapshots preserve stable IDs and convert numeric values',()=>{
 const x=normalizeMaribel({version:'v1',moves:['Clean'],rows:[{id:'one',d:'2026-12-24',m:'Clean',s:'2',r:'3',k:'42.5'}]});
 assert.deepEqual(x.rows,[{id:'one',d:'2026-12-24',m:'Clean',s:2,r:3,k:42.5}]);
 assert.throws(()=>normalizeMaribel(null));
});
