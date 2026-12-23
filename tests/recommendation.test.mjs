import test from 'node:test';
import assert from 'node:assert/strict';
import {MUSCLES,date,weeklyRecommendation} from '../model.mjs';
const today=date('2026-12-23');
const strength=(main,sets=4,secondary=[],day='2026-12-22')=>({main,sets,secondary,date:date(day)});
const get=(rows)=>weeklyRecommendation({strength:rows,sessions:[]},today);
test('targets the underworked group rather than recently trained chest and back',()=>{
 const rec=get([strength('Pectoral',12,['Tríceps','Deltoides anterior']),strength('Dorsales',8,['Bíceps','Antebrazos']),strength('Espalda alta',5,['Bíceps']),strength('Deltoides posterior',4),strength('Glúteos',5,['Isquiotibiales','Lumbar']),strength('Abdominales / core',4),strength('Lumbar',4)]);
 assert.equal(rec.priority.name,'piernas');
 assert.ok(rec.priority.missing.includes('Cuádriceps'));
 assert.ok(rec.priority.missing.includes('Isquiotibiales'));
 assert.equal(rec.priority.direct,5);
});
test('uses only this calendar week and excludes future records',()=>{
 const rec=get([strength('Pectoral',50,[],'2026-12-20'),strength('Pectoral',50,[],'2026-12-24')]);
 assert.equal(rec.hasStrength,false);
 assert.equal(rec.groups.find(g=>g.name==='pecho').direct,0);
});
test('secondary work never counts as direct coverage',()=>{
 const rec=get([strength('Pectoral',8,['Tríceps'])]);
 const arms=rec.groups.find(g=>g.name==='brazos');
 assert.equal(arms.direct,0);assert.equal(arms.secondary,8);assert.ok(arms.missing.includes('Tríceps'));
});
test('does not propose another group when all regions have direct work',()=>{
 assert.equal(get(MUSCLES.map(m=>strength(m))).priority,null);
});
test('unknown muscle labels do not imply a known training deficit',()=>{
 assert.equal(get([strength('Otro')]).mapped,false);
});
