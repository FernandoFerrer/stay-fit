import test from 'node:test';import assert from 'node:assert/strict';import {date,key,period,parseStrength,parseSessions,aggregate,demoData,num,buckets,move,externalLoad} from '../model.mjs';
test('Spanish dates and decimals',()=>{assert.equal(key(date('22/12/2026')),'2026-12-22');assert.equal(date('31/02/2026'),null);assert.equal(num('1.234,5'),1234.5);assert.equal(num(''),null);});
test('week runs Monday through Sunday',()=>{const p=period('week',date('22/12/2026'));assert.equal(key(p.start),'2026-12-21');assert.equal(key(p.end),'2026-12-27');assert.equal(key(move('week',date('22/12/2026'),-1)),'2026-12-15');});
test('direct and secondary series stay separate',()=>{const strength=parseStrength([['','21/12/2026','Dominadas',4,8,'',5,'Lastre',2,'Dorsales','Bíceps','Bíceps'],['','22/12/2026','Plancha',3,'',30,'','','','Abdominales / core','','']]);const sessions=parseSessions([['','21/12/2026','Fuerza',60,'',7],['','21/12/2026','Carrera',20,3,5]]);const agg=aggregate({strength,sessions},period('week',date('22/12/2026')));assert.equal(agg.sets,7);assert.equal(agg.active,2);assert.equal(agg.sessionCount,2);assert.equal(agg.cardio,20);assert.equal(agg.muscles.find(m=>m.name==='Dorsales').direct,4);assert.equal(agg.muscles.find(m=>m.name==='Bíceps').secondary,4);assert.equal(agg.muscles.find(m=>m.name==='Bíceps').direct,0);assert.equal(agg.rpe,6);});
test('empty data and demo filters',()=>{const p=period('week',date('22/12/2026'));const agg=aggregate({strength:[],sessions:[]},p);assert.equal(agg.sets,0);assert.equal(agg.rpe,null);assert.equal(buckets(p,agg,'week').length,7);const demo=aggregate(demoData(date('22/12/2026')),p);assert.ok(demo.sets>0);assert.ok(demo.sessionCount>0);});

test('Fer volume totals external kg, including S8000 pulley resistance, within the selected period',()=>{
  const strength=parseStrength([
    ['','21/12/2026','Press',3,10,'',50,'Barra incluida'],
    ['','22/12/2026','Dominadas',2,5,'',10,'Lastre'],
    ['','22/12/2026','Polea',4,12,'','','3 placas'],
    ['','22/12/2026','Plancha',2,'',30,20,'Total'],
    ['','22/12/2026','Fondos',2,10,'',0,'Peso corporal'],
    ['','22/12/2026','Peso corporal',1,10,'',78,'Peso corporal'],
    ['','23/12/2026','Curl',2,8,'',12.5,'Total'],
    ['','14/12/2026','Press',4,10,'',30,'Total']
  ]);
  const data={strength,sessions:[]};
  const week=aggregate(data,period('week',date('22/12/2026')));
  assert.ok(Math.abs(week.volume-2390.4)<1e-8);
  assert.equal(week.volumeSets,11);assert.equal(week.volumeEstimated,true);
  assert.ok(Math.abs(aggregate(data,period('month',date('22/12/2026'))).volume-3590.4)<1e-8);
  const unknown=aggregate({strength:[{...strength[2],basis:'Polea'}],sessions:[]},period('week',date('22/12/2026')));
  assert.equal(unknown.volume,0);assert.equal(unknown.volumeSets,0);
  assert.equal(aggregate({strength:[],sessions:[]},period('week',date('22/12/2026'))).volume,0);
});

test('S8000 converts selected plates plus fixed block at 2:1 and does not invent unknown loads',()=>{
  const load=basis=>externalLoad({basis,load:null});
  assert.ok(Math.abs(load('Solo placa fija')-3.9)<1e-8);
  assert.ok(Math.abs(load('0 placas')-3.9)<1e-8);
  assert.ok(Math.abs(load('1 placa')-6.7)<1e-8);
  assert.ok(Math.abs(load('12 placas')-37.5)<1e-8);
  assert.equal(load('13 placas'),null);
  assert.equal(load('Polea'),null);
  assert.equal(load('Peso corporal'),null);
  assert.equal(externalLoad({basis:'Lastre',load:5}),5);
  const r={date:date('22/12/2026'),sets:2,reps:5,load:null,basis:'1 placa',main:'Dorsales',secondary:[],notes:'Por brazo.'};
  const agg=aggregate({strength:[r],sessions:[]},period('week',r.date));
  assert.ok(Math.abs(agg.volume-134)<1e-8);
});
