import test from 'node:test';
import assert from 'node:assert/strict';
import {category,date,key,period} from '../model.mjs';
import {dailyValues,physicalStats,ferSet,limitDates,totals,trendPeriods,previousPeriod} from '../tracking.mjs';

const day=date('2026-12-24');
const week=period('week',day);
test('Daily values keep an explicit zero and skip omitted measurements',()=>{
  const empty={weight:'',energy:'',hours:'',minutes:''};
  assert.throws(()=>dailyValues(empty));
  assert.throws(()=>dailyValues({...empty,hours:'24',minutes:'1'}));
  assert.deepEqual(dailyValues({...empty,weight:'76.12',minutes:'0'}),{weight_kg:76.12,sleep_minutes:0,energy:null});
  assert.equal(dailyValues({...empty,hours:'7',minutes:'23'}).sleep_minutes,443);
});

test('Summaries compare first and last weights and average only available measures',()=>{
  const s=physicalStats([
    {day:'2026-12-22',weight_kg:76,energy:6},
    {day:'2026-12-20',weight_kg:82,energy:1},
    {day:'2026-12-24',energy:8,sleep_minutes:444},
    {day:'2026-12-23',weight_kg:75.5,sleep_minutes:416}
  ],week);
  assert.deepEqual([s.entries.length,s.weight,s.delta,s.energy,s.sleep],[3,75.5,-.5,7,430]);
  assert.equal(physicalStats([],week).energy,null);
});

test('Plates, body weight, added kg and timed sets stay distinct',()=>{
  const row={qty:'2',amount:'12',measure:'Repeticiones',unit:'Placas',load:'3'};
  assert.deepEqual(ferSet(row),{sets:2,reps:12,seconds:null,load_basis:'3 placas',load_kg:null});
  const timed=ferSet({...row,unit:'Peso corporal',measure:'Segundos'});
  assert.equal(timed.reps,null);
  assert.equal(timed.seconds,12);
  assert.equal(timed.load_kg,null);
  assert.equal(ferSet({...row,unit:'Lastre (kg)',load:'2.5'}).load_kg,2.5);
  assert.throws(()=>ferSet({...row,load:''}));
});

test('CrossFit totals count every set but only one active day for multiple blocks',()=>{
  const rows=[{d:'2026-12-23',s:5,r:3,k:40},{d:'2026-12-23',s:4,r:2,k:42.5},{d:'2026-12-24',s:3,r:2,k:45},{d:'2026-12-16',s:2,r:3,k:50}];
  assert.deepEqual(totals(limitDates(rows,week)),{sets:12,reps:29,volume:1210,days:2});
  assert.equal(totals([]).volume,0);
});

test('Six weekly points, equal elapsed comparison, full history without comparison',()=>{
  const trend=trendPeriods('week',week);
  assert.equal(trend.length,6);
  assert.equal(key(trend.at(-1).start),'2026-12-21');
  assert.equal(key(previousPeriod('week',day,week,day).end),'2026-12-17');
  assert.equal(previousPeriod('all',day,week,day),null);
});

test('Dance is cardio and stretching is mobility',()=>{
  assert.equal(category('Baile'),'Cardio');
  assert.equal(category('Estiramientos'),'Movilidad');
  assert.equal(category('Fuerza de piernas'),'Fuerza');
});
