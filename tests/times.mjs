import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import ts from 'typescript'
const source=readFileSync('src/transit/data.ts','utf8').replace(/^import .*$/gm,'')
const js=ts.transpile(source,{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022})
const {trains,selectTrain,leave,selectBus,clock,date,walk,due}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'))
const t=Date.parse('2026-12-20T23:50:00Z')
assert.equal(walk,300000)
assert.equal(leave(t+walk-1,t),'Too close')
assert.equal(leave(t+walk,t),'Leave now')
assert.equal(leave(t+walk+119999,t),'Leave in 1m 59s')
assert.equal(leave(t+walk+3660000,t),'Leave in 1h 1m 00s')
assert.equal(clock(Date.parse('2026-07-05T07:10:00Z')),'08:10')
assert.equal(date(t+900000),'21 Dec')
assert.equal(due(t+1000,t),'Due')
const iso=m=>new Date(t+m*60000).toISOString()
function row(plan,offset=0,type='forecast',code='LO',call='forecast'){
 return {station:{crs:'CLJ'},train:{operator:{code}},destination:{name:'Stratford (London)'},platform:{type:'known',number:'17',source:'forecast'},calling_points:[{station:{crs:'IMW'},time:{estimate:{type:call}}}],departs:{scheduled:iso(plan),estimate:{type,at:iso(plan+offset)}}}
}
const raw={type:'ok',generated_at:iso(0),live_data:{type:'arriving'},data:[
 row(2),row(7,0,'cancelled'),row(8,0,'delayed_no_estimate'),row(9,0,'actual'),row(10,0,'forecast','SN'),row(11,0,'forecast','LO','cancelled'),row(12,5),row(15),row(25,0,'no_information')]}
const feed=trains(raw,0),chosen=selectTrain(feed,t)
assert.equal(chosen.first.at,Date.parse(iso(15)))
assert.equal(chosen.second.at,Date.parse(iso(17)))
assert.equal(chosen.first.platform,'17')
assert.match(chosen.notice,/cancelled/)
assert.equal(feed.list.at(-1).live,false)
assert.equal(selectTrain(feed,t+121000).first,undefined)
assert.equal(trains(raw,1).list.length,0)
console.log('PASS London summer time, midnight, cutoff, overdue, operator, revised platform, skipping stops, delay, cancellation, stale data')

for(const [letter,seconds] of Object.entries({T:180,P:180,M:120,D:120,V:240,Y:240})){
 const a={at:t+seconds*1000},b={at:a.at+61000}
 const row=selectBus([a,b],letter,t)
 assert.equal(row.first,a)
 assert.equal(leave(a.at,t,row.walking),'Leave now')
 assert.equal(leave(b.at,t,row.walking),'Leave in 1m 01s')
 assert.equal(selectBus([a,b],letter,t+1).first,b)
 assert.equal(leave(a.at,t+1,row.walking),'Too close')
 assert.equal(selectBus([a],letter,a.at).first,undefined)
}
