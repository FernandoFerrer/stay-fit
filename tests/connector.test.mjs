import test from 'node:test';
import assert from 'node:assert/strict';
import {cellValue,tableToRows,readPublic} from '../connector.mjs';
import {parseStrength,parseSessions,parseProfile} from '../model.mjs';
const cell=v=>({v});
const response=rows=>({status:'ok',table:{rows:rows.map(r=>({c:r.map(cell)}))}});
test('Google Visualization dates, numbers and empty cells',()=>{
  assert.equal(cellValue({v:'Date(2026,11,22)'}),'2026-12-22');
  assert.equal(cellValue({v:7.5,f:'7,5'}),7.5);
  assert.equal(cellValue(null),null);
  assert.deepEqual(tableToRows(response([['Date(2026,11,22)','Dominadas',4,null,0]]),7),[[null,'2026-12-22','Dominadas',4,null,0,null,null]]);
});
test('First data record is retained and fields map to original columns',()=>{
  const rows=tableToRows(response([['Date(2026,11,22)','Dominadas',4,8,null,5,'Lastre',2,'Dorsales','Bíceps',null,'']]),12);
  const result=parseStrength(rows);assert.equal(result.length,1);assert.equal(result[0].sets,4);assert.equal(result[0].load,5);assert.equal(result[0].main,'Dorsales');
  const ses=parseSessions(tableToRows(response([['Date(2026,11,22)','Carrera',20,3,5,'']]),6));assert.equal(ses[0].minutes,20);
});
test('Profile values remain usable and private access errors are not mistaken for empty data',()=>{
  assert.deepEqual(parseProfile(tableToRows(response([['Altura (cm)',176],['Peso inicial aproximado (kg)',78]]),2)),{'altura (cm)':'176','peso inicial aproximado (kg)':'78'});
  assert.deepEqual(tableToRows(response([]),12),[]);
  assert.throws(()=>tableToRows({status:'error',errors:[{reason:'access_denied'}]},12),/acceder|leer/);
});
test('Live connector reads the correct ranges and assembles profile rows',async()=>{
  const calls=[];const data=await readPublic(async spec=>{calls.push(spec);return [[null,spec.range]];});
  assert.equal(calls.length,5);assert.equal(calls[0].range,'B6:M2006');assert.equal(calls[0].headers,1);assert.equal(calls[1].range,'B6:G1006');assert.deepEqual(data[2].map(r=>r[1]),['B7:C7','B8:C8','B9:C9']);
});
